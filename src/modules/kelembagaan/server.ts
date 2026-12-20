import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { and, asc, desc, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { getDb, type DbOrTx } from "@/db/index";
import { files, mosqueMembers, users, type MosqueRole } from "@/db/schema/core";
import {
  boardPeriods,
  committeePositions,
  departments,
  legalDocuments,
  workProgramBudgetItems,
  workPrograms,
  type LegalDocumentCategory,
  type WorkProgramStatus,
} from "@/db/schema/kelembagaan";
import { auditService } from "@/lib/audit";
import { assertDepartmentScope, hasPermission } from "@/lib/rbac";
import { getAdapterForDriver } from "@/lib/storage/index";
import { HttpError, requireMosqueAccess } from "@/lib/tenant";
import {
  calculateBudgetItemTotal,
  canEditWorkProgramDetails,
  canTransitionBoardPeriod,
  canUpdateWorkProgramProgress,
  computeLegalExpiryStatus,
  validateWorkProgramTransition,
  type LegalExpiryStatus,
} from "./rules";

const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD");

const optionalIsoDateSchema = isoDateSchema.nullable().optional().or(z.literal(""));

const optionalTextSchema = (max: number) => z.string().trim().max(max).nullable().optional();

const legalCategorySchema = z.enum([
  "SK_DKM",
  "AKTA_WAKAF",
  "SERTIFIKAT_TANAH",
  "IMB_PBG",
  "NPWP",
  "AD_ART",
  "REKENING_RESMI",
  "LAINNYA",
]);

const workProgramStatusSchema = z.enum([
  "DRAFT",
  "SUBMITTED",
  "APPROVED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
]);

const tenantTargetSchema = z.object({
  slug: z.string().optional(),
});

function cleanOptionalText(val: string | null | undefined): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function cleanOptionalDate(val: string | null | undefined): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function isPgUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; cause?: { code?: string } };
  return e.code === "23505" || e.cause?.code === "23505";
}

function assertDateRange(start: string | null, end: string | null, message: string): void {
  if (start && end && end < start) {
    throw new Error(message);
  }
}

async function assertMosqueFileExists(tx: DbOrTx, mosqueId: string, fileId: string): Promise<void> {
  const [row] = await tx
    .select({ id: files.id })
    .from(files)
    .where(and(eq(files.id, fileId), eq(files.mosqueId, mosqueId)))
    .limit(1);
  if (!row) {
    throw new Error("Berkas lampiran tidak ditemukan pada masjid ini.");
  }
}

async function assertMosqueDecreeExists(
  tx: DbOrTx,
  mosqueId: string,
  decreeDocumentId: string
): Promise<void> {
  const [row] = await tx
    .select({ id: legalDocuments.id })
    .from(legalDocuments)
    .where(and(eq(legalDocuments.id, decreeDocumentId), eq(legalDocuments.mosqueId, mosqueId)))
    .limit(1);
  if (!row) {
    throw new Error("Dokumen SK tidak ditemukan pada masjid ini.");
  }
}

async function cleanupOrphanFile(mosqueId: string, fileId: string | null): Promise<void> {
  if (!fileId) return;
  try {
    const db = getDb();
    const [stillReferenced] = await db
      .select({ id: legalDocuments.id })
      .from(legalDocuments)
      .where(and(eq(legalDocuments.mosqueId, mosqueId), eq(legalDocuments.fileId, fileId)))
      .limit(1);
    if (stillReferenced) return;

    const [deleted] = await db
      .delete(files)
      .where(and(eq(files.id, fileId), eq(files.mosqueId, mosqueId)))
      .returning({ storageDriver: files.storageDriver, storageKey: files.storageKey });
    if (deleted) {
      await getAdapterForDriver(deleted.storageDriver).delete(deleted.storageKey);
    }
  } catch (err) {
    console.warn("Gagal membersihkan berkas lama:", err);
  }
}

async function recalculateProgramBudget(
  tx: DbOrTx,
  mosqueId: string,
  workProgramId: string
): Promise<number> {
  const [sumRow] = await tx
    .select({
      total: sql<number>`COALESCE(SUM(${workProgramBudgetItems.totalPrice}), 0)::bigint`,
    })
    .from(workProgramBudgetItems)
    .where(
      and(
        eq(workProgramBudgetItems.mosqueId, mosqueId),
        eq(workProgramBudgetItems.workProgramId, workProgramId)
      )
    );
  const total = Number(sumRow?.total ?? 0);
  await tx
    .update(workPrograms)
    .set({ budgetAmount: total, updatedAt: new Date() })
    .where(and(eq(workPrograms.id, workProgramId), eq(workPrograms.mosqueId, mosqueId)));
  return total;
}

function requireAnyPermission(role: MosqueRole, permissions: readonly string[]): void {
  if (!permissions.some((p) => hasPermission(role, p as Parameters<typeof hasPermission>[1]))) {
    throw new HttpError(
      403,
      "INSUFFICIENT_PERMISSION",
      "Peran Anda tidak memiliki izin untuk tindakan ini."
    );
  }
}

const EXPIRY_ORDER: Record<LegalExpiryStatus, number> = {
  EXPIRED: 0,
  EXPIRING_SOON: 1,
  VALID: 2,
};

// ============================================================================
// Dashboard Overview
// ============================================================================

export const getDashboardOverviewFn = createServerFn({ method: "GET" })
  .validator(tenantTargetSchema.optional())
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, member } = await requireMosqueAccess(
      headers,
      { slug: data?.slug },
      "period:read"
    );
    const db = getDb();

    const [activePeriod] = await db
      .select({
        id: boardPeriods.id,
        name: boardPeriods.name,
        startDate: boardPeriods.startDate,
        endDate: boardPeriods.endDate,
      })
      .from(boardPeriods)
      .where(and(eq(boardPeriods.mosqueId, mosque.id), eq(boardPeriods.status, "ACTIVE")))
      .limit(1);

    const [deptCountRow] = await db
      .select({ value: sql<number>`COUNT(*)::int` })
      .from(departments)
      .where(and(eq(departments.mosqueId, mosque.id), eq(departments.isActive, true)));

    const expiringDocs = await db
      .select({
        id: legalDocuments.id,
        title: legalDocuments.title,
        category: legalDocuments.category,
        expiresAt: legalDocuments.expiresAt,
      })
      .from(legalDocuments)
      .where(and(eq(legalDocuments.mosqueId, mosque.id), isNotNull(legalDocuments.expiresAt)));

    let expiredCount = 0;
    let expiringSoonCount = 0;
    const alertItems: Array<{
      id: string;
      title: string;
      category: LegalDocumentCategory;
      expiresAt: string;
      status: LegalExpiryStatus;
      daysRemaining: number;
    }> = [];

    for (const doc of expiringDocs) {
      if (!doc.expiresAt) continue;
      const computed = computeLegalExpiryStatus(doc.expiresAt);
      if (computed.status === "EXPIRED") {
        expiredCount += 1;
        alertItems.push({
          id: doc.id,
          title: doc.title,
          category: doc.category,
          expiresAt: doc.expiresAt,
          status: computed.status,
          daysRemaining: computed.daysRemaining ?? 0,
        });
      } else if (computed.status === "EXPIRING_SOON") {
        expiringSoonCount += 1;
        alertItems.push({
          id: doc.id,
          title: doc.title,
          category: doc.category,
          expiresAt: doc.expiresAt,
          status: computed.status,
          daysRemaining: computed.daysRemaining ?? 0,
        });
      }
    }

    alertItems.sort((a, b) => a.daysRemaining - b.daysRemaining);

    const programCounts: Record<WorkProgramStatus, number> = {
      DRAFT: 0,
      SUBMITTED: 0,
      APPROVED: 0,
      IN_PROGRESS: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };

    const isCoordinator = member.role === "KOORDINATOR_BIDANG";
    if (!isCoordinator || member.departmentId) {
      const conditions = [eq(workPrograms.mosqueId, mosque.id)];
      if (isCoordinator && member.departmentId) {
        conditions.push(eq(workPrograms.departmentId, member.departmentId));
      }
      const rows = await db
        .select({
          status: workPrograms.status,
          total: sql<number>`COUNT(*)::int`,
        })
        .from(workPrograms)
        .where(and(...conditions))
        .groupBy(workPrograms.status);

      for (const r of rows) {
        programCounts[r.status] = Number(r.total);
      }
    }

    return {
      activePeriod: activePeriod ?? null,
      activeDepartmentCount: Number(deptCountRow?.value ?? 0),
      legalAlerts: {
        expiredCount,
        expiringSoonCount,
        items: alertItems.slice(0, 5),
      },
      programCounts,
      isDepartmentScoped: isCoordinator,
    };
  });

// ============================================================================
// Board Periods (Periode Kepengurusan)
// ============================================================================

export const listBoardPeriodsFn = createServerFn({ method: "GET" })
  .validator(tenantTargetSchema.optional())
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, member } = await requireMosqueAccess(
      headers,
      { slug: data?.slug },
      "period:read"
    );
    const db = getDb();

    const periods = await db
      .select({
        id: boardPeriods.id,
        name: boardPeriods.name,
        startDate: boardPeriods.startDate,
        endDate: boardPeriods.endDate,
        status: boardPeriods.status,
        decreeDocumentId: boardPeriods.decreeDocumentId,
        decreeTitle: legalDocuments.title,
        decreeNumber: legalDocuments.documentNumber,
        createdAt: boardPeriods.createdAt,
      })
      .from(boardPeriods)
      .leftJoin(legalDocuments, eq(boardPeriods.decreeDocumentId, legalDocuments.id))
      .where(eq(boardPeriods.mosqueId, mosque.id))
      .orderBy(
        sql`CASE WHEN ${boardPeriods.status} = 'ACTIVE' THEN 0 WHEN ${boardPeriods.status} = 'DRAFT' THEN 1 ELSE 2 END`,
        desc(boardPeriods.startDate)
      );

    const legalDocs = await db
      .select({
        id: legalDocuments.id,
        title: legalDocuments.title,
        documentNumber: legalDocuments.documentNumber,
        category: legalDocuments.category,
      })
      .from(legalDocuments)
      .where(eq(legalDocuments.mosqueId, mosque.id))
      .orderBy(desc(legalDocuments.createdAt));

    const role = member.role as MosqueRole;
    return {
      mosque: { id: mosque.id, name: mosque.name, slug: mosque.slug },
      canEdit: hasPermission(role, "period:create"),
      canApprove: hasPermission(role, "period:approve"),
      periods,
      legalDocs,
    };
  });

const createBoardPeriodSchema = z.object({
  slug: z.string().optional(),
  name: z.string().trim().min(3, "Nama periode minimal 3 karakter").max(120),
  startDate: isoDateSchema,
  endDate: isoDateSchema,
  decreeDocumentId: z.string().uuid().nullable().optional(),
});

export const createBoardPeriodFn = createServerFn({ method: "POST" })
  .validator(createBoardPeriodSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "period:create"
    );
    assertDateRange(
      data.startDate,
      data.endDate,
      "Tanggal selesai tidak boleh sebelum tanggal mulai."
    );

    const db = getDb();
    const created = await db.transaction(async (tx) => {
      if (data.decreeDocumentId) {
        await assertMosqueDecreeExists(tx, mosque.id, data.decreeDocumentId);
      }

      const [row] = await tx
        .insert(boardPeriods)
        .values({
          mosqueId: mosque.id,
          name: data.name,
          startDate: data.startDate,
          endDate: data.endDate,
          status: "DRAFT",
          decreeDocumentId: data.decreeDocumentId ?? null,
        })
        .returning();

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "BOARD_PERIOD_CREATED",
        entityType: "BOARD_PERIOD",
        entityId: row!.id,
        afterData: {
          name: row!.name,
          startDate: row!.startDate,
          endDate: row!.endDate,
          status: row!.status,
          decreeDocumentId: row!.decreeDocumentId,
        },
      });
      return row!;
    });

    return { id: created.id };
  });

const updateBoardPeriodSchema = z.object({
  slug: z.string().optional(),
  id: z.string().uuid(),
  name: z.string().trim().min(3, "Nama periode minimal 3 karakter").max(120),
  startDate: isoDateSchema,
  endDate: isoDateSchema,
  decreeDocumentId: z.string().uuid().nullable().optional(),
});

export const updateBoardPeriodFn = createServerFn({ method: "POST" })
  .validator(updateBoardPeriodSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "period:update"
    );
    assertDateRange(
      data.startDate,
      data.endDate,
      "Tanggal selesai tidak boleh sebelum tanggal mulai."
    );

    const db = getDb();
    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(boardPeriods)
        .where(and(eq(boardPeriods.id, data.id), eq(boardPeriods.mosqueId, mosque.id)))
        .limit(1);

      if (!existing) throw new Error("Periode kepengurusan tidak ditemukan.");
      if (existing.status === "ARCHIVED") {
        throw new Error("Periode yang sudah diarsipkan tidak dapat diubah.");
      }
      if (data.decreeDocumentId) {
        await assertMosqueDecreeExists(tx, mosque.id, data.decreeDocumentId);
      }

      const nextDecreeId = data.decreeDocumentId ?? null;
      await tx
        .update(boardPeriods)
        .set({
          name: data.name,
          startDate: data.startDate,
          endDate: data.endDate,
          decreeDocumentId: nextDecreeId,
          updatedAt: new Date(),
        })
        .where(eq(boardPeriods.id, existing.id));

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "BOARD_PERIOD_UPDATED",
        entityType: "BOARD_PERIOD",
        entityId: existing.id,
        beforeData: {
          name: existing.name,
          startDate: existing.startDate,
          endDate: existing.endDate,
          decreeDocumentId: existing.decreeDocumentId,
        },
        afterData: {
          name: data.name,
          startDate: data.startDate,
          endDate: data.endDate,
          decreeDocumentId: nextDecreeId,
        },
      });
    });

    return { ok: true };
  });

const transitionBoardPeriodSchema = z.object({
  slug: z.string().optional(),
  id: z.string().uuid(),
  toStatus: z.enum(["ACTIVE", "ARCHIVED"]),
});

export const transitionBoardPeriodFn = createServerFn({ method: "POST" })
  .validator(transitionBoardPeriodSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "period:approve"
    );

    const db = getDb();
    try {
      await db.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(boardPeriods)
          .where(and(eq(boardPeriods.id, data.id), eq(boardPeriods.mosqueId, mosque.id)))
          .limit(1);

        if (!existing) throw new Error("Periode kepengurusan tidak ditemukan.");

        const check = canTransitionBoardPeriod(existing.status, data.toStatus);
        if (!check.ok) throw new Error(check.message);

        if (data.toStatus === "ACTIVE") {
          const [activeOther] = await tx
            .select({ id: boardPeriods.id, name: boardPeriods.name })
            .from(boardPeriods)
            .where(
              and(
                eq(boardPeriods.mosqueId, mosque.id),
                eq(boardPeriods.status, "ACTIVE"),
                ne(boardPeriods.id, existing.id)
              )
            )
            .limit(1);
          if (activeOther) {
            throw new Error(
              `Periode "${activeOther.name}" masih aktif. Arsipkan periode tersebut terlebih dahulu sebelum mengaktifkan periode baru.`
            );
          }
        }

        await tx
          .update(boardPeriods)
          .set({ status: data.toStatus, updatedAt: new Date() })
          .where(eq(boardPeriods.id, existing.id));

        await auditService.record(tx, {
          mosqueId: mosque.id,
          actorUserId: user.id,
          action: data.toStatus === "ACTIVE" ? "BOARD_PERIOD_ACTIVATED" : "BOARD_PERIOD_ARCHIVED",
          entityType: "BOARD_PERIOD",
          entityId: existing.id,
          beforeData: { status: existing.status },
          afterData: { status: data.toStatus },
        });
      });
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw new Error(
          "Sudah ada periode aktif lain pada masjid ini. Arsipkan periode tersebut terlebih dahulu.",
          { cause: err }
        );
      }
      throw err;
    }

    return { ok: true };
  });

// ============================================================================
// Departments (Bidang & Tupoksi) & Committee Positions (Struktur Pengurus)
// ============================================================================

export const getStrukturDataFn = createServerFn({ method: "GET" })
  .validator(
    z
      .object({
        slug: z.string().optional(),
        periodId: z.string().uuid().optional(),
      })
      .optional()
  )
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, member } = await requireMosqueAccess(
      headers,
      { slug: data?.slug },
      "period:read"
    );
    const db = getDb();

    const deptRows = await db
      .select()
      .from(departments)
      .where(eq(departments.mosqueId, mosque.id))
      .orderBy(asc(departments.sortOrder), asc(departments.name));

    const periodRows = await db
      .select({
        id: boardPeriods.id,
        name: boardPeriods.name,
        status: boardPeriods.status,
        startDate: boardPeriods.startDate,
        endDate: boardPeriods.endDate,
      })
      .from(boardPeriods)
      .where(eq(boardPeriods.mosqueId, mosque.id))
      .orderBy(
        sql`CASE WHEN ${boardPeriods.status} = 'ACTIVE' THEN 0 WHEN ${boardPeriods.status} = 'DRAFT' THEN 1 ELSE 2 END`,
        desc(boardPeriods.startDate)
      );

    const requested = data?.periodId ? periodRows.find((p) => p.id === data.periodId) : undefined;
    const selectedPeriod =
      requested ?? periodRows.find((p) => p.status === "ACTIVE") ?? periodRows[0] ?? null;

    const positions = selectedPeriod
      ? await db
          .select({
            id: committeePositions.id,
            boardPeriodId: committeePositions.boardPeriodId,
            departmentId: committeePositions.departmentId,
            departmentName: departments.name,
            userId: committeePositions.userId,
            linkedUserName: users.name,
            linkedUserEmail: users.email,
            fullName: committeePositions.fullName,
            positionTitle: committeePositions.positionTitle,
            phone: committeePositions.phone,
            isPublic: committeePositions.isPublic,
            sortOrder: committeePositions.sortOrder,
          })
          .from(committeePositions)
          .leftJoin(departments, eq(committeePositions.departmentId, departments.id))
          .leftJoin(users, eq(committeePositions.userId, users.id))
          .where(
            and(
              eq(committeePositions.mosqueId, mosque.id),
              eq(committeePositions.boardPeriodId, selectedPeriod.id)
            )
          )
          .orderBy(asc(committeePositions.sortOrder), asc(committeePositions.positionTitle))
      : [];

    const activeMembers = await db
      .select({
        userId: users.id,
        name: users.name,
        email: users.email,
      })
      .from(mosqueMembers)
      .innerJoin(users, eq(mosqueMembers.userId, users.id))
      .where(and(eq(mosqueMembers.mosqueId, mosque.id), eq(mosqueMembers.isActive, true)))
      .orderBy(asc(users.name));

    const role = member.role as MosqueRole;
    return {
      mosque: { id: mosque.id, name: mosque.name, slug: mosque.slug },
      canEdit: hasPermission(role, "period:create"),
      departments: deptRows,
      periods: periodRows,
      selectedPeriodId: selectedPeriod?.id ?? null,
      positions,
      activeMembers,
    };
  });

const createDepartmentSchema = z.object({
  slug: z.string().optional(),
  name: z.string().trim().min(2, "Nama bidang minimal 2 karakter").max(100),
  code: optionalTextSchema(20),
  description: optionalTextSchema(500),
  tupoksi: optionalTextSchema(5000),
  sortOrder: z.number().int().min(0).max(9999).default(0),
});

export const createDepartmentFn = createServerFn({ method: "POST" })
  .validator(createDepartmentSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "period:create"
    );
    const db = getDb();
    try {
      const created = await db.transaction(async (tx) => {
        const [row] = await tx
          .insert(departments)
          .values({
            mosqueId: mosque.id,
            name: data.name,
            code: cleanOptionalText(data.code),
            description: cleanOptionalText(data.description),
            tupoksi: cleanOptionalText(data.tupoksi),
            sortOrder: data.sortOrder,
          })
          .returning();

        await auditService.record(tx, {
          mosqueId: mosque.id,
          actorUserId: user.id,
          action: "DEPARTMENT_CREATED",
          entityType: "DEPARTMENT",
          entityId: row!.id,
          afterData: { name: row!.name, code: row!.code, sortOrder: row!.sortOrder },
        });
        return row!;
      });
      return { id: created.id };
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw new Error(`Bidang "${data.name}" sudah ada pada masjid ini.`, { cause: err });
      }
      throw err;
    }
  });

const updateDepartmentSchema = createDepartmentSchema.extend({
  id: z.string().uuid(),
  isActive: z.boolean(),
});

export const updateDepartmentFn = createServerFn({ method: "POST" })
  .validator(updateDepartmentSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "period:update"
    );
    const db = getDb();
    try {
      await db.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(departments)
          .where(and(eq(departments.id, data.id), eq(departments.mosqueId, mosque.id)))
          .limit(1);

        if (!existing) throw new Error("Bidang tidak ditemukan.");

        const nextValues = {
          name: data.name,
          code: cleanOptionalText(data.code),
          description: cleanOptionalText(data.description),
          tupoksi: cleanOptionalText(data.tupoksi),
          sortOrder: data.sortOrder,
          isActive: data.isActive,
          updatedAt: new Date(),
        };

        await tx.update(departments).set(nextValues).where(eq(departments.id, existing.id));

        await auditService.record(tx, {
          mosqueId: mosque.id,
          actorUserId: user.id,
          action: "DEPARTMENT_UPDATED",
          entityType: "DEPARTMENT",
          entityId: existing.id,
          beforeData: {
            name: existing.name,
            code: existing.code,
            isActive: existing.isActive,
            sortOrder: existing.sortOrder,
          },
          afterData: {
            name: nextValues.name,
            code: nextValues.code,
            isActive: nextValues.isActive,
            sortOrder: nextValues.sortOrder,
          },
        });
      });
      return { ok: true };
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw new Error(`Bidang "${data.name}" sudah ada pada masjid ini.`, { cause: err });
      }
      throw err;
    }
  });

const createPositionSchema = z.object({
  slug: z.string().optional(),
  boardPeriodId: z.string().uuid(),
  departmentId: z.string().uuid().nullable().optional(),
  userId: z.string().uuid().nullable().optional(),
  fullName: z.string().trim().min(2, "Nama pengurus minimal 2 karakter").max(120),
  positionTitle: z.string().trim().min(2, "Judul jabatan minimal 2 karakter").max(120),
  phone: optionalTextSchema(40),
  isPublic: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(9999).default(0),
});

async function validatePositionRefs(
  tx: DbOrTx,
  mosqueId: string,
  refs: { boardPeriodId: string; departmentId?: string | null; userId?: string | null }
) {
  const [period] = await tx
    .select({ id: boardPeriods.id, status: boardPeriods.status })
    .from(boardPeriods)
    .where(and(eq(boardPeriods.id, refs.boardPeriodId), eq(boardPeriods.mosqueId, mosqueId)))
    .limit(1);
  if (!period) throw new Error("Periode kepengurusan tidak ditemukan.");
  if (period.status === "ARCHIVED") {
    throw new Error("Struktur pada periode yang sudah diarsipkan tidak dapat diubah.");
  }

  if (refs.departmentId) {
    const [dept] = await tx
      .select({ id: departments.id })
      .from(departments)
      .where(and(eq(departments.id, refs.departmentId), eq(departments.mosqueId, mosqueId)))
      .limit(1);
    if (!dept) throw new Error("Bidang tidak ditemukan pada masjid ini.");
  }

  if (refs.userId) {
    const [mem] = await tx
      .select({ id: mosqueMembers.id })
      .from(mosqueMembers)
      .where(and(eq(mosqueMembers.mosqueId, mosqueId), eq(mosqueMembers.userId, refs.userId)))
      .limit(1);
    if (!mem) throw new Error("Akun pengguna yang ditautkan bukan anggota masjid ini.");
  }
}

export const createCommitteePositionFn = createServerFn({ method: "POST" })
  .validator(createPositionSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "period:create"
    );
    const db = getDb();
    const created = await db.transaction(async (tx) => {
      await validatePositionRefs(tx, mosque.id, data);

      const [row] = await tx
        .insert(committeePositions)
        .values({
          mosqueId: mosque.id,
          boardPeriodId: data.boardPeriodId,
          departmentId: data.departmentId ?? null,
          userId: data.userId ?? null,
          fullName: data.fullName,
          positionTitle: data.positionTitle,
          phone: cleanOptionalText(data.phone),
          isPublic: data.isPublic,
          sortOrder: data.sortOrder,
        })
        .returning();

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "COMMITTEE_POSITION_CREATED",
        entityType: "COMMITTEE_POSITION",
        entityId: row!.id,
        afterData: {
          boardPeriodId: row!.boardPeriodId,
          fullName: row!.fullName,
          positionTitle: row!.positionTitle,
          departmentId: row!.departmentId,
          isPublic: row!.isPublic,
        },
      });
      return row!;
    });

    return { id: created.id };
  });

const updatePositionSchema = createPositionSchema.extend({
  id: z.string().uuid(),
});

export const updateCommitteePositionFn = createServerFn({ method: "POST" })
  .validator(updatePositionSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "period:update"
    );
    const db = getDb();
    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(committeePositions)
        .where(and(eq(committeePositions.id, data.id), eq(committeePositions.mosqueId, mosque.id)))
        .limit(1);
      if (!existing) throw new Error("Jabatan pengurus tidak ditemukan.");

      await validatePositionRefs(tx, mosque.id, {
        boardPeriodId: existing.boardPeriodId,
        departmentId: data.departmentId ?? null,
        userId: data.userId ?? null,
      });

      await tx
        .update(committeePositions)
        .set({
          departmentId: data.departmentId ?? null,
          userId: data.userId ?? null,
          fullName: data.fullName,
          positionTitle: data.positionTitle,
          phone: cleanOptionalText(data.phone),
          isPublic: data.isPublic,
          sortOrder: data.sortOrder,
          updatedAt: new Date(),
        })
        .where(eq(committeePositions.id, existing.id));

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "COMMITTEE_POSITION_UPDATED",
        entityType: "COMMITTEE_POSITION",
        entityId: existing.id,
        beforeData: {
          fullName: existing.fullName,
          positionTitle: existing.positionTitle,
          departmentId: existing.departmentId,
          isPublic: existing.isPublic,
        },
        afterData: {
          fullName: data.fullName,
          positionTitle: data.positionTitle,
          departmentId: data.departmentId ?? null,
          isPublic: data.isPublic,
        },
      });
    });

    return { ok: true };
  });

export const deleteCommitteePositionFn = createServerFn({ method: "POST" })
  .validator(z.object({ slug: z.string().optional(), id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "period:update"
    );
    const db = getDb();
    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({
          id: committeePositions.id,
          boardPeriodId: committeePositions.boardPeriodId,
          fullName: committeePositions.fullName,
          positionTitle: committeePositions.positionTitle,
        })
        .from(committeePositions)
        .where(and(eq(committeePositions.id, data.id), eq(committeePositions.mosqueId, mosque.id)))
        .limit(1);
      if (!existing) throw new Error("Jabatan pengurus tidak ditemukan.");

      const [period] = await tx
        .select({ status: boardPeriods.status })
        .from(boardPeriods)
        .where(eq(boardPeriods.id, existing.boardPeriodId))
        .limit(1);
      if (period?.status === "ARCHIVED") {
        throw new Error("Struktur pada periode yang sudah diarsipkan tidak dapat dihapus.");
      }

      await tx.delete(committeePositions).where(eq(committeePositions.id, existing.id));

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "COMMITTEE_POSITION_DELETED",
        entityType: "COMMITTEE_POSITION",
        entityId: existing.id,
        beforeData: {
          fullName: existing.fullName,
          positionTitle: existing.positionTitle,
          boardPeriodId: existing.boardPeriodId,
        },
      });
    });

    return { ok: true };
  });

// ============================================================================
// Legal Documents (Dokumen Legalitas)
// ============================================================================

export const listLegalDocumentsFn = createServerFn({ method: "GET" })
  .validator(tenantTargetSchema.optional())
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, member } = await requireMosqueAccess(
      headers,
      { slug: data?.slug },
      "legal:read"
    );
    const db = getDb();

    const rows = await db
      .select({
        id: legalDocuments.id,
        category: legalDocuments.category,
        title: legalDocuments.title,
        documentNumber: legalDocuments.documentNumber,
        issuer: legalDocuments.issuer,
        issuedAt: legalDocuments.issuedAt,
        expiresAt: legalDocuments.expiresAt,
        fileId: legalDocuments.fileId,
        fileName: files.originalName,
        fileMimeType: files.mimeType,
        fileSizeBytes: files.sizeBytes,
        notes: legalDocuments.notes,
        createdAt: legalDocuments.createdAt,
      })
      .from(legalDocuments)
      .leftJoin(files, eq(legalDocuments.fileId, files.id))
      .where(eq(legalDocuments.mosqueId, mosque.id))
      .orderBy(desc(legalDocuments.createdAt));

    const documents = rows.map((row) => {
      const expiry = computeLegalExpiryStatus(row.expiresAt);
      return {
        ...row,
        expiryStatus: expiry.status,
        daysRemaining: expiry.daysRemaining,
      };
    });

    documents.sort((a, b) => {
      const orderDiff = EXPIRY_ORDER[a.expiryStatus] - EXPIRY_ORDER[b.expiryStatus];
      if (orderDiff !== 0) return orderDiff;
      if (a.daysRemaining !== null && b.daysRemaining !== null) {
        return a.daysRemaining - b.daysRemaining;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    const role = member.role as MosqueRole;
    return {
      mosque: { id: mosque.id, name: mosque.name, slug: mosque.slug },
      canCreate: hasPermission(role, "legal:create"),
      canUpdate: hasPermission(role, "legal:update"),
      canDelete: hasPermission(role, "legal:delete"),
      documents,
    };
  });

const legalDocumentFieldsSchema = z.object({
  slug: z.string().optional(),
  category: legalCategorySchema,
  title: z.string().trim().min(2, "Judul dokumen minimal 2 karakter").max(200),
  documentNumber: optionalTextSchema(120),
  issuer: optionalTextSchema(160),
  issuedAt: optionalIsoDateSchema,
  expiresAt: optionalIsoDateSchema,
  fileId: z.string().uuid().nullable().optional(),
  notes: optionalTextSchema(2000),
});

export const createLegalDocumentFn = createServerFn({ method: "POST" })
  .validator(legalDocumentFieldsSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "legal:create"
    );

    const issuedAt = cleanOptionalDate(data.issuedAt);
    const expiresAt = cleanOptionalDate(data.expiresAt);
    assertDateRange(issuedAt, expiresAt, "Tanggal kedaluwarsa tidak boleh sebelum tanggal terbit.");

    const db = getDb();
    const created = await db.transaction(async (tx) => {
      if (data.fileId) {
        await assertMosqueFileExists(tx, mosque.id, data.fileId);
      }
      const [row] = await tx
        .insert(legalDocuments)
        .values({
          mosqueId: mosque.id,
          category: data.category,
          title: data.title,
          documentNumber: cleanOptionalText(data.documentNumber),
          issuer: cleanOptionalText(data.issuer),
          issuedAt,
          expiresAt,
          fileId: data.fileId ?? null,
          notes: cleanOptionalText(data.notes),
          createdBy: user.id,
        })
        .returning();

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "LEGAL_DOCUMENT_CREATED",
        entityType: "LEGAL_DOCUMENT",
        entityId: row!.id,
        afterData: {
          category: row!.category,
          title: row!.title,
          documentNumber: row!.documentNumber,
          expiresAt: row!.expiresAt,
          fileId: row!.fileId,
        },
      });
      return row!;
    });

    return { id: created.id };
  });

export const updateLegalDocumentFn = createServerFn({ method: "POST" })
  .validator(legalDocumentFieldsSchema.extend({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "legal:update"
    );

    const issuedAt = cleanOptionalDate(data.issuedAt);
    const expiresAt = cleanOptionalDate(data.expiresAt);
    assertDateRange(issuedAt, expiresAt, "Tanggal kedaluwarsa tidak boleh sebelum tanggal terbit.");

    const db = getDb();
    const nextFileId = data.fileId ?? null;
    const oldFileToClean = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(legalDocuments)
        .where(and(eq(legalDocuments.id, data.id), eq(legalDocuments.mosqueId, mosque.id)))
        .limit(1);
      if (!existing) throw new Error("Dokumen legalitas tidak ditemukan.");

      if (nextFileId) {
        await assertMosqueFileExists(tx, mosque.id, nextFileId);
      }

      await tx
        .update(legalDocuments)
        .set({
          category: data.category,
          title: data.title,
          documentNumber: cleanOptionalText(data.documentNumber),
          issuer: cleanOptionalText(data.issuer),
          issuedAt,
          expiresAt,
          fileId: nextFileId,
          notes: cleanOptionalText(data.notes),
          updatedAt: new Date(),
        })
        .where(eq(legalDocuments.id, existing.id));

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "LEGAL_DOCUMENT_UPDATED",
        entityType: "LEGAL_DOCUMENT",
        entityId: existing.id,
        beforeData: {
          category: existing.category,
          title: existing.title,
          expiresAt: existing.expiresAt,
          fileId: existing.fileId,
        },
        afterData: {
          category: data.category,
          title: data.title,
          expiresAt,
          fileId: nextFileId,
        },
      });

      return existing.fileId && existing.fileId !== nextFileId ? existing.fileId : null;
    });

    await cleanupOrphanFile(mosque.id, oldFileToClean);
    return { ok: true };
  });

export const deleteLegalDocumentFn = createServerFn({ method: "POST" })
  .validator(z.object({ slug: z.string().optional(), id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "legal:delete"
    );

    const db = getDb();
    const deletedFileId = await db.transaction(async (tx) => {
      const [deleted] = await tx
        .delete(legalDocuments)
        .where(and(eq(legalDocuments.id, data.id), eq(legalDocuments.mosqueId, mosque.id)))
        .returning();
      if (!deleted) throw new Error("Dokumen legalitas tidak ditemukan.");

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "LEGAL_DOCUMENT_DELETED",
        entityType: "LEGAL_DOCUMENT",
        entityId: deleted.id,
        beforeData: {
          category: deleted.category,
          title: deleted.title,
          documentNumber: deleted.documentNumber,
          fileId: deleted.fileId,
        },
      });
      return deleted.fileId;
    });

    await cleanupOrphanFile(mosque.id, deletedFileId);
    return { ok: true };
  });

// ============================================================================
// Work Programs (Proker) & Budget Items (RAB)
// ============================================================================

export const listWorkProgramsFn = createServerFn({ method: "GET" })
  .validator(
    z
      .object({
        slug: z.string().optional(),
        periodId: z.string().uuid().optional(),
        departmentId: z.string().uuid().optional(),
        status: workProgramStatusSchema.optional(),
      })
      .optional()
  )
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, member } = await requireMosqueAccess(headers, { slug: data?.slug });
    const role = member.role as MosqueRole;
    requireAnyPermission(role, ["program:read", "program:read_own"]);

    const isCoordinator = role === "KOORDINATOR_BIDANG";
    const db = getDb();

    const periodRows = await db
      .select({
        id: boardPeriods.id,
        name: boardPeriods.name,
        status: boardPeriods.status,
      })
      .from(boardPeriods)
      .where(eq(boardPeriods.mosqueId, mosque.id))
      .orderBy(
        sql`CASE WHEN ${boardPeriods.status} = 'ACTIVE' THEN 0 WHEN ${boardPeriods.status} = 'DRAFT' THEN 1 ELSE 2 END`,
        desc(boardPeriods.startDate)
      );

    const deptRows = await db
      .select({
        id: departments.id,
        name: departments.name,
        isActive: departments.isActive,
      })
      .from(departments)
      .where(eq(departments.mosqueId, mosque.id))
      .orderBy(asc(departments.sortOrder), asc(departments.name));

    const canCreate =
      hasPermission(role, "program:create") ||
      (hasPermission(role, "program:create_own") && Boolean(member.departmentId));
    const canApprove = hasPermission(role, "program:approve");
    const canEditAny = hasPermission(role, "program:update");
    const canEditOwn = hasPermission(role, "program:update_own");

    if (isCoordinator && !member.departmentId) {
      return {
        mosque: { id: mosque.id, name: mosque.name, slug: mosque.slug },
        role,
        canCreate: false,
        canApprove: false,
        canEditAny: false,
        canEditOwn: false,
        isDepartmentScoped: true,
        memberDepartmentId: null,
        periods: periodRows,
        departments: deptRows,
        programs: [],
      };
    }

    const conditions = [eq(workPrograms.mosqueId, mosque.id)];
    if (isCoordinator && member.departmentId) {
      conditions.push(eq(workPrograms.departmentId, member.departmentId));
    } else if (data?.departmentId) {
      conditions.push(eq(workPrograms.departmentId, data.departmentId));
    }
    if (data?.periodId) {
      conditions.push(eq(workPrograms.boardPeriodId, data.periodId));
    }
    if (data?.status) {
      conditions.push(eq(workPrograms.status, data.status));
    }

    const creatorUsers = alias(users, "creator_users");
    const approverUsers = alias(users, "approver_users");

    const programRows = await db
      .select({
        id: workPrograms.id,
        boardPeriodId: workPrograms.boardPeriodId,
        periodName: boardPeriods.name,
        periodStatus: boardPeriods.status,
        departmentId: workPrograms.departmentId,
        departmentName: departments.name,
        title: workPrograms.title,
        description: workPrograms.description,
        targetOutput: workPrograms.targetOutput,
        startDate: workPrograms.startDate,
        endDate: workPrograms.endDate,
        budgetAmount: workPrograms.budgetAmount,
        progressPct: workPrograms.progressPct,
        status: workPrograms.status,
        submittedAt: workPrograms.submittedAt,
        approvedAt: workPrograms.approvedAt,
        revisionNote: workPrograms.revisionNote,
        isPublic: workPrograms.isPublic,
        createdByName: creatorUsers.name,
        approvedByName: approverUsers.name,
        createdAt: workPrograms.createdAt,
      })
      .from(workPrograms)
      .innerJoin(boardPeriods, eq(workPrograms.boardPeriodId, boardPeriods.id))
      .innerJoin(departments, eq(workPrograms.departmentId, departments.id))
      .leftJoin(creatorUsers, eq(workPrograms.createdBy, creatorUsers.id))
      .leftJoin(approverUsers, eq(workPrograms.approvedBy, approverUsers.id))
      .where(and(...conditions))
      .orderBy(desc(workPrograms.createdAt));

    const itemsByProgram = new Map<
      string,
      Array<{
        id: string;
        workProgramId: string;
        label: string;
        quantity: number;
        unit: string;
        unitPrice: number;
        totalPrice: number;
        notes: string | null;
      }>
    >();

    if (programRows.length > 0) {
      const programIds = programRows.map((p) => p.id);
      const itemRows = await db
        .select({
          id: workProgramBudgetItems.id,
          workProgramId: workProgramBudgetItems.workProgramId,
          label: workProgramBudgetItems.label,
          quantity: workProgramBudgetItems.quantity,
          unit: workProgramBudgetItems.unit,
          unitPrice: workProgramBudgetItems.unitPrice,
          totalPrice: workProgramBudgetItems.totalPrice,
          notes: workProgramBudgetItems.notes,
        })
        .from(workProgramBudgetItems)
        .where(
          and(
            eq(workProgramBudgetItems.mosqueId, mosque.id),
            inArray(workProgramBudgetItems.workProgramId, programIds)
          )
        )
        .orderBy(asc(workProgramBudgetItems.createdAt));

      for (const item of itemRows) {
        const list = itemsByProgram.get(item.workProgramId) ?? [];
        list.push(item);
        itemsByProgram.set(item.workProgramId, list);
      }
    }

    const programs = programRows.map((p) => ({
      ...p,
      budgetItems: itemsByProgram.get(p.id) ?? [],
    }));

    return {
      mosque: { id: mosque.id, name: mosque.name, slug: mosque.slug },
      role,
      canCreate,
      canApprove,
      canEditAny,
      canEditOwn,
      isDepartmentScoped: isCoordinator,
      memberDepartmentId: member.departmentId,
      periods: periodRows,
      departments: deptRows,
      programs,
    };
  });

const createWorkProgramSchema = z.object({
  slug: z.string().optional(),
  boardPeriodId: z.string().uuid(),
  departmentId: z.string().uuid(),
  title: z.string().trim().min(3, "Judul program kerja minimal 3 karakter").max(160),
  description: optionalTextSchema(3000),
  targetOutput: optionalTextSchema(1000),
  startDate: optionalIsoDateSchema,
  endDate: optionalIsoDateSchema,
  budgetAmount: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).default(0),
  isPublic: z.boolean().default(true),
});

export const createWorkProgramFn = createServerFn({ method: "POST" })
  .validator(createWorkProgramSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, member, user } = await requireMosqueAccess(headers, { slug: data.slug });
    const role = member.role as MosqueRole;
    requireAnyPermission(role, ["program:create", "program:create_own"]);
    assertDepartmentScope({ role, departmentId: member.departmentId }, data.departmentId);

    const startDate = cleanOptionalDate(data.startDate);
    const endDate = cleanOptionalDate(data.endDate);
    assertDateRange(startDate, endDate, "Tanggal selesai tidak boleh sebelum tanggal mulai.");

    const db = getDb();
    const created = await db.transaction(async (tx) => {
      const [period] = await tx
        .select({ id: boardPeriods.id, status: boardPeriods.status })
        .from(boardPeriods)
        .where(and(eq(boardPeriods.id, data.boardPeriodId), eq(boardPeriods.mosqueId, mosque.id)))
        .limit(1);
      if (!period) throw new Error("Periode kepengurusan tidak ditemukan.");
      if (period.status === "ARCHIVED") {
        throw new Error("Tidak dapat menambah program kerja pada periode yang sudah diarsipkan.");
      }

      const [dept] = await tx
        .select({ id: departments.id, isActive: departments.isActive })
        .from(departments)
        .where(and(eq(departments.id, data.departmentId), eq(departments.mosqueId, mosque.id)))
        .limit(1);
      if (!dept || !dept.isActive) {
        throw new Error("Bidang tidak ditemukan atau sudah dinonaktifkan.");
      }

      const [row] = await tx
        .insert(workPrograms)
        .values({
          mosqueId: mosque.id,
          boardPeriodId: data.boardPeriodId,
          departmentId: data.departmentId,
          title: data.title,
          description: cleanOptionalText(data.description),
          targetOutput: cleanOptionalText(data.targetOutput),
          startDate,
          endDate,
          budgetAmount: data.budgetAmount,
          progressPct: 0,
          status: "DRAFT",
          isPublic: data.isPublic,
          createdBy: user.id,
        })
        .returning();

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "WORK_PROGRAM_CREATED",
        entityType: "WORK_PROGRAM",
        entityId: row!.id,
        afterData: {
          title: row!.title,
          boardPeriodId: row!.boardPeriodId,
          departmentId: row!.departmentId,
          budgetAmount: row!.budgetAmount,
          status: row!.status,
        },
      });
      return row!;
    });

    return { id: created.id };
  });

const updateWorkProgramSchema = z.object({
  slug: z.string().optional(),
  id: z.string().uuid(),
  departmentId: z.string().uuid().optional(),
  title: z.string().trim().min(3).max(160).optional(),
  description: optionalTextSchema(3000),
  targetOutput: optionalTextSchema(1000),
  startDate: optionalIsoDateSchema,
  endDate: optionalIsoDateSchema,
  budgetAmount: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
  progressPct: z.number().int().min(0).max(100).optional(),
  isPublic: z.boolean().optional(),
});

export const updateWorkProgramFn = createServerFn({ method: "POST" })
  .validator(updateWorkProgramSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, member, user } = await requireMosqueAccess(headers, { slug: data.slug });
    const role = member.role as MosqueRole;
    requireAnyPermission(role, ["program:update", "program:update_own"]);

    const db = getDb();
    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(workPrograms)
        .where(and(eq(workPrograms.id, data.id), eq(workPrograms.mosqueId, mosque.id)))
        .limit(1);
      if (!existing) throw new Error("Program kerja tidak ditemukan.");

      assertDepartmentScope({ role, departmentId: member.departmentId }, existing.departmentId);

      if (canEditWorkProgramDetails(existing.status)) {
        const nextDepartmentId = data.departmentId ?? existing.departmentId;
        assertDepartmentScope({ role, departmentId: member.departmentId }, nextDepartmentId);

        if (nextDepartmentId !== existing.departmentId) {
          const [dept] = await tx
            .select({ id: departments.id, isActive: departments.isActive })
            .from(departments)
            .where(and(eq(departments.id, nextDepartmentId), eq(departments.mosqueId, mosque.id)))
            .limit(1);
          if (!dept || !dept.isActive) {
            throw new Error("Bidang tujuan tidak ditemukan atau nonaktif.");
          }
        }

        const startDate =
          data.startDate !== undefined ? cleanOptionalDate(data.startDate) : existing.startDate;
        const endDate =
          data.endDate !== undefined ? cleanOptionalDate(data.endDate) : existing.endDate;
        assertDateRange(startDate, endDate, "Tanggal selesai tidak boleh sebelum tanggal mulai.");

        const [itemCountRow] = await tx
          .select({ value: sql<number>`COUNT(*)::int` })
          .from(workProgramBudgetItems)
          .where(
            and(
              eq(workProgramBudgetItems.mosqueId, mosque.id),
              eq(workProgramBudgetItems.workProgramId, existing.id)
            )
          );
        const hasBudgetItems = Number(itemCountRow?.value ?? 0) > 0;

        const nextBudgetAmount =
          !hasBudgetItems && data.budgetAmount !== undefined
            ? data.budgetAmount
            : existing.budgetAmount;

        const nextTitle = data.title ?? existing.title;
        const nextDescription =
          data.description !== undefined
            ? cleanOptionalText(data.description)
            : existing.description;
        const nextTargetOutput =
          data.targetOutput !== undefined
            ? cleanOptionalText(data.targetOutput)
            : existing.targetOutput;
        const nextIsPublic = data.isPublic ?? existing.isPublic;

        await tx
          .update(workPrograms)
          .set({
            departmentId: nextDepartmentId,
            title: nextTitle,
            description: nextDescription,
            targetOutput: nextTargetOutput,
            startDate,
            endDate,
            budgetAmount: nextBudgetAmount,
            isPublic: nextIsPublic,
            updatedAt: new Date(),
          })
          .where(eq(workPrograms.id, existing.id));

        await auditService.record(tx, {
          mosqueId: mosque.id,
          actorUserId: user.id,
          action: "WORK_PROGRAM_UPDATED",
          entityType: "WORK_PROGRAM",
          entityId: existing.id,
          beforeData: {
            title: existing.title,
            departmentId: existing.departmentId,
            budgetAmount: existing.budgetAmount,
            isPublic: existing.isPublic,
          },
          afterData: {
            title: nextTitle,
            departmentId: nextDepartmentId,
            budgetAmount: nextBudgetAmount,
            isPublic: nextIsPublic,
          },
        });
        return;
      }

      if (canUpdateWorkProgramProgress(existing.status)) {
        const nextProgressPct = data.progressPct ?? existing.progressPct;
        const nextIsPublic = data.isPublic ?? existing.isPublic;

        await tx
          .update(workPrograms)
          .set({
            progressPct: nextProgressPct,
            isPublic: nextIsPublic,
            updatedAt: new Date(),
          })
          .where(eq(workPrograms.id, existing.id));

        await auditService.record(tx, {
          mosqueId: mosque.id,
          actorUserId: user.id,
          action: "WORK_PROGRAM_UPDATED",
          entityType: "WORK_PROGRAM",
          entityId: existing.id,
          beforeData: { progressPct: existing.progressPct, isPublic: existing.isPublic },
          afterData: { progressPct: nextProgressPct, isPublic: nextIsPublic },
        });
        return;
      }

      throw new Error(
        "Detail program kerja hanya dapat diubah saat berstatus Draf, atau progres saat Disetujui/Berjalan."
      );
    });

    return { ok: true };
  });

const transitionWorkProgramSchema = z.object({
  slug: z.string().optional(),
  id: z.string().uuid(),
  toStatus: workProgramStatusSchema,
  note: optionalTextSchema(1000),
});

export const transitionWorkProgramFn = createServerFn({ method: "POST" })
  .validator(transitionWorkProgramSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, member, user } = await requireMosqueAccess(headers, { slug: data.slug });
    const role = member.role as MosqueRole;
    requireAnyPermission(role, ["program:approve", "program:update", "program:update_own"]);

    const db = getDb();
    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(workPrograms)
        .where(and(eq(workPrograms.id, data.id), eq(workPrograms.mosqueId, mosque.id)))
        .limit(1);
      if (!existing) throw new Error("Program kerja tidak ditemukan.");

      assertDepartmentScope({ role, departmentId: member.departmentId }, existing.departmentId);

      const check = validateWorkProgramTransition({
        from: existing.status,
        to: data.toStatus,
        role,
        note: data.note,
      });
      if (!check.ok) throw new Error(check.message);

      const trimmedNote = cleanOptionalText(data.note);
      const patch: Partial<typeof workPrograms.$inferInsert> = {
        status: data.toStatus,
        updatedAt: new Date(),
      };

      if (data.toStatus === "SUBMITTED") {
        patch.submittedAt = new Date();
        patch.revisionNote = null;
      } else if (data.toStatus === "APPROVED") {
        patch.approvedBy = user.id;
        patch.approvedAt = new Date();
        patch.revisionNote = null;
      } else if (data.toStatus === "DRAFT" || data.toStatus === "CANCELLED") {
        patch.revisionNote = trimmedNote;
      } else if (data.toStatus === "COMPLETED") {
        patch.progressPct = 100;
      }

      await tx.update(workPrograms).set(patch).where(eq(workPrograms.id, existing.id));

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "WORK_PROGRAM_STATUS_CHANGED",
        entityType: "WORK_PROGRAM",
        entityId: existing.id,
        beforeData: { status: existing.status, progressPct: existing.progressPct },
        afterData: {
          status: data.toStatus,
          progressPct: data.toStatus === "COMPLETED" ? 100 : existing.progressPct,
        },
        reason: trimmedNote,
      });
    });

    return { ok: true };
  });

const upsertBudgetItemSchema = z.object({
  slug: z.string().optional(),
  id: z.string().uuid().optional(),
  workProgramId: z.string().uuid(),
  label: z.string().trim().min(2, "Nama item RAB minimal 2 karakter").max(160),
  quantity: z.number().int().min(1, "Jumlah minimal 1").max(1_000_000),
  unit: z.string().trim().min(1, "Satuan wajib diisi").max(40),
  unitPrice: z
    .number()
    .int()
    .min(0, "Harga satuan tidak boleh negatif")
    .max(Number.MAX_SAFE_INTEGER),
  notes: optionalTextSchema(500),
});

export const upsertBudgetItemFn = createServerFn({ method: "POST" })
  .validator(upsertBudgetItemSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, member, user } = await requireMosqueAccess(headers, { slug: data.slug });
    const role = member.role as MosqueRole;
    requireAnyPermission(role, ["program:update", "program:update_own"]);

    const totalPrice = calculateBudgetItemTotal(data.quantity, data.unitPrice);
    const db = getDb();

    return db.transaction(async (tx) => {
      const [program] = await tx
        .select()
        .from(workPrograms)
        .where(and(eq(workPrograms.id, data.workProgramId), eq(workPrograms.mosqueId, mosque.id)))
        .limit(1);
      if (!program) throw new Error("Program kerja tidak ditemukan.");

      assertDepartmentScope({ role, departmentId: member.departmentId }, program.departmentId);
      if (!canEditWorkProgramDetails(program.status)) {
        throw new Error("Rincian RAB hanya dapat diubah saat program kerja berstatus Draf.");
      }

      let itemId: string;
      if (data.id) {
        const [existingItem] = await tx
          .select()
          .from(workProgramBudgetItems)
          .where(
            and(
              eq(workProgramBudgetItems.id, data.id),
              eq(workProgramBudgetItems.workProgramId, program.id),
              eq(workProgramBudgetItems.mosqueId, mosque.id)
            )
          )
          .limit(1);
        if (!existingItem) throw new Error("Item RAB tidak ditemukan.");

        await tx
          .update(workProgramBudgetItems)
          .set({
            label: data.label,
            quantity: data.quantity,
            unit: data.unit,
            unitPrice: data.unitPrice,
            totalPrice,
            notes: cleanOptionalText(data.notes),
            updatedAt: new Date(),
          })
          .where(eq(workProgramBudgetItems.id, existingItem.id));
        itemId = existingItem.id;
      } else {
        const [inserted] = await tx
          .insert(workProgramBudgetItems)
          .values({
            mosqueId: mosque.id,
            workProgramId: program.id,
            label: data.label,
            quantity: data.quantity,
            unit: data.unit,
            unitPrice: data.unitPrice,
            totalPrice,
            notes: cleanOptionalText(data.notes),
          })
          .returning({ id: workProgramBudgetItems.id });
        itemId = inserted!.id;
      }

      const budgetAmount = await recalculateProgramBudget(tx, mosque.id, program.id);

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: data.id ? "BUDGET_ITEM_UPDATED" : "BUDGET_ITEM_CREATED",
        entityType: "WORK_PROGRAM_BUDGET_ITEM",
        entityId: itemId,
        afterData: {
          workProgramId: program.id,
          label: data.label,
          quantity: data.quantity,
          unit: data.unit,
          unitPrice: data.unitPrice,
          totalPrice,
          programBudgetAmount: budgetAmount,
        },
      });

      return { id: itemId, budgetAmount };
    });
  });

export const deleteBudgetItemFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      slug: z.string().optional(),
      workProgramId: z.string().uuid(),
      itemId: z.string().uuid(),
    })
  )
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, member, user } = await requireMosqueAccess(headers, { slug: data.slug });
    const role = member.role as MosqueRole;
    requireAnyPermission(role, ["program:update", "program:update_own"]);

    const db = getDb();
    return db.transaction(async (tx) => {
      const [program] = await tx
        .select()
        .from(workPrograms)
        .where(and(eq(workPrograms.id, data.workProgramId), eq(workPrograms.mosqueId, mosque.id)))
        .limit(1);
      if (!program) throw new Error("Program kerja tidak ditemukan.");

      assertDepartmentScope({ role, departmentId: member.departmentId }, program.departmentId);
      if (!canEditWorkProgramDetails(program.status)) {
        throw new Error("Rincian RAB hanya dapat diubah saat program kerja berstatus Draf.");
      }

      const [deleted] = await tx
        .delete(workProgramBudgetItems)
        .where(
          and(
            eq(workProgramBudgetItems.id, data.itemId),
            eq(workProgramBudgetItems.workProgramId, program.id),
            eq(workProgramBudgetItems.mosqueId, mosque.id)
          )
        )
        .returning();
      if (!deleted) throw new Error("Item RAB tidak ditemukan.");

      const budgetAmount = await recalculateProgramBudget(tx, mosque.id, program.id);

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "BUDGET_ITEM_DELETED",
        entityType: "WORK_PROGRAM_BUDGET_ITEM",
        entityId: deleted.id,
        beforeData: {
          workProgramId: program.id,
          label: deleted.label,
          totalPrice: deleted.totalPrice,
        },
        afterData: { programBudgetAmount: budgetAmount },
      });

      return { budgetAmount };
    });
  });
