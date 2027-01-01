import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { and, eq, gt, isNull, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/index";
import {
  mosqueInvitations,
  mosqueMembers,
  mosques,
  pendingEmailChanges,
  pendingRegistrations,
  sessions,
  users,
  type PendingDirectCreatePayload,
  type PendingInviteAcceptPayload,
  type PendingSaasRegisterPayload,
} from "@/db/schema/core";
import { departments } from "@/db/schema/kelembagaan";
import { seedNewMosqueDefaults } from "@/db/seed";
import { auditService } from "@/lib/audit";
import {
  createCredentialUser,
  createCredentialUserFromHash,
  generateInviteToken,
  hashToken,
  normalizeEmail,
} from "@/lib/auth/credentials";
import { translateBetterAuthError } from "@/lib/auth/errors";
import { getAuth } from "@/lib/auth/index";
import { createAuthenticatedSessionCookie } from "@/lib/auth/session";
import { sendVerificationEmail } from "@/lib/email/index";
import { getEnv, getTurnstileSiteKey, isSaas, isSelfHost } from "@/lib/env";
import { extractClientIp } from "@/lib/rate-limit";
import { ROLE_LABELS } from "@/lib/rbac";
import { parseSidebarStateCookie } from "@/lib/sidebar-cookie";
import {
  canUserCreateAdditionalMosque,
  getOptionalSession,
  getSelfHostStatus,
  getUserActiveMemberships,
  lockUserAndGetActiveMemberships,
  MAX_ACTIVE_MOSQUES_PER_USER,
  requireSession,
  resolvePublicTenant,
  validateMosqueSlug,
} from "@/lib/tenant";
import {
  checkSlugAvailabilitySchema,
  completeEmailVerificationSchema,
  completeFirstPasswordSchema,
  registerSaasSchema,
  resendVerificationSchema,
  setupSelfHostSchema,
  verifyEmailPreviewSchema,
} from "./schemas";
import {
  addMosqueIpLimiter,
  addMosqueUserLimiter,
  authSlugCheckUserLimiter,
  buildSilentPendingResponse,
  buildVerifyEmailUrl,
  createPendingRegistrationAndSendEmail,
  MAX_RESEND_COUNT,
  publicSlugCheckIpLimiter,
  purgeExpiredPendingRegistrations,
  RESEND_COOLDOWN_MS,
  RESEND_COOLDOWN_SECONDS,
  resendIpLimiter,
  slugCheckIpLimiter,
  VERIFICATION_TTL_MINUTES,
  VERIFICATION_TTL_MS,
} from "./verification-service";

function toSlugBase(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned.length >= 3 ? cleaned : "masjid-utama";
}

function isUniqueConstraintError(err: unknown, targetHint?: string): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as {
    code?: string;
    constraint_name?: string;
    message?: string;
    cause?: unknown;
  };
  const cause =
    record.cause && typeof record.cause === "object"
      ? (record.cause as { code?: string; constraint_name?: string; message?: string })
      : undefined;
  const code = record.code ?? cause?.code;
  if (code !== "23505") return false;
  if (!targetHint) return true;
  const combined = `${record.constraint_name ?? ""} ${cause?.constraint_name ?? ""} ${record.message ?? ""} ${cause?.message ?? ""}`;
  return combined.includes(targetHint);
}

export const getPublicAuthConfigFn = createServerFn({ method: "GET" }).handler(async () => {
  return {
    turnstileSiteKey: getTurnstileSiteKey(),
  };
});

export const getAppBootStateFn = createServerFn({ method: "GET" }).handler(async () => {
  const mode = getEnv().DEPLOYMENT_MODE;
  const headers = new Headers(getRequestHeaders());
  const session = await getOptionalSession(headers);
  const selfHostStatus =
    mode === "self-host" ? await getSelfHostStatus() : { initialized: true, mosqueCount: 0 };

  const memberships = session
    ? (await getUserActiveMemberships(session.user.id)).map((m) => ({
        ...m,
        mosqueLogoUrl: m.mosqueLogoFileId ? `/api/files/${m.mosqueLogoFileId}` : null,
      }))
    : [];

  const mustChangePassword = Boolean(
    (session?.user as { mustChangePassword?: boolean } | undefined)?.mustChangePassword
  );

  return {
    mode,
    initialized: selfHostStatus.initialized,
    user: session
      ? {
          id: session.user.id,
          name: session.user.name,
          email: session.user.email,
          image: session.user.image ?? null,
          emailVerified: Boolean(session.user.emailVerified),
          mustChangePassword,
        }
      : null,
    memberships,
    sidebarOpen: parseSidebarStateCookie(headers.get("cookie")),
  };
});

export const getPublicMosqueFn = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string().optional() }).optional())
  .handler(async ({ data }) => {
    const mode = getEnv().DEPLOYMENT_MODE;
    const mosque = await resolvePublicTenant(data?.slug);
    return { mode, mosque };
  });

export const setupSelfHostMosqueFn = createServerFn({ method: "POST" })
  .validator(setupSelfHostSchema)
  .handler(async ({ data }) => {
    if (!isSelfHost()) {
      throw new Error("Setup awal hanya tersedia pada instalasi mandiri.");
    }

    const db = getDb();
    const status = await getSelfHostStatus();
    if (status.initialized) {
      throw new Error("Instalasi mandiri sudah diinisialisasi.");
    }

    const email = normalizeEmail(data.adminEmail);
    const slug = toSlugBase(data.mosqueName);

    const created = await db.transaction(async (tx) => {
      const user = await createCredentialUser(tx, {
        name: data.adminName,
        email,
        password: data.adminPassword,
        emailVerified: true,
        mustChangePassword: false,
      });

      const [mosque] = await tx
        .insert(mosques)
        .values({
          slug,
          name: data.mosqueName,
          address: data.mosqueAddress || null,
          phone: data.mosquePhone || null,
          email,
        })
        .returning();

      if (!mosque) throw new Error("Gagal membuat data masjid.");

      await tx.insert(mosqueMembers).values({
        mosqueId: mosque.id,
        userId: user.id,
        role: "ADMIN_KETUA",
      });

      await seedNewMosqueDefaults(tx, mosque.id);

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "MOSQUE_CREATED",
        entityType: "MOSQUE",
        entityId: mosque.id,
        afterData: { name: mosque.name, slug: mosque.slug, mode: "self-host" },
      });

      return { mosque, user };
    });

    await getAuth().api.signInEmail({
      body: { email, password: data.adminPassword },
      headers: new Headers(getRequestHeaders()),
    });

    return {
      mosqueSlug: created.mosque.slug,
      mosqueName: created.mosque.name,
    };
  });

export const registerSaasMosqueFn = createServerFn({ method: "POST" })
  .validator(registerSaasSchema)
  .handler(async ({ data }) => {
    if (!isSaas()) {
      throw new Error("Registrasi masjid baru hanya tersedia pada mode layanan bersama.");
    }

    const headers = new Headers(getRequestHeaders());
    const existingSession = await getOptionalSession(headers);

    if (!existingSession && data.website && data.website.trim().length > 0) {
      return buildSilentPendingResponse(data.adminEmail ?? "", data.mosqueName);
    }

    const slugCheck = validateMosqueSlug(data.slug);
    if (!slugCheck.ok) {
      throw new Error(slugCheck.message);
    }

    const db = getDb();

    const [dupSlug] = await db
      .select({ id: mosques.id })
      .from(mosques)
      .where(eq(mosques.slug, slugCheck.slug))
      .limit(1);
    if (dupSlug) {
      throw new Error(`Slug "${slugCheck.slug}" sudah digunakan masjid lain.`);
    }

    if (!existingSession) {
      if (!data.adminName || data.adminName.trim().length < 2) {
        throw new Error("Nama pengurus wajib diisi.");
      }
      if (!data.adminEmail || !data.adminPassword) {
        throw new Error("Email dan password wajib diisi untuk membuat akun baru.");
      }
      const normalized = normalizeEmail(data.adminEmail);
      const [dupUser] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, normalized))
        .limit(1);
      if (dupUser) {
        throw new Error(
          "Email sudah terdaftar. Silakan login terlebih dahulu untuk mendaftarkan masjid baru."
        );
      }

      const payload: PendingSaasRegisterPayload = {
        mosqueName: data.mosqueName.trim(),
        slug: slugCheck.slug,
        mosqueAddress: data.mosqueAddress || null,
        termsAcceptedAt: new Date().toISOString(),
      };

      return createPendingRegistrationAndSendEmail({
        headers,
        kind: "SAAS_REGISTER",
        email: normalized,
        name: data.adminName,
        password: data.adminPassword,
        mosqueName: payload.mosqueName,
        turnstileToken: data.turnstileToken,
        payload,
      });
    }

    const clientIp = extractClientIp(headers);
    if (!(await addMosqueUserLimiter.check(existingSession.user.id)).allowed) {
      throw new Error(
        "Terlalu banyak percobaan penambahan masjid. Silakan coba beberapa saat lagi."
      );
    }
    if (!(await addMosqueIpLimiter.check(clientIp)).allowed) {
      throw new Error(
        "Terlalu banyak percobaan penambahan masjid dari jaringan ini. Silakan coba beberapa saat lagi."
      );
    }

    let result: { slug: string; name: string };
    try {
      result = await db.transaction(async (tx) => {
        const { user: lockedUser, activeMemberships } = await lockUserAndGetActiveMemberships(
          tx,
          existingSession.user.id
        );
        if (!lockedUser?.emailVerified) {
          throw new Error("Email akun Anda harus terverifikasi sebelum menambahkan masjid baru.");
        }
        if (!canUserCreateAdditionalMosque(activeMemberships)) {
          throw new Error(
            "Penambahan masjid baru hanya tersedia untuk akun dengan peran Admin/Ketua."
          );
        }
        if (activeMemberships.length >= MAX_ACTIVE_MOSQUES_PER_USER) {
          throw new Error("Batas maksimal 3 masjid aktif per akun telah tercapai.");
        }

        const [takenSlug] = await tx
          .select({ id: mosques.id })
          .from(mosques)
          .where(eq(mosques.slug, slugCheck.slug))
          .limit(1);
        if (takenSlug) {
          throw new Error(`Slug "${slugCheck.slug}" sudah digunakan masjid lain.`);
        }

        const acceptedAt = new Date();
        const userId = existingSession.user.id;

        const [mosque] = await tx
          .insert(mosques)
          .values({
            slug: slugCheck.slug,
            name: data.mosqueName,
            address: data.mosqueAddress || null,
            email: existingSession.user.email,
            termsAcceptedAt: acceptedAt,
          })
          .returning();

        if (!mosque) throw new Error("Gagal membuat masjid baru.");

        await tx.insert(mosqueMembers).values({
          mosqueId: mosque.id,
          userId,
          role: "ADMIN_KETUA",
        });

        await seedNewMosqueDefaults(tx, mosque.id);

        await auditService.record(tx, {
          mosqueId: mosque.id,
          actorUserId: userId,
          action: "MOSQUE_CREATED",
          entityType: "MOSQUE",
          entityId: mosque.id,
          afterData: {
            name: mosque.name,
            slug: mosque.slug,
            mode: "saas",
            termsAcceptedAt: acceptedAt.toISOString(),
          },
        });

        return mosque;
      });
    } catch (err) {
      if (isUniqueConstraintError(err, "mosques_slug")) {
        throw new Error(`Slug "${slugCheck.slug}" sudah digunakan masjid lain.`, { cause: err });
      }
      throw err;
    }

    return {
      status: "COMPLETED" as const,
      mosqueSlug: result.slug,
      mosqueName: result.name,
    };
  });

export const resendVerificationEmailFn = createServerFn({ method: "POST" })
  .validator(resendVerificationSchema)
  .handler(async ({ data }) => {
    if (!isSaas()) {
      throw new Error("Verifikasi email hanya berlaku pada mode layanan bersama.");
    }

    const headers = new Headers(getRequestHeaders());
    const clientIp = extractClientIp(headers);
    if (!(await resendIpLimiter.check(clientIp)).allowed) {
      throw new Error("Terlalu banyak permintaan kirim ulang. Silakan coba beberapa saat lagi.");
    }

    const email = normalizeEmail(data.email);
    const db = getDb();
    await purgeExpiredPendingRegistrations(db);

    const [pending] = await db
      .select()
      .from(pendingRegistrations)
      .where(
        and(eq(pendingRegistrations.email, email), gt(pendingRegistrations.expiresAt, sql`NOW()`))
      )
      .limit(1);

    if (!pending) {
      throw new Error(
        "Pendaftaran belum ditemukan atau tautan sudah kedaluwarsa. Silakan ulangi pendaftaran."
      );
    }

    if (pending.kind === "DIRECT_CREATE") {
      throw new Error(
        "Tautan verifikasi akun pengurus hanya dapat dikirim ulang oleh Admin/Ketua masjid."
      );
    }

    if (pending.resendCount >= MAX_RESEND_COUNT) {
      throw new Error(
        "Batas kirim ulang email (3 kali) telah tercapai. Silakan periksa folder spam atau ulangi pendaftaran."
      );
    }

    const elapsedMs = Date.now() - pending.lastSentAt.getTime();
    if (elapsedMs < RESEND_COOLDOWN_MS) {
      const waitSeconds = Math.max(1, Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000));
      throw new Error(`Mohon tunggu ${waitSeconds} detik sebelum mengirim ulang email.`);
    }

    const rawToken = generateInviteToken();
    const newTokenHash = await hashToken(rawToken);
    const now = new Date();
    const newExpiresAt = new Date(now.getTime() + VERIFICATION_TTL_MS);
    const newResendCount = pending.resendCount + 1;

    await db
      .update(pendingRegistrations)
      .set({
        tokenHash: newTokenHash,
        resendCount: newResendCount,
        lastSentAt: now,
        expiresAt: newExpiresAt,
        updatedAt: now,
      })
      .where(eq(pendingRegistrations.id, pending.id));

    const payload = pending.payload;
    const isInvite = pending.kind === "INVITE_ACCEPT";
    const mosqueName = payload.mosqueName;
    const roleLabel = isInvite
      ? ROLE_LABELS[(payload as PendingInviteAcceptPayload).role]
      : undefined;

    try {
      await sendVerificationEmail(email, {
        recipientName: pending.name,
        verifyUrl: buildVerifyEmailUrl(rawToken),
        kind: pending.kind,
        mosqueName,
        roleLabel,
        expiresInMinutes: VERIFICATION_TTL_MINUTES,
      });
    } catch (err) {
      console.error("[EMAIL:resend_failed]", err);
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

    return {
      ok: true as const,
      email,
      expiresAt: newExpiresAt.toISOString(),
      remainingResends: Math.max(0, MAX_RESEND_COUNT - newResendCount),
      cooldownSeconds: RESEND_COOLDOWN_SECONDS,
    };
  });

/** Membaca pratinjau token verifikasi secara read-only agar aman dari link scanner email. */
export const getEmailVerificationPreviewFn = createServerFn({ method: "GET" })
  .validator(verifyEmailPreviewSchema)
  .handler(async ({ data }) => {
    if (!isSaas()) {
      return { status: "INVALID" as const };
    }

    const tokenHash = await hashToken(data.token);
    const db = getDb();
    const [pending] = await db
      .select({
        id: pendingRegistrations.id,
        kind: pendingRegistrations.kind,
        email: pendingRegistrations.email,
        name: pendingRegistrations.name,
        payload: pendingRegistrations.payload,
        expiresAt: pendingRegistrations.expiresAt,
      })
      .from(pendingRegistrations)
      .where(eq(pendingRegistrations.tokenHash, tokenHash))
      .limit(1);

    if (!pending) {
      const [emailChange] = await db
        .select({
          userId: pendingEmailChanges.userId,
          newEmail: pendingEmailChanges.newEmail,
          expiresAt: pendingEmailChanges.expiresAt,
          userName: users.name,
          currentEmail: users.email,
        })
        .from(pendingEmailChanges)
        .innerJoin(users, eq(pendingEmailChanges.userId, users.id))
        .where(eq(pendingEmailChanges.tokenHash, tokenHash))
        .limit(1);

      if (!emailChange) {
        return { status: "INVALID" as const };
      }
      if (emailChange.expiresAt.getTime() <= Date.now()) {
        return { status: "EXPIRED" as const, kind: "EMAIL_CHANGE" as const };
      }

      const [taken] = await db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.email, emailChange.newEmail), ne(users.id, emailChange.userId)))
        .limit(1);
      if (taken) {
        return { status: "EMAIL_TAKEN" as const, newEmail: emailChange.newEmail };
      }

      return {
        status: "VALID" as const,
        kind: "EMAIL_CHANGE" as const,
        name: emailChange.userName,
        currentEmail: emailChange.currentEmail,
        newEmail: emailChange.newEmail,
        expiresAt: emailChange.expiresAt.toISOString(),
      };
    }
    if (pending.expiresAt.getTime() <= Date.now()) {
      return { status: "EXPIRED" as const, kind: pending.kind };
    }

    const [existingUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, pending.email))
      .limit(1);
    if (existingUser) {
      return { status: "ALREADY_REGISTERED" as const, email: pending.email };
    }

    if (pending.kind === "INVITE_ACCEPT") {
      const payload = pending.payload as PendingInviteAcceptPayload;
      const [invite] = await db
        .select({ id: mosqueInvitations.id })
        .from(mosqueInvitations)
        .where(
          and(
            eq(mosqueInvitations.id, payload.invitationId),
            isNull(mosqueInvitations.usedAt),
            gt(mosqueInvitations.expiresAt, sql`NOW()`)
          )
        )
        .limit(1);
      if (!invite) {
        return { status: "INVITE_UNAVAILABLE" as const, mosqueName: payload.mosqueName };
      }

      return {
        status: "VALID" as const,
        kind: "INVITE_ACCEPT" as const,
        email: pending.email,
        name: pending.name,
        mosqueName: payload.mosqueName,
        role: payload.role,
        expiresAt: pending.expiresAt.toISOString(),
      };
    }

    if (pending.kind === "DIRECT_CREATE") {
      const payload = pending.payload as PendingDirectCreatePayload;
      const [mosque] = await db
        .select({ id: mosques.id, name: mosques.name, isActive: mosques.isActive })
        .from(mosques)
        .where(eq(mosques.id, payload.mosqueId))
        .limit(1);
      if (!mosque || !mosque.isActive) {
        return { status: "INVALID" as const };
      }

      let departmentName: string | null = null;
      if (payload.role === "KOORDINATOR_BIDANG" && payload.departmentId) {
        const [dept] = await db
          .select({ name: departments.name })
          .from(departments)
          .where(and(eq(departments.id, payload.departmentId), eq(departments.mosqueId, mosque.id)))
          .limit(1);
        departmentName = dept?.name ?? null;
      }

      return {
        status: "VALID" as const,
        kind: "DIRECT_CREATE" as const,
        email: pending.email,
        name: pending.name,
        mosqueName: mosque.name,
        role: payload.role,
        departmentName,
        expiresAt: pending.expiresAt.toISOString(),
      };
    }

    const payload = pending.payload as PendingSaasRegisterPayload;
    const [existingSlug] = await db
      .select({ id: mosques.id })
      .from(mosques)
      .where(eq(mosques.slug, payload.slug))
      .limit(1);

    return {
      status: "VALID" as const,
      kind: "SAAS_REGISTER" as const,
      email: pending.email,
      name: pending.name,
      mosqueName: payload.mosqueName,
      slug: payload.slug,
      slugConflict: Boolean(existingSlug),
      expiresAt: pending.expiresAt.toISOString(),
    };
  });

/**
 * Mengecek ketersediaan slug masjid secara ringan (single indexed lookup)
 * untuk halaman `/verify-email` (dengan `token`) maupun `/register` (tamu atau pengguna login).
 */
export const checkMosqueSlugAvailabilityFn = createServerFn({ method: "GET" })
  .validator(checkSlugAvailabilitySchema)
  .handler(async ({ data }) => {
    if (!isSaas()) {
      throw new Error("Pengecekan slug hanya tersedia pada mode layanan bersama.");
    }

    const headers = new Headers(getRequestHeaders());
    const clientIp = extractClientIp(headers);
    const db = getDb();

    if (data.token) {
      if (!(await slugCheckIpLimiter.check(clientIp)).allowed) {
        throw new Error("Terlalu banyak pengecekan slug. Tunggu sebentar lalu coba lagi.");
      }

      const tokenHash = await hashToken(data.token);
      const [pending] = await db
        .select({ id: pendingRegistrations.id, kind: pendingRegistrations.kind })
        .from(pendingRegistrations)
        .where(
          and(
            eq(pendingRegistrations.tokenHash, tokenHash),
            eq(pendingRegistrations.kind, "SAAS_REGISTER"),
            gt(pendingRegistrations.expiresAt, sql`NOW()`)
          )
        )
        .limit(1);

      if (!pending) {
        throw new Error("Sesi verifikasi tidak valid atau sudah kedaluwarsa.");
      }
    } else {
      const existingSession = await getOptionalSession(headers);
      if (existingSession) {
        if (
          !(await authSlugCheckUserLimiter.check(existingSession.user.id)).allowed ||
          !(await slugCheckIpLimiter.check(clientIp)).allowed
        ) {
          throw new Error("Terlalu banyak pengecekan slug. Tunggu sebentar lalu coba lagi.");
        }
      } else if (!(await publicSlugCheckIpLimiter.check(clientIp)).allowed) {
        throw new Error("Terlalu banyak pengecekan slug. Tunggu sebentar lalu coba lagi.");
      }
    }

    const slugCheck = validateMosqueSlug(data.slug);
    const normalizedSlug = data.slug.trim().toLowerCase();
    if (!slugCheck.ok) {
      return {
        available: false as const,
        normalizedSlug,
        reason: "INVALID" as const,
        message: slugCheck.message,
      };
    }

    const [taken] = await db
      .select({ id: mosques.id })
      .from(mosques)
      .where(eq(mosques.slug, slugCheck.slug))
      .limit(1);

    if (taken) {
      return {
        available: false as const,
        normalizedSlug: slugCheck.slug,
        reason: "TAKEN" as const,
        message: `Slug "${slugCheck.slug}" sudah digunakan masjid lain.`,
      };
    }

    return {
      available: true as const,
      normalizedSlug: slugCheck.slug,
      reason: "AVAILABLE" as const,
      message: `Slug "${slugCheck.slug}" tersedia.`,
    };
  });

/**
 * Mengaktifkan akun dari token verifikasi email secara atomik,
 * mempertahankan `pending_registrations` bila slug bentrok agar pengguna bisa mengganti slug langsung.
 */
export const completeEmailVerificationFn = createServerFn({ method: "POST" })
  .validator(completeEmailVerificationSchema)
  .handler(async ({ data }) => {
    if (!isSaas()) {
      return {
        ok: false as const,
        code: "INVALID" as const,
        message: "Verifikasi email hanya tersedia pada mode layanan bersama.",
      };
    }

    const tokenHash = await hashToken(data.token);
    const headers = new Headers(getRequestHeaders());
    const currentSession = await getOptionalSession(headers);
    const db = getDb();

    type Outcome =
      | { ok: true; kind: "REGISTRATION"; userId: string; mosqueSlug: string }
      | {
          ok: true;
          kind: "EMAIL_CHANGE";
          isLoggedInSameUser: boolean;
          redirectSlug: string | null;
        }
      | {
          ok: false;
          code:
            | "INVALID"
            | "EXPIRED"
            | "ALREADY_REGISTERED"
            | "EMAIL_TAKEN"
            | "INVITE_UNAVAILABLE"
            | "INVALID_SLUG"
            | "SLUG_TAKEN"
            | "INVALID_PASSWORD";
          message: string;
        };

    let attemptedEmailChange = false;
    let outcome: Outcome;
    try {
      outcome = await db.transaction(async (tx): Promise<Outcome> => {
        const [pending] = await tx
          .select()
          .from(pendingRegistrations)
          .where(eq(pendingRegistrations.tokenHash, tokenHash))
          .for("update")
          .limit(1);

        if (!pending) {
          const [emailChange] = await tx
            .select()
            .from(pendingEmailChanges)
            .where(eq(pendingEmailChanges.tokenHash, tokenHash))
            .for("update")
            .limit(1);

          if (!emailChange) {
            return {
              ok: false,
              code: "INVALID",
              message: "Tautan verifikasi tidak ditemukan atau sudah digunakan.",
            };
          }

          attemptedEmailChange = true;

          if (emailChange.expiresAt.getTime() <= Date.now()) {
            await tx.delete(pendingEmailChanges).where(eq(pendingEmailChanges.id, emailChange.id));
            return {
              ok: false,
              code: "EXPIRED",
              message:
                "Tautan verifikasi perubahan email sudah kedaluwarsa. Silakan ajukan ulang dari halaman Profil Saya.",
            };
          }

          const [lockedUser] = await tx
            .select({ id: users.id, email: users.email })
            .from(users)
            .where(eq(users.id, emailChange.userId))
            .for("update")
            .limit(1);

          if (!lockedUser) {
            await tx.delete(pendingEmailChanges).where(eq(pendingEmailChanges.id, emailChange.id));
            return {
              ok: false,
              code: "INVALID",
              message: "Akun pengguna tidak ditemukan.",
            };
          }

          const [taken] = await tx
            .select({ id: users.id })
            .from(users)
            .where(and(eq(users.email, emailChange.newEmail), ne(users.id, emailChange.userId)))
            .limit(1);

          if (taken) {
            await tx.delete(pendingEmailChanges).where(eq(pendingEmailChanges.id, emailChange.id));
            return {
              ok: false,
              code: "EMAIL_TAKEN",
              message: "Alamat email baru sudah digunakan oleh akun lain.",
            };
          }

          const now = new Date();
          await tx
            .update(users)
            .set({
              email: emailChange.newEmail,
              emailVerified: true,
              updatedAt: now,
            })
            .where(eq(users.id, emailChange.userId));

          const isLoggedInSameUser = currentSession?.user.id === emailChange.userId;
          if (isLoggedInSameUser) {
            await tx
              .delete(sessions)
              .where(
                and(
                  eq(sessions.userId, emailChange.userId),
                  ne(sessions.id, currentSession.session.id)
                )
              );
          } else {
            await tx.delete(sessions).where(eq(sessions.userId, emailChange.userId));
          }

          const activeMemberships = await getUserActiveMemberships(emailChange.userId, tx);
          for (const m of activeMemberships) {
            await auditService.record(tx, {
              mosqueId: m.mosqueId,
              actorUserId: emailChange.userId,
              action: "EMAIL_CHANGED",
              entityType: "USER",
              entityId: emailChange.userId,
              beforeData: { email: lockedUser.email },
              afterData: { email: emailChange.newEmail },
            });
          }

          await tx.delete(pendingEmailChanges).where(eq(pendingEmailChanges.id, emailChange.id));
          return {
            ok: true,
            kind: "EMAIL_CHANGE",
            isLoggedInSameUser,
            redirectSlug: activeMemberships[0]?.mosqueSlug ?? null,
          };
        }

        if (pending.expiresAt.getTime() <= Date.now()) {
          await tx.delete(pendingRegistrations).where(eq(pendingRegistrations.id, pending.id));
          return {
            ok: false,
            code: "EXPIRED",
            message:
              pending.kind === "DIRECT_CREATE"
                ? "Tautan verifikasi sudah kedaluwarsa. Minta Admin/Ketua masjid untuk membuat ulang akun Anda."
                : "Tautan verifikasi sudah kedaluwarsa. Silakan ulangi pendaftaran.",
          };
        }

        const [existingUser] = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.email, pending.email))
          .limit(1);
        if (existingUser) {
          await tx.delete(pendingRegistrations).where(eq(pendingRegistrations.id, pending.id));
          return {
            ok: false,
            code: "ALREADY_REGISTERED",
            message: "Email ini sudah terdaftar dan aktif. Silakan masuk melalui halaman login.",
          };
        }

        if (pending.kind === "SAAS_REGISTER") {
          const payload = pending.payload as PendingSaasRegisterPayload;
          const candidateSlug = data.slugOverride?.trim() ? data.slugOverride : payload.slug;
          const slugCheck = validateMosqueSlug(candidateSlug);
          if (!slugCheck.ok) {
            return {
              ok: false,
              code: "INVALID_SLUG",
              message: slugCheck.message,
            };
          }

          const [taken] = await tx
            .select({ id: mosques.id })
            .from(mosques)
            .where(eq(mosques.slug, slugCheck.slug))
            .limit(1);
          if (taken) {
            return {
              ok: false,
              code: "SLUG_TAKEN",
              message: `Slug "${slugCheck.slug}" sudah digunakan masjid lain. Silakan pilih slug lain.`,
            };
          }

          if (!pending.passwordHash) {
            return {
              ok: false,
              code: "INVALID",
              message: "Data verifikasi tidak lengkap. Silakan ulangi pendaftaran.",
            };
          }

          const acceptedAt = new Date(payload.termsAcceptedAt);
          const user = await createCredentialUserFromHash(tx, {
            name: pending.name,
            email: pending.email,
            passwordHash: pending.passwordHash,
            emailVerified: true,
            mustChangePassword: false,
            termsAcceptedAt: Number.isNaN(acceptedAt.getTime()) ? new Date() : acceptedAt,
          });

          const [mosque] = await tx
            .insert(mosques)
            .values({
              slug: slugCheck.slug,
              name: payload.mosqueName,
              address: payload.mosqueAddress,
              email: pending.email,
              termsAcceptedAt: Number.isNaN(acceptedAt.getTime()) ? new Date() : acceptedAt,
            })
            .returning();

          if (!mosque) {
            throw new Error("Gagal membuat data masjid.");
          }

          await tx.insert(mosqueMembers).values({
            mosqueId: mosque.id,
            userId: user.id,
            role: "ADMIN_KETUA",
          });

          await seedNewMosqueDefaults(tx, mosque.id);

          await auditService.record(tx, {
            mosqueId: mosque.id,
            actorUserId: user.id,
            action: "MOSQUE_CREATED",
            entityType: "MOSQUE",
            entityId: mosque.id,
            afterData: {
              name: mosque.name,
              slug: mosque.slug,
              mode: "saas",
              emailVerified: true,
              termsAcceptedAt: (Number.isNaN(acceptedAt.getTime())
                ? new Date()
                : acceptedAt
              ).toISOString(),
            },
          });

          await tx.delete(pendingRegistrations).where(eq(pendingRegistrations.id, pending.id));
          return { ok: true, kind: "REGISTRATION", userId: user.id, mosqueSlug: mosque.slug };
        } else if (pending.kind === "INVITE_ACCEPT") {
          if (!pending.passwordHash) {
            return {
              ok: false,
              code: "INVALID",
              message: "Data verifikasi tidak lengkap. Silakan ulangi pendaftaran.",
            };
          }

          const payload = pending.payload as PendingInviteAcceptPayload;
          const [invite] = await tx
            .update(mosqueInvitations)
            .set({ usedAt: sql`NOW()` })
            .where(
              and(
                eq(mosqueInvitations.id, payload.invitationId),
                isNull(mosqueInvitations.usedAt),
                gt(mosqueInvitations.expiresAt, sql`NOW()`)
              )
            )
            .returning();

          if (!invite) {
            await tx.delete(pendingRegistrations).where(eq(pendingRegistrations.id, pending.id));
            return {
              ok: false,
              code: "INVITE_UNAVAILABLE",
              message:
                "Link undangan sudah digunakan, kedaluwarsa, atau dicabut sebelum verifikasi selesai.",
            };
          }

          const [mosque] = await tx
            .select({ id: mosques.id, slug: mosques.slug })
            .from(mosques)
            .where(eq(mosques.id, invite.mosqueId))
            .limit(1);

          if (!mosque) {
            await tx.delete(pendingRegistrations).where(eq(pendingRegistrations.id, pending.id));
            return {
              ok: false,
              code: "INVITE_UNAVAILABLE",
              message: "Masjid untuk undangan ini sudah tidak tersedia.",
            };
          }

          const newUser = await createCredentialUserFromHash(tx, {
            name: pending.name,
            email: pending.email,
            passwordHash: pending.passwordHash,
            emailVerified: true,
            mustChangePassword: false,
          });

          await tx
            .update(mosqueInvitations)
            .set({ usedBy: newUser.id })
            .where(eq(mosqueInvitations.id, invite.id));

          await tx
            .insert(mosqueMembers)
            .values({
              mosqueId: invite.mosqueId,
              userId: newUser.id,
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
            actorUserId: newUser.id,
            action: "INVITATION_ACCEPTED",
            entityType: "MOSQUE_MEMBER",
            entityId: newUser.id,
            afterData: { role: invite.role, invitationId: invite.id, emailVerified: true },
          });

          await tx.delete(pendingRegistrations).where(eq(pendingRegistrations.id, pending.id));
          return { ok: true, kind: "REGISTRATION", userId: newUser.id, mosqueSlug: mosque.slug };
        } else if (pending.kind === "DIRECT_CREATE") {
          const password = data.password ?? "";
          if (password.length < 8 || password.length > 128) {
            return {
              ok: false,
              code: "INVALID_PASSWORD",
              message: "Kata sandi minimal 8 karakter.",
            };
          }

          const payload = pending.payload as PendingDirectCreatePayload;
          const [mosque] = await tx
            .select({ id: mosques.id, slug: mosques.slug, isActive: mosques.isActive })
            .from(mosques)
            .where(eq(mosques.id, payload.mosqueId))
            .limit(1);

          if (!mosque || !mosque.isActive) {
            await tx.delete(pendingRegistrations).where(eq(pendingRegistrations.id, pending.id));
            return {
              ok: false,
              code: "INVALID",
              message: "Masjid untuk akun ini sudah tidak tersedia.",
            };
          }

          let validDepartmentId: string | null = null;
          if (payload.role === "KOORDINATOR_BIDANG" && payload.departmentId) {
            const [dept] = await tx
              .select({ id: departments.id })
              .from(departments)
              .where(
                and(eq(departments.id, payload.departmentId), eq(departments.mosqueId, mosque.id))
              )
              .limit(1);
            validDepartmentId = dept?.id ?? null;
          }

          const newUser = await createCredentialUser(tx, {
            name: pending.name,
            email: pending.email,
            password,
            emailVerified: true,
            mustChangePassword: false,
          });

          const [membership] = await tx
            .insert(mosqueMembers)
            .values({
              mosqueId: mosque.id,
              userId: newUser.id,
              role: payload.role,
              departmentId: validDepartmentId,
              isActive: true,
            })
            .returning({ id: mosqueMembers.id });

          await auditService.record(tx, {
            mosqueId: mosque.id,
            actorUserId: newUser.id,
            action: "MEMBER_CREATED_DIRECT_VERIFIED",
            entityType: "MOSQUE_MEMBER",
            entityId: membership?.id ?? newUser.id,
            afterData: {
              email: pending.email,
              name: pending.name,
              role: payload.role,
              departmentId: validDepartmentId,
              createdBy: payload.createdBy,
              emailVerified: true,
            },
          });

          await tx.delete(pendingRegistrations).where(eq(pendingRegistrations.id, pending.id));
          return { ok: true, kind: "REGISTRATION", userId: newUser.id, mosqueSlug: mosque.slug };
        }

        return {
          ok: false,
          code: "INVALID",
          message: "Tautan verifikasi tidak valid.",
        };
      });
    } catch (err) {
      if (isUniqueConstraintError(err, "mosques_slug")) {
        return {
          ok: false as const,
          code: "SLUG_TAKEN" as const,
          message: "Slug baru saja digunakan masjid lain. Silakan pilih slug lain.",
        };
      }
      if (isUniqueConstraintError(err, "users_email")) {
        if (attemptedEmailChange) {
          return {
            ok: false as const,
            code: "EMAIL_TAKEN" as const,
            message: "Alamat email baru sudah digunakan oleh akun lain.",
          };
        }
        return {
          ok: false as const,
          code: "ALREADY_REGISTERED" as const,
          message: "Email ini sudah terdaftar. Silakan masuk melalui halaman login.",
        };
      }
      throw err;
    }

    if (!outcome.ok) {
      return outcome;
    }

    if (outcome.kind === "EMAIL_CHANGE") {
      return {
        ok: true as const,
        kind: "EMAIL_CHANGE" as const,
        isLoggedInSameUser: outcome.isLoggedInSameUser,
        redirectSlug: outcome.redirectSlug,
      };
    }

    await createAuthenticatedSessionCookie(outcome.userId, headers);
    return {
      ok: true as const,
      kind: "REGISTRATION" as const,
      mosqueSlug: outcome.mosqueSlug,
    };
  });

export const completeFirstPasswordChangeFn = createServerFn({ method: "POST" })
  .validator(completeFirstPasswordSchema)
  .handler(async ({ data }) => {
    if (data.currentPassword === data.newPassword) {
      throw new Error("Password baru harus berbeda dari password sementara.");
    }

    const headers = new Headers(getRequestHeaders());
    const sessionResult = await requireSession(headers, {
      allowMustChangePassword: true,
    });

    try {
      await getAuth().api.changePassword({
        body: {
          currentPassword: data.currentPassword,
          newPassword: data.newPassword,
          revokeOtherSessions: true,
        },
        headers,
      });
    } catch (err) {
      // Avoid attaching raw Better Auth APIError as cause across TanStack Start RPC serialization.
      // oxlint-disable-next-line preserve-caught-error
      throw new Error(translateBetterAuthError(err, "Gagal mengganti kata sandi."));
    }

    const db = getDb();
    await db
      .update(users)
      .set({ mustChangePassword: false, updatedAt: new Date() })
      .where(eq(users.id, sessionResult.user.id));

    const memberships = await getUserActiveMemberships(sessionResult.user.id);
    for (const m of memberships) {
      await auditService.record(db, {
        mosqueId: m.mosqueId,
        actorUserId: sessionResult.user.id,
        action: "PASSWORD_CHANGED",
        entityType: "USER",
        entityId: sessionResult.user.id,
        afterData: { mustChangePassword: false },
      });
    }

    return {
      ok: true,
      redirectSlug: memberships[0]?.mosqueSlug ?? null,
      mode: getEnv().DEPLOYMENT_MODE,
    };
  });
