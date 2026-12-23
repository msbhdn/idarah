import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/index";
import { files, mosques, normalizePublicSettings, type MosqueRole } from "@/db/schema/core";
import { legalDocuments } from "@/db/schema/kelembagaan";
import { financialTransactions } from "@/db/schema/keuangan";
import { auditService } from "@/lib/audit";
import { hasPermission } from "@/lib/rbac";
import { getAdapterForDriver } from "@/lib/storage/index";
import { requireMosqueAccess } from "@/lib/tenant";
import { tenantTargetSchema } from "../kelembagaan/schemas";
import { updateMosqueProfileSchema, updatePublicSettingsSchema } from "./schemas";

async function cleanupOrphanLogoFile(mosqueId: string, fileId: string | null): Promise<void> {
  if (!fileId) return;
  try {
    const db = getDb();
    const [mosqueRef] = await db
      .select({ id: mosques.id })
      .from(mosques)
      .where(eq(mosques.logoFileId, fileId))
      .limit(1);
    if (mosqueRef) return;

    const [legalRef] = await db
      .select({ id: legalDocuments.id })
      .from(legalDocuments)
      .where(and(eq(legalDocuments.mosqueId, mosqueId), eq(legalDocuments.fileId, fileId)))
      .limit(1);
    if (legalRef) return;

    const [txRef] = await db
      .select({ id: financialTransactions.id })
      .from(financialTransactions)
      .where(
        and(
          eq(financialTransactions.mosqueId, mosqueId),
          eq(financialTransactions.attachmentFileId, fileId)
        )
      )
      .limit(1);
    if (txRef) return;

    const [deleted] = await db
      .delete(files)
      .where(and(eq(files.id, fileId), eq(files.mosqueId, mosqueId)))
      .returning({ storageDriver: files.storageDriver, storageKey: files.storageKey });
    if (deleted) {
      await getAdapterForDriver(deleted.storageDriver).delete(deleted.storageKey);
    }
  } catch (err) {
    console.warn("Gagal membersihkan berkas logo lama:", err);
  }
}

export const getMosqueSettingsFn = createServerFn({ method: "GET" })
  .validator(tenantTargetSchema.optional())
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, member } = await requireMosqueAccess(
      headers,
      { slug: data?.slug },
      "settings:read"
    );
    const role = member.role as MosqueRole;

    let logoFile: {
      id: string;
      originalName: string;
      mimeType: string;
      sizeBytes: number;
    } | null = null;

    if (mosque.logoFileId) {
      const db = getDb();
      const [fileRow] = await db
        .select({
          id: files.id,
          originalName: files.originalName,
          mimeType: files.mimeType,
          sizeBytes: files.sizeBytes,
        })
        .from(files)
        .where(and(eq(files.id, mosque.logoFileId), eq(files.mosqueId, mosque.id)))
        .limit(1);
      logoFile = fileRow ?? null;
    }

    return {
      mosque: {
        id: mosque.id,
        slug: mosque.slug,
        name: mosque.name,
        address: mosque.address,
        phone: mosque.phone,
        email: mosque.email,
        logoFileId: mosque.logoFileId,
        logoUrl: mosque.logoFileId ? `/api/files/${mosque.logoFileId}` : null,
        logoFile,
      },
      publicSettings: normalizePublicSettings(mosque.publicSettings),
      role,
      canEdit: hasPermission(role, "settings:update"),
    };
  });

export const updateMosqueProfileFn = createServerFn({ method: "POST" })
  .validator(updateMosqueProfileSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { user, mosque } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "settings:update"
    );

    const db = getDb();
    let oldLogoFileId: string | null = null;

    await db.transaction(async (tx) => {
      if (data.logoFileId) {
        const [logoRow] = await tx
          .select({ id: files.id, visibility: files.visibility })
          .from(files)
          .where(and(eq(files.id, data.logoFileId), eq(files.mosqueId, mosque.id)))
          .limit(1);
        if (!logoRow || logoRow.visibility !== "PUBLIC") {
          throw new Error("Berkas logo tidak ditemukan atau tidak valid pada masjid ini.");
        }
      }

      const [current] = await tx
        .select({
          name: mosques.name,
          address: mosques.address,
          phone: mosques.phone,
          email: mosques.email,
          logoFileId: mosques.logoFileId,
        })
        .from(mosques)
        .where(eq(mosques.id, mosque.id))
        .limit(1);
      if (!current) {
        throw new Error("Masjid tidak ditemukan.");
      }

      oldLogoFileId = current.logoFileId;

      const nextAddress = data.address.trim() || null;
      const nextPhone = data.phone.trim() || null;
      const nextEmail = data.email.trim() || null;
      const nextLogoFileId = data.logoFileId === undefined ? current.logoFileId : data.logoFileId;

      await tx
        .update(mosques)
        .set({
          name: data.name,
          address: nextAddress,
          phone: nextPhone,
          email: nextEmail,
          logoFileId: nextLogoFileId,
          updatedAt: new Date(),
        })
        .where(eq(mosques.id, mosque.id));

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "MOSQUE_PROFILE_UPDATED",
        entityType: "MOSQUE",
        entityId: mosque.id,
        beforeData: current,
        afterData: {
          name: data.name,
          address: nextAddress,
          phone: nextPhone,
          email: nextEmail,
          logoFileId: nextLogoFileId,
        },
      });
    });

    if (data.logoFileId !== undefined && oldLogoFileId && oldLogoFileId !== data.logoFileId) {
      await cleanupOrphanLogoFile(mosque.id, oldLogoFileId);
    }

    return { ok: true };
  });

export const updatePublicSettingsFn = createServerFn({ method: "POST" })
  .validator(updatePublicSettingsSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { user, mosque } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "settings:update"
    );

    const db = getDb();
    const nextSettings = await db.transaction(async (tx) => {
      const [current] = await tx
        .select({ publicSettings: mosques.publicSettings })
        .from(mosques)
        .where(eq(mosques.id, mosque.id))
        .limit(1);
      if (!current) {
        throw new Error("Masjid tidak ditemukan.");
      }

      const prevSettings = normalizePublicSettings(current.publicSettings);
      const updatedSettings = normalizePublicSettings({
        show_fund_balances: data.show_fund_balances,
        show_recent_transactions: data.show_recent_transactions,
        anonymize_donors: data.anonymize_donors,
        show_verification_badge: data.show_verification_badge,
        show_program_budget: data.show_program_budget,
      });

      await tx
        .update(mosques)
        .set({
          publicSettings: updatedSettings,
          updatedAt: new Date(),
        })
        .where(eq(mosques.id, mosque.id));

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "MOSQUE_PUBLIC_SETTINGS_UPDATED",
        entityType: "MOSQUE",
        entityId: mosque.id,
        beforeData: prevSettings as unknown as Record<string, unknown>,
        afterData: updatedSettings as unknown as Record<string, unknown>,
      });

      return updatedSettings;
    });

    return { ok: true, publicSettings: nextSettings };
  });
