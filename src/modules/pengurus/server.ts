import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { and, asc, count, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { getDb, type DbOrTx } from "@/db/index";
import {
  mosqueInvitations,
  mosqueMembers,
  mosques,
  pendingRegistrations,
  users,
  type MosqueRole,
  type PendingDirectCreatePayload,
} from "@/db/schema/core";
import { departments } from "@/db/schema/kelembagaan";
import { auditService } from "@/lib/audit";
import {
  createCredentialUser,
  generateInviteToken,
  generateTemporaryPassword,
  hashToken,
  normalizeEmail,
  updateCredentialPasswordAndRevokeSessions,
} from "@/lib/auth/credentials";
import { getAuth } from "@/lib/auth/index";
import { sendVerificationEmail } from "@/lib/email/index";
import { getEnv, getTurnstileSiteKey, isSaas } from "@/lib/env";
import { hasPermission, ROLE_LABELS } from "@/lib/rbac";
import {
  getOptionalSession,
  getUserActiveMemberships,
  lockUserAndGetActiveMemberships,
  MAX_ACTIVE_MOSQUES_PER_USER,
  requireMosqueAccess,
} from "@/lib/tenant";
import {
  buildSilentPendingResponse,
  buildVerifyEmailUrl,
  createPendingDirectAccountAndSendEmail,
  createPendingRegistrationAndSendEmail,
  directResendMosqueLimiter,
  MAX_RESEND_COUNT,
  purgeExpiredPendingRegistrations,
  RESEND_COOLDOWN_MS,
  RESEND_COOLDOWN_SECONDS,
  VERIFICATION_TTL_MINUTES,
  VERIFICATION_TTL_MS,
} from "@/modules/onboarding/verification-service";
import type { PengurusPendingDirectItem } from "@/types/pengurus";
import {
  acceptInvitationSchema,
  createDirectAccountSchema,
  createInvitationSchema,
  invitationPreviewSchema,
  pendingDirectAccountTargetSchema,
  resetPasswordSchema,
  revokeInvitationSchema,
  tenantTargetSchema,
  updateMemberSchema,
} from "./schemas";

async function resolveScopedDepartmentId(
  tx: DbOrTx,
  mosqueId: string,
  role: MosqueRole,
  departmentId: string | null | undefined
): Promise<string | null> {
  if (role !== "KOORDINATOR_BIDANG" || !departmentId) return null;
  const [dept] = await tx
    .select({ id: departments.id })
    .from(departments)
    .where(and(eq(departments.id, departmentId), eq(departments.mosqueId, mosqueId)))
    .limit(1);
  if (!dept) {
    throw new Error("Bidang tidak ditemukan pada masjid ini.");
  }
  return dept.id;
}

export const listMembersAndInvitationsFn = createServerFn({ method: "GET" })
  .validator(tenantTargetSchema.optional())
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, member } = await requireMosqueAccess(
      headers,
      { slug: data?.slug },
      "users:read"
    );

    const db = getDb();
    const members = await db
      .select({
        memberId: mosqueMembers.id,
        userId: users.id,
        name: users.name,
        email: users.email,
        image: users.image,
        role: mosqueMembers.role,
        departmentId: mosqueMembers.departmentId,
        departmentName: departments.name,
        isActive: mosqueMembers.isActive,
        mustChangePassword: users.mustChangePassword,
        joinedAt: mosqueMembers.joinedAt,
      })
      .from(mosqueMembers)
      .innerJoin(users, eq(mosqueMembers.userId, users.id))
      .leftJoin(departments, eq(mosqueMembers.departmentId, departments.id))
      .where(eq(mosqueMembers.mosqueId, mosque.id))
      .orderBy(desc(mosqueMembers.joinedAt));

    const invitations = await db
      .select({
        id: mosqueInvitations.id,
        role: mosqueInvitations.role,
        departmentId: mosqueInvitations.departmentId,
        departmentName: departments.name,
        email: mosqueInvitations.email,
        expiresAt: mosqueInvitations.expiresAt,
        createdAt: mosqueInvitations.createdAt,
        invitedByName: users.name,
      })
      .from(mosqueInvitations)
      .innerJoin(users, eq(mosqueInvitations.invitedBy, users.id))
      .leftJoin(departments, eq(mosqueInvitations.departmentId, departments.id))
      .where(
        and(
          eq(mosqueInvitations.mosqueId, mosque.id),
          isNull(mosqueInvitations.usedAt),
          gt(mosqueInvitations.expiresAt, new Date())
        )
      )
      .orderBy(desc(mosqueInvitations.createdAt));

    const departmentRows = await db
      .select({
        id: departments.id,
        name: departments.name,
      })
      .from(departments)
      .where(and(eq(departments.mosqueId, mosque.id), eq(departments.isActive, true)))
      .orderBy(asc(departments.sortOrder), asc(departments.name));

    const mode = getEnv().DEPLOYMENT_MODE;
    let pendingDirectAccounts: PengurusPendingDirectItem[] = [];

    if (isSaas()) {
      const departmentNameById = new Map(departmentRows.map((d) => [d.id, d.name]));
      const pendingRows = await db
        .select({
          id: pendingRegistrations.id,
          name: pendingRegistrations.name,
          email: pendingRegistrations.email,
          payload: pendingRegistrations.payload,
          resendCount: pendingRegistrations.resendCount,
          lastSentAt: pendingRegistrations.lastSentAt,
          expiresAt: pendingRegistrations.expiresAt,
          createdAt: pendingRegistrations.createdAt,
        })
        .from(pendingRegistrations)
        .where(
          and(
            eq(pendingRegistrations.kind, "DIRECT_CREATE"),
            sql`${pendingRegistrations.payload}->>'mosqueId' = ${mosque.id}`,
            gt(pendingRegistrations.expiresAt, sql`NOW()`)
          )
        )
        .orderBy(desc(pendingRegistrations.createdAt));

      pendingDirectAccounts = pendingRows.map((row) => {
        const payload = row.payload as PendingDirectCreatePayload;
        return {
          id: row.id,
          name: row.name,
          email: row.email,
          role: payload.role,
          departmentId: payload.departmentId,
          departmentName:
            (payload.departmentId ? departmentNameById.get(payload.departmentId) : undefined) ??
            payload.departmentName ??
            null,
          resendCount: row.resendCount,
          maxResends: MAX_RESEND_COUNT,
          lastSentAt: row.lastSentAt,
          expiresAt: row.expiresAt,
          createdAt: row.createdAt,
        };
      });
    }

    return {
      mode,
      mosque: { id: mosque.id, name: mosque.name, slug: mosque.slug },
      canManage: hasPermission(member.role as MosqueRole, "users:create"),
      currentUserId: member.userId,
      departments: departmentRows,
      members,
      invitations,
      pendingDirectAccounts,
    };
  });

export const createInvitationFn = createServerFn({ method: "POST" })
  .validator(createInvitationSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "users:create"
    );

    const rawToken = generateInviteToken();
    const tokenHash = await hashToken(rawToken);
    const expiresAt = new Date(Date.now() + data.expiresInDays * 24 * 60 * 60 * 1000);
    const email = data.email ? normalizeEmail(data.email) : null;

    const db = getDb();
    const [invitation] = await db.transaction(async (tx) => {
      const scopedDepartmentId = await resolveScopedDepartmentId(
        tx,
        mosque.id,
        data.role,
        data.departmentId
      );

      const inserted = await tx
        .insert(mosqueInvitations)
        .values({
          mosqueId: mosque.id,
          tokenHash,
          role: data.role,
          departmentId: scopedDepartmentId,
          email,
          invitedBy: user.id,
          expiresAt,
        })
        .returning({ id: mosqueInvitations.id, expiresAt: mosqueInvitations.expiresAt });

      const row = inserted[0];
      if (!row) throw new Error("Gagal membuat link undangan.");

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "INVITATION_CREATED",
        entityType: "INVITATION",
        entityId: row.id,
        afterData: {
          role: data.role,
          departmentId: scopedDepartmentId,
          email,
          expiresAt: row.expiresAt.toISOString(),
        },
      });

      return inserted;
    });

    const baseUrl = getEnv().BETTER_AUTH_URL.replace(/\/+$/, "");
    const inviteUrl = `${baseUrl}/invite/${rawToken}`;

    return {
      invitationId: invitation!.id,
      inviteUrl,
      mosqueName: mosque.name,
      role: data.role,
      expiresAt: invitation!.expiresAt.toISOString(),
    };
  });

export const revokeInvitationFn = createServerFn({ method: "POST" })
  .validator(revokeInvitationSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "users:delete"
    );

    const db = getDb();
    await db.transaction(async (tx) => {
      const [deleted] = await tx
        .delete(mosqueInvitations)
        .where(
          and(
            eq(mosqueInvitations.id, data.invitationId),
            eq(mosqueInvitations.mosqueId, mosque.id),
            isNull(mosqueInvitations.usedAt)
          )
        )
        .returning({
          id: mosqueInvitations.id,
          role: mosqueInvitations.role,
          email: mosqueInvitations.email,
        });

      if (!deleted) {
        throw new Error("Undangan tidak ditemukan atau sudah digunakan.");
      }

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "INVITATION_REVOKED",
        entityType: "INVITATION",
        entityId: deleted.id,
        beforeData: { role: deleted.role, email: deleted.email },
      });
    });

    return { ok: true };
  });

export const getInvitationPreviewFn = createServerFn({ method: "GET" })
  .validator(invitationPreviewSchema)
  .handler(async ({ data }) => {
    const tokenHash = await hashToken(data.token);
    const db = getDb();
    const [row] = await db
      .select({
        id: mosqueInvitations.id,
        mosqueId: mosqueInvitations.mosqueId,
        role: mosqueInvitations.role,
        email: mosqueInvitations.email,
        expiresAt: mosqueInvitations.expiresAt,
        usedAt: mosqueInvitations.usedAt,
        mosqueName: mosques.name,
        mosqueSlug: mosques.slug,
      })
      .from(mosqueInvitations)
      .innerJoin(mosques, eq(mosqueInvitations.mosqueId, mosques.id))
      .where(eq(mosqueInvitations.tokenHash, tokenHash))
      .limit(1);

    const headers = new Headers(getRequestHeaders());
    const session = await getOptionalSession(headers);

    if (!row) {
      return { status: "NOT_FOUND" as const, loggedInUser: null };
    }
    if (row.usedAt) {
      return { status: "USED" as const, loggedInUser: null };
    }
    if (row.expiresAt.getTime() <= Date.now()) {
      return { status: "EXPIRED" as const, loggedInUser: null };
    }

    let loggedInUser: {
      id: string;
      name: string;
      email: string;
      activeMosqueCount: number;
      maxMosques: number;
      quotaReached: boolean;
    } | null = null;
    if (session) {
      const activeMemberships = await getUserActiveMemberships(session.user.id);
      const alreadyActiveInMosque = activeMemberships.some((m) => m.mosqueId === row.mosqueId);
      const activeMosqueCount = activeMemberships.length;
      loggedInUser = {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        activeMosqueCount,
        maxMosques: MAX_ACTIVE_MOSQUES_PER_USER,
        quotaReached: !alreadyActiveInMosque && activeMosqueCount >= MAX_ACTIVE_MOSQUES_PER_USER,
      };
    }

    return {
      status: "VALID" as const,
      mosqueName: row.mosqueName,
      mosqueSlug: row.mosqueSlug,
      role: row.role,
      lockedEmail: row.email,
      expiresAt: row.expiresAt.toISOString(),
      mode: getEnv().DEPLOYMENT_MODE,
      turnstileSiteKey: isSaas() ? getTurnstileSiteKey() : null,
      loggedInUser,
    };
  });

/**
 * Menerima undangan pengurus memakai klaim atomik untuk mencegah race condition
 * ketika dua pengguna mencoba memakai token yang sama secara bersamaan.
 */
export const acceptInvitationFn = createServerFn({ method: "POST" })
  .validator(acceptInvitationSchema)
  .handler(async ({ data }) => {
    const tokenHash = await hashToken(data.token);
    const headers = new Headers(getRequestHeaders());
    const existingSession = await getOptionalSession(headers);
    const db = getDb();

    if (!existingSession && isSaas()) {
      if (data.website && data.website.trim().length > 0) {
        return buildSilentPendingResponse(data.email ?? "", "Idarah");
      }

      const [invite] = await db
        .select({
          id: mosqueInvitations.id,
          mosqueId: mosqueInvitations.mosqueId,
          role: mosqueInvitations.role,
          email: mosqueInvitations.email,
          mosqueName: mosques.name,
        })
        .from(mosqueInvitations)
        .innerJoin(mosques, eq(mosqueInvitations.mosqueId, mosques.id))
        .where(
          and(
            eq(mosqueInvitations.tokenHash, tokenHash),
            isNull(mosqueInvitations.usedAt),
            gt(mosqueInvitations.expiresAt, sql`NOW()`)
          )
        )
        .limit(1);

      if (!invite) {
        throw new Error("Link undangan tidak valid, sudah dipakai, atau kedaluwarsa.");
      }
      if (!data.name || data.name.trim().length < 2) {
        throw new Error("Nama lengkap wajib diisi.");
      }
      const effectiveEmail = invite.email
        ? normalizeEmail(invite.email)
        : data.email
          ? normalizeEmail(data.email)
          : null;
      if (!effectiveEmail) throw new Error("Email wajib diisi.");
      if (!data.password || data.password.length < 8) {
        throw new Error("Password minimal 8 karakter.");
      }

      const [dup] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, effectiveEmail))
        .limit(1);
      if (dup) {
        throw new Error(
          "Email sudah terdaftar. Silakan login terlebih dahulu lalu buka kembali link undangan."
        );
      }

      return createPendingRegistrationAndSendEmail({
        headers,
        kind: "INVITE_ACCEPT",
        email: effectiveEmail,
        name: data.name,
        password: data.password,
        mosqueName: invite.mosqueName,
        roleLabel: ROLE_LABELS[invite.role],
        turnstileToken: data.turnstileToken,
        payload: {
          invitationId: invite.id,
          mosqueId: invite.mosqueId,
          mosqueName: invite.mosqueName,
          role: invite.role,
        },
      });
    }

    let createdEmail: string | null = null;
    let createdPassword: string | null = null;

    const outcome = await db.transaction(async (tx) => {
      const [invite] = await tx
        .update(mosqueInvitations)
        .set({ usedAt: sql`NOW()` })
        .where(
          and(
            eq(mosqueInvitations.tokenHash, tokenHash),
            isNull(mosqueInvitations.usedAt),
            gt(mosqueInvitations.expiresAt, sql`NOW()`)
          )
        )
        .returning();

      if (!invite) {
        throw new Error("Link undangan tidak valid, sudah dipakai, atau kedaluwarsa.");
      }

      const [mosque] = await tx
        .select({ id: mosques.id, slug: mosques.slug })
        .from(mosques)
        .where(eq(mosques.id, invite.mosqueId))
        .limit(1);

      if (!mosque) throw new Error("Masjid tidak ditemukan.");

      let targetUserId: string;
      if (existingSession) {
        if (
          invite.email &&
          normalizeEmail(existingSession.user.email) !== normalizeEmail(invite.email)
        ) {
          throw new Error(
            `Undangan ini khusus untuk email ${invite.email}. Silakan logout terlebih dahulu.`
          );
        }
        const { activeMemberships } = await lockUserAndGetActiveMemberships(
          tx,
          existingSession.user.id
        );
        const alreadyActiveInMosque = activeMemberships.some((m) => m.mosqueId === invite.mosqueId);
        if (!alreadyActiveInMosque && activeMemberships.length >= MAX_ACTIVE_MOSQUES_PER_USER) {
          throw new Error(
            "Akun Anda sudah mencapai batas maksimal 3 masjid aktif sehingga tidak dapat menerima undangan baru."
          );
        }
        targetUserId = existingSession.user.id;
      } else {
        if (!data.name || data.name.trim().length < 2) {
          throw new Error("Nama lengkap wajib diisi.");
        }
        const effectiveEmail = invite.email
          ? normalizeEmail(invite.email)
          : data.email
            ? normalizeEmail(data.email)
            : null;
        if (!effectiveEmail) throw new Error("Email wajib diisi.");
        if (!data.password || data.password.length < 8) {
          throw new Error("Password minimal 8 karakter.");
        }

        const [dup] = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.email, effectiveEmail))
          .limit(1);
        if (dup) {
          throw new Error(
            "Email sudah terdaftar. Silakan login terlebih dahulu lalu buka kembali link undangan."
          );
        }

        const newUser = await createCredentialUser(tx, {
          name: data.name,
          email: effectiveEmail,
          password: data.password,
          emailVerified: true,
          mustChangePassword: false,
        });
        targetUserId = newUser.id;
        createdEmail = effectiveEmail;
        createdPassword = data.password;
      }

      await tx
        .update(mosqueInvitations)
        .set({ usedBy: targetUserId })
        .where(eq(mosqueInvitations.id, invite.id));

      await tx
        .insert(mosqueMembers)
        .values({
          mosqueId: invite.mosqueId,
          userId: targetUserId,
          role: invite.role,
          departmentId: invite.departmentId,
          isActive: true,
        })
        .onConflictDoUpdate({
          target: [mosqueMembers.mosqueId, mosqueMembers.userId],
          set: {
            role: invite.role,
            departmentId: invite.departmentId,
            isActive: true,
          },
        });

      await auditService.record(tx, {
        mosqueId: invite.mosqueId,
        actorUserId: targetUserId,
        action: "INVITATION_ACCEPTED",
        entityType: "MOSQUE_MEMBER",
        entityId: targetUserId,
        afterData: { role: invite.role, invitationId: invite.id },
      });

      return { mosqueSlug: mosque.slug, mode: getEnv().DEPLOYMENT_MODE };
    });

    if (createdEmail && createdPassword) {
      await getAuth().api.signInEmail({
        body: { email: createdEmail, password: createdPassword },
        headers,
      });
    }

    return {
      status: "COMPLETED" as const,
      ...outcome,
    };
  });

export const createMemberAccountDirectFn = createServerFn({ method: "POST" })
  .validator(createDirectAccountSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user: actor } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "users:create"
    );

    const email = normalizeEmail(data.email);
    const db = getDb();

    const [existingUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existingUser) {
      throw new Error(
        "Email sudah terdaftar. Gunakan fitur Link Undangan untuk menambahkan akun yang sudah ada."
      );
    }

    if (isSaas()) {
      const scopedDepartmentId = await resolveScopedDepartmentId(
        db,
        mosque.id,
        data.role,
        data.departmentId
      );
      let departmentName: string | null = null;
      if (scopedDepartmentId) {
        const [dept] = await db
          .select({ name: departments.name })
          .from(departments)
          .where(and(eq(departments.id, scopedDepartmentId), eq(departments.mosqueId, mosque.id)))
          .limit(1);
        departmentName = dept?.name ?? null;
      }

      const pending = await createPendingDirectAccountAndSendEmail({
        mosqueId: mosque.id,
        mosqueName: mosque.name,
        actorUserId: actor.id,
        name: data.name,
        email,
        role: data.role,
        departmentId: scopedDepartmentId,
        departmentName,
      });

      await auditService.record(db, {
        mosqueId: mosque.id,
        actorUserId: actor.id,
        action: "MEMBER_DIRECT_VERIFICATION_SENT",
        entityType: "PENDING_REGISTRATION",
        entityId: pending.id,
        afterData: {
          email: pending.email,
          name: pending.name,
          role: data.role,
          departmentId: scopedDepartmentId,
          expiresAt: pending.expiresAt,
        },
      });

      return {
        status: "PENDING_VERIFICATION" as const,
        email: pending.email,
        name: pending.name,
        role: data.role,
        expiresAt: pending.expiresAt,
      };
    }

    const tempPassword = generateTemporaryPassword();

    await db.transaction(async (tx) => {
      const scopedDepartmentId = await resolveScopedDepartmentId(
        tx,
        mosque.id,
        data.role,
        data.departmentId
      );

      const newUser = await createCredentialUser(tx, {
        name: data.name,
        email,
        password: tempPassword,
        emailVerified: true,
        mustChangePassword: true,
      });

      const [membership] = await tx
        .insert(mosqueMembers)
        .values({
          mosqueId: mosque.id,
          userId: newUser.id,
          role: data.role,
          departmentId: scopedDepartmentId,
          isActive: true,
        })
        .returning({ id: mosqueMembers.id });

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: actor.id,
        action: "MEMBER_CREATED_DIRECT",
        entityType: "MOSQUE_MEMBER",
        entityId: membership?.id ?? newUser.id,
        afterData: {
          email,
          name: data.name,
          role: data.role,
          departmentId: scopedDepartmentId,
          mustChangePassword: true,
        },
      });
    });

    return {
      status: "CREATED" as const,
      email,
      name: data.name,
      role: data.role,
      temporaryPassword: tempPassword,
    };
  });

/** Mengirim ulang email verifikasi akun pengurus buatan admin dengan rotasi token dan batas jeda. */
export const resendDirectAccountVerificationFn = createServerFn({ method: "POST" })
  .validator(pendingDirectAccountTargetSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user: actor } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "users:create"
    );

    if (!isSaas()) {
      throw new Error("Verifikasi email hanya berlaku pada mode layanan bersama.");
    }

    if (!(await directResendMosqueLimiter.check(mosque.id)).allowed) {
      throw new Error(
        "Terlalu banyak permintaan kirim ulang email untuk masjid ini. Silakan coba beberapa saat lagi."
      );
    }

    const db = getDb();
    await purgeExpiredPendingRegistrations(db);

    const [pending] = await db
      .select()
      .from(pendingRegistrations)
      .where(
        and(
          eq(pendingRegistrations.id, data.pendingId),
          eq(pendingRegistrations.kind, "DIRECT_CREATE"),
          sql`${pendingRegistrations.payload}->>'mosqueId' = ${mosque.id}`,
          gt(pendingRegistrations.expiresAt, sql`NOW()`)
        )
      )
      .limit(1);

    if (!pending) {
      throw new Error(
        "Permintaan verifikasi tidak ditemukan atau sudah kedaluwarsa. Silakan buat ulang akun pengurus."
      );
    }

    if (pending.resendCount >= MAX_RESEND_COUNT) {
      throw new Error(
        "Batas kirim ulang email (3 kali) telah tercapai. Batalkan lalu buat ulang jika pengurus belum menerima email."
      );
    }

    const elapsedMs = Date.now() - pending.lastSentAt.getTime();
    if (elapsedMs < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000);
      throw new Error(`Tunggu ${waitSec} detik sebelum mengirim ulang email verifikasi.`);
    }

    const rawToken = generateInviteToken();
    const newTokenHash = await hashToken(rawToken);
    const now = new Date();
    const newExpiresAt = new Date(now.getTime() + VERIFICATION_TTL_MS);
    const newResendCount = pending.resendCount + 1;

    const [updated] = await db
      .update(pendingRegistrations)
      .set({
        tokenHash: newTokenHash,
        resendCount: newResendCount,
        lastSentAt: now,
        expiresAt: newExpiresAt,
        updatedAt: now,
      })
      .where(
        and(
          eq(pendingRegistrations.id, pending.id),
          eq(pendingRegistrations.tokenHash, pending.tokenHash)
        )
      )
      .returning({ id: pendingRegistrations.id });

    if (!updated) {
      throw new Error(
        "Permintaan verifikasi sedang diperbarui atau sudah tidak tersedia. Silakan muat ulang halaman."
      );
    }

    const payload = pending.payload as PendingDirectCreatePayload;

    try {
      await sendVerificationEmail(pending.email, {
        recipientName: pending.name,
        verifyUrl: buildVerifyEmailUrl(rawToken),
        kind: "DIRECT_CREATE",
        mosqueName: mosque.name,
        roleLabel: ROLE_LABELS[payload.role],
        expiresInMinutes: VERIFICATION_TTL_MINUTES,
      });
    } catch (err) {
      console.error("[EMAIL:direct_resend_failed]", err);
      await db
        .update(pendingRegistrations)
        .set({
          tokenHash: pending.tokenHash,
          resendCount: pending.resendCount,
          lastSentAt: pending.lastSentAt,
          expiresAt: pending.expiresAt,
          updatedAt: pending.updatedAt,
        })
        .where(
          and(
            eq(pendingRegistrations.id, pending.id),
            eq(pendingRegistrations.tokenHash, newTokenHash)
          )
        )
        .catch(() => {});
      throw new Error("Gagal mengirim ulang email verifikasi. Silakan coba beberapa saat lagi.", {
        cause: err,
      });
    }

    await auditService.record(db, {
      mosqueId: mosque.id,
      actorUserId: actor.id,
      action: "MEMBER_DIRECT_VERIFICATION_RESENT",
      entityType: "PENDING_REGISTRATION",
      entityId: pending.id,
      afterData: {
        email: pending.email,
        role: payload.role,
        resendCount: newResendCount,
        expiresAt: newExpiresAt.toISOString(),
      },
    });

    return {
      ok: true as const,
      email: pending.email,
      expiresAt: newExpiresAt.toISOString(),
      resendCount: newResendCount,
      remainingResends: Math.max(0, MAX_RESEND_COUNT - newResendCount),
      cooldownSeconds: RESEND_COOLDOWN_SECONDS,
    };
  });

/** Membatalkan permintaan verifikasi akun pengurus buatan admin yang masih tertunda. */
export const cancelDirectAccountVerificationFn = createServerFn({ method: "POST" })
  .validator(pendingDirectAccountTargetSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "users:delete"
    );

    if (!isSaas()) {
      throw new Error("Verifikasi email hanya berlaku pada mode layanan bersama.");
    }

    const db = getDb();
    await db.transaction(async (tx) => {
      const [deleted] = await tx
        .delete(pendingRegistrations)
        .where(
          and(
            eq(pendingRegistrations.id, data.pendingId),
            eq(pendingRegistrations.kind, "DIRECT_CREATE"),
            sql`${pendingRegistrations.payload}->>'mosqueId' = ${mosque.id}`
          )
        )
        .returning({
          id: pendingRegistrations.id,
          email: pendingRegistrations.email,
          name: pendingRegistrations.name,
          payload: pendingRegistrations.payload,
        });

      if (!deleted) {
        throw new Error("Permintaan verifikasi tidak ditemukan atau sudah diproses.");
      }

      const payload = deleted.payload as PendingDirectCreatePayload;
      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "MEMBER_DIRECT_VERIFICATION_CANCELED",
        entityType: "PENDING_REGISTRATION",
        entityId: deleted.id,
        beforeData: {
          email: deleted.email,
          name: deleted.name,
          role: payload.role,
          departmentId: payload.departmentId,
        },
      });
    });

    return { ok: true as const };
  });

export const updateMemberRoleOrStatusFn = createServerFn({ method: "POST" })
  .validator(updateMemberSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user: actor } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "users:update"
    );

    const db = getDb();
    await db.transaction(async (tx) => {
      const [target] = await tx
        .select()
        .from(mosqueMembers)
        .where(and(eq(mosqueMembers.id, data.memberId), eq(mosqueMembers.mosqueId, mosque.id)))
        .limit(1);

      if (!target) throw new Error("Data pengurus tidak ditemukan.");

      if (!target.isActive && data.isActive) {
        const { activeMemberships } = await lockUserAndGetActiveMemberships(tx, target.userId);
        const alreadyActiveInMosque = activeMemberships.some((m) => m.mosqueId === mosque.id);
        if (!alreadyActiveInMosque && activeMemberships.length >= MAX_ACTIVE_MOSQUES_PER_USER) {
          throw new Error(
            "Pengurus ini sudah tergabung di 3 masjid aktif lain sehingga tidak dapat diaktifkan kembali."
          );
        }
      }

      const losingAdmin =
        target.role === "ADMIN_KETUA" &&
        target.isActive &&
        (data.role !== "ADMIN_KETUA" || !data.isActive);

      if (losingAdmin) {
        const [adminCount] = await tx
          .select({ value: count() })
          .from(mosqueMembers)
          .where(
            and(
              eq(mosqueMembers.mosqueId, mosque.id),
              eq(mosqueMembers.role, "ADMIN_KETUA"),
              eq(mosqueMembers.isActive, true)
            )
          );
        if (Number(adminCount?.value ?? 0) <= 1) {
          throw new Error(
            "Tidak dapat menonaktifkan atau mengubah peran Admin/Ketua terakhir yang aktif."
          );
        }
      }

      const rawNextDepartmentId =
        data.departmentId !== undefined ? data.departmentId : target.departmentId;
      const scopedDepartmentId = await resolveScopedDepartmentId(
        tx,
        mosque.id,
        data.role,
        rawNextDepartmentId
      );

      await tx
        .update(mosqueMembers)
        .set({ role: data.role, departmentId: scopedDepartmentId, isActive: data.isActive })
        .where(eq(mosqueMembers.id, target.id));

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: actor.id,
        action: "MEMBER_UPDATED",
        entityType: "MOSQUE_MEMBER",
        entityId: target.id,
        beforeData: {
          role: target.role,
          departmentId: target.departmentId,
          isActive: target.isActive,
        },
        afterData: {
          role: data.role,
          departmentId: scopedDepartmentId,
          isActive: data.isActive,
        },
      });
    });

    return { ok: true };
  });

export const resetMemberPasswordFn = createServerFn({ method: "POST" })
  .validator(resetPasswordSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const { mosque, user: actor } = await requireMosqueAccess(
      headers,
      { slug: data.slug },
      "users:update"
    );

    const db = getDb();
    const [target] = await db
      .select({
        memberId: mosqueMembers.id,
        userId: mosqueMembers.userId,
        email: users.email,
        name: users.name,
      })
      .from(mosqueMembers)
      .innerJoin(users, eq(mosqueMembers.userId, users.id))
      .where(
        and(
          eq(mosqueMembers.id, data.memberId),
          eq(mosqueMembers.mosqueId, mosque.id),
          eq(mosqueMembers.isActive, true)
        )
      )
      .limit(1);

    if (!target) {
      throw new Error("Pengurus aktif tidak ditemukan di masjid ini.");
    }

    if (isSaas()) {
      const [activeMosqueCount] = await db
        .select({ value: count() })
        .from(mosqueMembers)
        .where(and(eq(mosqueMembers.userId, target.userId), eq(mosqueMembers.isActive, true)));
      if (Number(activeMosqueCount?.value ?? 0) > 1) {
        throw new Error(
          "Reset password langsung tidak diizinkan karena akun ini tergabung di lebih dari 1 masjid."
        );
      }
    }

    const tempPassword = generateTemporaryPassword();

    await db.transaction(async (tx) => {
      await updateCredentialPasswordAndRevokeSessions(tx, target.userId, tempPassword, true);

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: actor.id,
        action: "PASSWORD_RESET_BY_ADMIN",
        entityType: "USER",
        entityId: target.userId,
        afterData: { mustChangePassword: true, sessionsRevoked: true },
      });
    });

    return {
      name: target.name,
      email: target.email,
      temporaryPassword: tempPassword,
    };
  });
