import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { and, eq, gt, lte, ne, sql } from "drizzle-orm";
import { getDb } from "@/db/index";
import { accounts, pendingEmailChanges, sessions, userAvatars, users } from "@/db/schema/core";
import { auditService } from "@/lib/audit";
import { generateInviteToken, hashToken, normalizeEmail } from "@/lib/auth/credentials";
import { translateBetterAuthError } from "@/lib/auth/errors";
import { getAuth } from "@/lib/auth/index";
import { sendEmailChangeVerificationEmail } from "@/lib/email/index";
import { getEnv, isSaas, isSelfHost } from "@/lib/env";
import { extractClientIp } from "@/lib/rate-limit";
import {
  buildAvatarUrl,
  cleanupOrphanUserAvatars,
  extractAvatarIdFromUrl,
} from "@/lib/storage/avatar";
import { getUserActiveMemberships, requireSession } from "@/lib/tenant";
import {
  changeUserPasswordSchema,
  requestEmailChangeSchema,
  updateUserProfileSchema,
} from "./schemas";

function isPgUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as { code?: string; cause?: { code?: string } };
  return record.code === "23505" || record.cause?.code === "23505";
}

/** Mengambil data profil pengguna aktif beserta info avatar dan status perubahan email tertunda. */
export const getUserProfileFn = createServerFn({ method: "GET" }).handler(async () => {
  const headers = new Headers(getRequestHeaders());
  const session = await requireSession(headers);
  const db = getDb();

  const [userRow] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      emailVerified: users.emailVerified,
      image: users.image,
    })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);

  if (!userRow) {
    throw new Error("Akun pengguna tidak ditemukan.");
  }

  const avatarId = extractAvatarIdFromUrl(userRow.image);
  let avatarFile: {
    id: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
  } | null = null;

  if (avatarId) {
    const [row] = await db
      .select({
        id: userAvatars.id,
        originalName: userAvatars.originalName,
        mimeType: userAvatars.mimeType,
        sizeBytes: userAvatars.sizeBytes,
      })
      .from(userAvatars)
      .where(and(eq(userAvatars.id, avatarId), eq(userAvatars.userId, userRow.id)))
      .limit(1);
    avatarFile = row ?? null;
  }

  let pendingEmailChange: {
    newEmail: string;
    expiresAt: string;
    remainingResends: number;
    maxResends: number;
    cooldownSeconds: number;
  } | null = null;

  if (isSaas()) {
    const { MAX_RESEND_COUNT, RESEND_COOLDOWN_MS } =
      await import("@/modules/onboarding/verification-service");

    await db
      .delete(pendingEmailChanges)
      .where(
        and(
          eq(pendingEmailChanges.userId, userRow.id),
          lte(pendingEmailChanges.expiresAt, sql`NOW()`)
        )
      );

    const [row] = await db
      .select({
        newEmail: pendingEmailChanges.newEmail,
        resendCount: pendingEmailChanges.resendCount,
        lastSentAt: pendingEmailChanges.lastSentAt,
        expiresAt: pendingEmailChanges.expiresAt,
      })
      .from(pendingEmailChanges)
      .where(
        and(
          eq(pendingEmailChanges.userId, userRow.id),
          gt(pendingEmailChanges.expiresAt, sql`NOW()`)
        )
      )
      .limit(1);

    if (row) {
      pendingEmailChange = {
        newEmail: row.newEmail,
        expiresAt: row.expiresAt.toISOString(),
        remainingResends: Math.max(0, MAX_RESEND_COUNT - row.resendCount),
        maxResends: MAX_RESEND_COUNT,
        cooldownSeconds: Math.max(
          0,
          Math.ceil((row.lastSentAt.getTime() + RESEND_COOLDOWN_MS - Date.now()) / 1000)
        ),
      };
    }
  }

  return {
    mode: getEnv().DEPLOYMENT_MODE,
    user: {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      emailVerified: Boolean(userRow.emailVerified),
      image: userRow.image ?? null,
    },
    avatarId: avatarFile ? avatarId : null,
    avatarFile,
    pendingEmailChange,
  };
});

/** Memperbarui nama lengkap dan foto profil pengguna aktif. */
export const updateUserProfileFn = createServerFn({ method: "POST" })
  .validator(updateUserProfileSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const session = await requireSession(headers);
    const db = getDb();
    const trimmedName = data.name.trim();

    const nextImage = await db.transaction(async (tx) => {
      const [current] = await tx
        .select({ image: users.image })
        .from(users)
        .where(eq(users.id, session.user.id))
        .limit(1);

      if (!current) {
        throw new Error("Akun pengguna tidak ditemukan.");
      }

      if (typeof data.avatarId === "string") {
        const [avatar] = await tx
          .select({ id: userAvatars.id })
          .from(userAvatars)
          .where(and(eq(userAvatars.id, data.avatarId), eq(userAvatars.userId, session.user.id)))
          .limit(1);
        if (!avatar) {
          throw new Error("Berkas foto profil tidak ditemukan atau tidak valid.");
        }
      }

      const resolvedImage =
        data.avatarId === undefined
          ? current.image
          : data.avatarId === null
            ? null
            : buildAvatarUrl(data.avatarId);

      await tx
        .update(users)
        .set({
          name: trimmedName,
          image: resolvedImage,
          updatedAt: new Date(),
        })
        .where(eq(users.id, session.user.id));

      return resolvedImage;
    });

    if (data.avatarId !== undefined) {
      await cleanupOrphanUserAvatars(session.user.id);
    }

    return {
      ok: true as const,
      name: trimmedName,
      image: nextImage,
    };
  });

/** Mengajukan perubahan alamat email (langsung pada mode self-host atau via verifikasi email pada mode SaaS). */
export const requestEmailChangeFn = createServerFn({ method: "POST" })
  .validator(requestEmailChangeSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const session = await requireSession(headers);
    const { emailChangeUserLimiter, emailChangeIpLimiter } = await import("./rate-limiters");

    if (!(await emailChangeUserLimiter.check(session.user.id)).allowed) {
      throw new Error(
        "Terlalu banyak permintaan perubahan email. Silakan coba beberapa saat lagi."
      );
    }
    if (!(await emailChangeIpLimiter.check(extractClientIp(headers))).allowed) {
      throw new Error(
        "Terlalu banyak permintaan perubahan email dari jaringan ini. Silakan coba beberapa saat lagi."
      );
    }

    const newEmail = normalizeEmail(data.newEmail);
    if (newEmail === normalizeEmail(session.user.email)) {
      throw new Error("Alamat email baru harus berbeda dari email saat ini.");
    }

    const db = getDb();
    const [account] = await db
      .select({ password: accounts.password })
      .from(accounts)
      .where(and(eq(accounts.userId, session.user.id), eq(accounts.providerId, "credential")))
      .limit(1);

    const { verifyPassword } = await import("better-auth/crypto");
    const passwordOk =
      account?.password &&
      (await verifyPassword({ hash: account.password, password: data.currentPassword }));
    if (!passwordOk) {
      throw new Error("Kata sandi saat ini tidak sesuai.");
    }

    const [taken] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, newEmail), ne(users.id, session.user.id)))
      .limit(1);
    if (taken) {
      throw new Error("Alamat email tersebut sudah digunakan oleh akun lain.");
    }

    if (isSelfHost()) {
      try {
        await db.transaction(async (tx) => {
          const [lockedUser] = await tx
            .select({ id: users.id, email: users.email })
            .from(users)
            .where(eq(users.id, session.user.id))
            .for("update")
            .limit(1);

          if (!lockedUser) {
            throw new Error("Akun pengguna tidak ditemukan.");
          }

          if (normalizeEmail(lockedUser.email) === newEmail) {
            throw new Error("Alamat email baru harus berbeda dari email saat ini.");
          }

          const [conflict] = await tx
            .select({ id: users.id })
            .from(users)
            .where(and(eq(users.email, newEmail), ne(users.id, session.user.id)))
            .limit(1);
          if (conflict) {
            throw new Error("Alamat email tersebut sudah digunakan oleh akun lain.");
          }

          await tx
            .update(users)
            .set({
              email: newEmail,
              emailVerified: true,
              updatedAt: new Date(),
            })
            .where(eq(users.id, session.user.id));

          await tx
            .delete(sessions)
            .where(and(eq(sessions.userId, session.user.id), ne(sessions.id, session.session.id)));

          const activeMemberships = await getUserActiveMemberships(session.user.id, tx);
          for (const m of activeMemberships) {
            await auditService.record(tx, {
              mosqueId: m.mosqueId,
              actorUserId: session.user.id,
              action: "EMAIL_CHANGED",
              entityType: "USER",
              entityId: session.user.id,
              beforeData: { email: lockedUser.email },
              afterData: { email: newEmail },
            });
          }
        });
      } catch (err) {
        if (isPgUniqueViolation(err)) {
          // oxlint-disable-next-line preserve-caught-error -- avoid serializing raw PG error across RPC
          throw new Error("Alamat email tersebut sudah digunakan oleh akun lain.");
        }
        throw err;
      }

      return {
        status: "COMPLETED" as const,
        email: newEmail,
      };
    }

    const { isDisposableEmail } = await import("@/lib/anti-spam");
    if (isDisposableEmail(newEmail)) {
      throw new Error(
        "Alamat email sementara (disposable) tidak diizinkan. Gunakan alamat email aktif."
      );
    }

    const {
      MAX_RESEND_COUNT,
      RESEND_COOLDOWN_SECONDS,
      VERIFICATION_TTL_MINUTES,
      VERIFICATION_TTL_MS,
      buildVerifyEmailUrl,
    } = await import("@/modules/onboarding/verification-service");

    const rawToken = generateInviteToken();
    const tokenHash = await hashToken(rawToken);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + VERIFICATION_TTL_MS);

    await db
      .insert(pendingEmailChanges)
      .values({
        userId: session.user.id,
        tokenHash,
        newEmail,
        resendCount: 0,
        lastSentAt: now,
        expiresAt,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: pendingEmailChanges.userId,
        set: {
          tokenHash,
          newEmail,
          resendCount: 0,
          lastSentAt: now,
          expiresAt,
          updatedAt: now,
        },
      });

    try {
      await sendEmailChangeVerificationEmail(newEmail, {
        recipientName: session.user.name,
        newEmail,
        verifyUrl: buildVerifyEmailUrl(rawToken),
        expiresInMinutes: VERIFICATION_TTL_MINUTES,
      });
    } catch (err) {
      console.error("[EMAIL:change_send_failed]", err);
      await db
        .delete(pendingEmailChanges)
        .where(
          and(
            eq(pendingEmailChanges.userId, session.user.id),
            eq(pendingEmailChanges.tokenHash, tokenHash)
          )
        )
        .catch(() => {});
      // oxlint-disable-next-line preserve-caught-error -- avoid serializing email provider error across RPC
      throw new Error("Gagal mengirim email verifikasi. Silakan coba beberapa saat lagi.");
    }

    return {
      status: "PENDING_VERIFICATION" as const,
      newEmail,
      expiresAt: expiresAt.toISOString(),
      resendCooldownSeconds: RESEND_COOLDOWN_SECONDS,
      maxResends: MAX_RESEND_COUNT,
    };
  });

/** Mengirim ulang tautan verifikasi untuk permintaan perubahan email yang sedang aktif. */
export const resendEmailChangeVerificationFn = createServerFn({ method: "POST" }).handler(
  async () => {
    const headers = new Headers(getRequestHeaders());
    const session = await requireSession(headers);

    if (!isSaas()) {
      throw new Error("Verifikasi email hanya berlaku pada mode layanan bersama.");
    }

    const { emailChangeResendUserLimiter, emailChangeResendIpLimiter } =
      await import("./rate-limiters");

    if (!(await emailChangeResendUserLimiter.check(session.user.id)).allowed) {
      throw new Error("Terlalu banyak permintaan kirim ulang. Silakan coba beberapa saat lagi.");
    }
    if (!(await emailChangeResendIpLimiter.check(extractClientIp(headers))).allowed) {
      throw new Error(
        "Terlalu banyak permintaan kirim ulang dari jaringan ini. Silakan coba beberapa saat lagi."
      );
    }

    const {
      MAX_RESEND_COUNT,
      RESEND_COOLDOWN_MS,
      RESEND_COOLDOWN_SECONDS,
      VERIFICATION_TTL_MINUTES,
      VERIFICATION_TTL_MS,
      buildVerifyEmailUrl,
    } = await import("@/modules/onboarding/verification-service");

    const db = getDb();
    await db
      .delete(pendingEmailChanges)
      .where(
        and(
          eq(pendingEmailChanges.userId, session.user.id),
          lte(pendingEmailChanges.expiresAt, sql`NOW()`)
        )
      );

    const [pending] = await db
      .select()
      .from(pendingEmailChanges)
      .where(
        and(
          eq(pendingEmailChanges.userId, session.user.id),
          gt(pendingEmailChanges.expiresAt, sql`NOW()`)
        )
      )
      .limit(1);

    if (!pending) {
      throw new Error("Tidak ada permintaan perubahan email yang aktif.");
    }

    if (pending.resendCount >= MAX_RESEND_COUNT) {
      throw new Error(
        `Batas kirim ulang email (${MAX_RESEND_COUNT} kali) telah tercapai. Silakan batalkan dan ajukan ulang.`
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

    const updated = await db
      .update(pendingEmailChanges)
      .set({
        tokenHash: newTokenHash,
        resendCount: newResendCount,
        lastSentAt: now,
        expiresAt: newExpiresAt,
        updatedAt: now,
      })
      .where(
        and(
          eq(pendingEmailChanges.id, pending.id),
          eq(pendingEmailChanges.tokenHash, pending.tokenHash)
        )
      )
      .returning({ id: pendingEmailChanges.id });

    if (updated.length === 0) {
      throw new Error("Permintaan kirim ulang sedang diproses. Silakan coba lagi.");
    }

    try {
      await sendEmailChangeVerificationEmail(pending.newEmail, {
        recipientName: session.user.name,
        newEmail: pending.newEmail,
        verifyUrl: buildVerifyEmailUrl(rawToken),
        expiresInMinutes: VERIFICATION_TTL_MINUTES,
      });
    } catch (err) {
      console.error("[EMAIL:change_resend_failed]", err);
      await db
        .update(pendingEmailChanges)
        .set({
          tokenHash: pending.tokenHash,
          resendCount: pending.resendCount,
          lastSentAt: pending.lastSentAt,
          expiresAt: pending.expiresAt,
          updatedAt: pending.updatedAt,
        })
        .where(
          and(
            eq(pendingEmailChanges.id, pending.id),
            eq(pendingEmailChanges.tokenHash, newTokenHash)
          )
        )
        .catch(() => {});
      // oxlint-disable-next-line preserve-caught-error -- avoid serializing email provider error across RPC
      throw new Error("Gagal mengirim ulang email verifikasi. Silakan coba beberapa saat lagi.");
    }

    return {
      ok: true as const,
      newEmail: pending.newEmail,
      expiresAt: newExpiresAt.toISOString(),
      remainingResends: Math.max(0, MAX_RESEND_COUNT - newResendCount),
      cooldownSeconds: RESEND_COOLDOWN_SECONDS,
    };
  }
);

/** Membatalkan permintaan perubahan alamat email yang sedang tertunda. */
export const cancelEmailChangeFn = createServerFn({ method: "POST" }).handler(async () => {
  const headers = new Headers(getRequestHeaders());
  const session = await requireSession(headers);
  const db = getDb();

  await db.delete(pendingEmailChanges).where(eq(pendingEmailChanges.userId, session.user.id));

  return { ok: true as const };
});

/** Mengganti kata sandi pengguna aktif dan mencabut sesi pada perangkat lain. */
export const changeUserPasswordFn = createServerFn({ method: "POST" })
  .validator(changeUserPasswordSchema)
  .handler(async ({ data }) => {
    const headers = new Headers(getRequestHeaders());
    const session = await requireSession(headers);
    const { changePasswordUserLimiter, changePasswordIpLimiter } = await import("./rate-limiters");

    if (!(await changePasswordUserLimiter.check(session.user.id)).allowed) {
      throw new Error("Terlalu banyak percobaan ubah kata sandi. Silakan coba beberapa saat lagi.");
    }
    if (!(await changePasswordIpLimiter.check(extractClientIp(headers))).allowed) {
      throw new Error(
        "Terlalu banyak percobaan ubah kata sandi dari jaringan ini. Silakan coba beberapa saat lagi."
      );
    }

    if (data.currentPassword === data.newPassword) {
      throw new Error("Kata sandi baru harus berbeda dari kata sandi saat ini.");
    }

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
      // oxlint-disable-next-line preserve-caught-error -- avoid serializing Better Auth APIError across RPC
      throw new Error(translateBetterAuthError(err, "Gagal mengganti kata sandi."));
    }

    const db = getDb();
    const memberships = await getUserActiveMemberships(session.user.id);
    for (const m of memberships) {
      await auditService.record(db, {
        mosqueId: m.mosqueId,
        actorUserId: session.user.id,
        action: "PASSWORD_CHANGED",
        entityType: "USER",
        entityId: session.user.id,
        afterData: { source: "profile" },
      });
    }

    return { ok: true as const };
  });
