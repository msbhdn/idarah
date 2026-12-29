import { hashPassword } from "better-auth/crypto";
import { and, eq, lte, sql } from "drizzle-orm";
import { getDb, type DbOrTx } from "@/db/index";
import {
  pendingRegistrations,
  type PendingRegistrationKind,
  type PendingRegistrationPayload,
} from "@/db/schema/core";
import { isDisposableEmail, verifyTurnstileToken } from "@/lib/anti-spam";
import { generateInviteToken, hashToken, normalizeEmail } from "@/lib/auth/credentials";
import { sendVerificationEmail } from "@/lib/email/index";
import { getEnv } from "@/lib/env";
import { createRateLimiter, extractClientIp } from "@/lib/rate-limit";

export const VERIFICATION_TTL_MS = 60 * 60 * 1000;
export const VERIFICATION_TTL_MINUTES = 60;
export const RESEND_COOLDOWN_MS = 60 * 1000;
export const RESEND_COOLDOWN_SECONDS = 60;
export const MAX_RESEND_COUNT = 3;

export const submitIpLimiter = createRateLimiter({
  prefix: "register-submit:ip",
  windowMs: 15 * 60 * 1000,
  maxRequests: 5,
});

export const submitEmailLimiter = createRateLimiter({
  prefix: "register-submit:email",
  windowMs: 15 * 60 * 1000,
  maxRequests: 3,
});

export const resendIpLimiter = createRateLimiter({
  prefix: "verify-resend:ip",
  windowMs: 15 * 60 * 1000,
  maxRequests: 8,
});

export const slugCheckIpLimiter = createRateLimiter({
  prefix: "verify-slug-check:ip",
  windowMs: 60 * 1000,
  maxRequests: 30,
});

export const publicSlugCheckIpLimiter = createRateLimiter({
  prefix: "register-slug-check:ip",
  windowMs: 60 * 1000,
  maxRequests: 20,
});

export const authSlugCheckUserLimiter = createRateLimiter({
  prefix: "register-slug-check:user",
  windowMs: 60 * 1000,
  maxRequests: 30,
});

export const addMosqueUserLimiter = createRateLimiter({
  prefix: "add-mosque:user",
  windowMs: 60 * 60 * 1000,
  maxRequests: 5,
});

export const addMosqueIpLimiter = createRateLimiter({
  prefix: "add-mosque:ip",
  windowMs: 60 * 60 * 1000,
  maxRequests: 10,
});

/** Respons standar setelah pendaftaran tamu masuk antrean verifikasi email. */
export interface PendingVerificationResponse {
  status: "PENDING_VERIFICATION";
  email: string;
  mosqueName: string;
  expiresAt: string;
  resendCooldownSeconds: number;
  maxResends: number;
}

/** Menghapus seluruh pendaftaran sementara yang telah kedaluwarsa secara oportunistik. */
export async function purgeExpiredPendingRegistrations(dbOrTx: DbOrTx): Promise<void> {
  await dbOrTx.delete(pendingRegistrations).where(lte(pendingRegistrations.expiresAt, sql`NOW()`));
}

/** Membuat respons sukses palsu tanpa menulis DB atau mengirim email ketika honeypot terisi. */
export function buildSilentPendingResponse(
  email: string,
  mosqueName: string
): PendingVerificationResponse {
  return {
    status: "PENDING_VERIFICATION",
    email: normalizeEmail(email),
    mosqueName,
    expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS).toISOString(),
    resendCooldownSeconds: RESEND_COOLDOWN_SECONDS,
    maxResends: MAX_RESEND_COUNT,
  };
}

/** Menyusun tautan absolut halaman verifikasi email. */
export function buildVerifyEmailUrl(rawToken: string): string {
  const baseUrl = getEnv().BETTER_AUTH_URL.replace(/\/+$/, "");
  return `${baseUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
}

export interface CreatePendingRegistrationInput {
  headers: Headers;
  kind: PendingRegistrationKind;
  email: string;
  name: string;
  password: string;
  mosqueName: string;
  roleLabel?: string;
  turnstileToken?: string;
  payload: PendingRegistrationPayload;
}

/**
 * Menjalankan pemeriksaan anti-spam (rate limit, disposable email, Turnstile),
 * menyimpan pendaftaran sementara dengan hash password dan hash token, lalu mengirim email verifikasi.
 * Jika pengiriman email gagal, record yang baru ditulis dihapus kembali agar tidak meninggalkan sampah DB.
 */
export async function createPendingRegistrationAndSendEmail(
  input: CreatePendingRegistrationInput
): Promise<PendingVerificationResponse> {
  const email = normalizeEmail(input.email);
  const clientIp = extractClientIp(input.headers);

  if (!(await submitIpLimiter.check(clientIp)).allowed) {
    throw new Error(
      "Terlalu banyak permintaan pendaftaran dari jaringan ini. Silakan coba beberapa saat lagi."
    );
  }
  if (!(await submitEmailLimiter.check(email)).allowed) {
    throw new Error(
      "Terlalu banyak permintaan verifikasi untuk email ini. Silakan periksa kotak masuk Anda atau coba beberapa saat lagi."
    );
  }

  if (isDisposableEmail(email)) {
    throw new Error(
      "Alamat email sementara (disposable) tidak diizinkan. Gunakan alamat email aktif milik Anda atau masjid."
    );
  }

  const turnstile = await verifyTurnstileToken(input.turnstileToken, clientIp);
  if (!turnstile.ok) {
    throw new Error(turnstile.message ?? "Verifikasi keamanan gagal.");
  }

  const db = getDb();
  await purgeExpiredPendingRegistrations(db);

  const rawToken = generateInviteToken();
  const tokenHash = await hashToken(rawToken);
  const passwordHash = await hashPassword(input.password);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + VERIFICATION_TTL_MS);

  const [saved] = await db
    .insert(pendingRegistrations)
    .values({
      kind: input.kind,
      tokenHash,
      email,
      name: input.name.trim(),
      passwordHash,
      payload: input.payload,
      resendCount: 0,
      lastSentAt: now,
      expiresAt,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: pendingRegistrations.email,
      set: {
        kind: input.kind,
        tokenHash,
        name: input.name.trim(),
        passwordHash,
        payload: input.payload,
        resendCount: 0,
        lastSentAt: now,
        expiresAt,
        updatedAt: now,
      },
    })
    .returning({ id: pendingRegistrations.id, tokenHash: pendingRegistrations.tokenHash });

  if (!saved) {
    throw new Error("Gagal menyiapkan verifikasi email. Silakan coba lagi.");
  }

  try {
    await sendVerificationEmail(email, {
      recipientName: input.name.trim(),
      verifyUrl: buildVerifyEmailUrl(rawToken),
      kind: input.kind,
      mosqueName: input.mosqueName,
      roleLabel: input.roleLabel,
      expiresInMinutes: VERIFICATION_TTL_MINUTES,
    });
  } catch (err) {
    console.error("[EMAIL:send_failed]", err);
    await db
      .delete(pendingRegistrations)
      .where(
        and(
          eq(pendingRegistrations.id, saved.id),
          eq(pendingRegistrations.tokenHash, saved.tokenHash)
        )
      )
      .catch(() => {});
    throw new Error(
      "Gagal mengirim email verifikasi saat ini. Silakan periksa alamat email Anda atau coba beberapa saat lagi.",
      { cause: err }
    );
  }

  return {
    status: "PENDING_VERIFICATION",
    email,
    mosqueName: input.mosqueName,
    expiresAt: expiresAt.toISOString(),
    resendCooldownSeconds: RESEND_COOLDOWN_SECONDS,
    maxResends: MAX_RESEND_COUNT,
  };
}
