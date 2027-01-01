import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import type { DbOrTx } from "@/db/index";
import { accounts, sessions, users } from "@/db/schema/core";

/**
 * Menormalkan alamat email dengan memangkas spasi dan mengubah ke huruf kecil.
 * @param email Alamat email mentah.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Menghitung hash SHA-256 berbentuk hex dari token mentah.
 * @param rawToken Token rahasia sebelum di-hash.
 */
export async function hashToken(rawToken: string): Promise<string> {
  const bytes = new TextEncoder().encode(rawToken);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Membuat token undangan acak 32 byte dalam format `base64url`. */
export function generateInviteToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes).toString("base64url");
}

const TEMP_PASSWORD_CHARSET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

/**
 * Membuat password sementara acak tanpa karakter yang mudah tertukar.
 * @param length Panjang password sementara. Default `14`.
 */
export function generateTemporaryPassword(length = 14): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let result = "";
  for (let i = 0; i < length; i++) {
    const byte = bytes[i] ?? 0;
    result += TEMP_PASSWORD_CHARSET[byte % TEMP_PASSWORD_CHARSET.length];
  }
  return result;
}

/** Input pembuatan akun pengguna berbasis kredensial email dan password. */
export interface CreateCredentialUserInput {
  /** Nama lengkap pengguna. */
  name: string;
  /** Alamat email login pengguna. */
  email: string;
  /** Password mentah yang akan di-hash sebelum disimpan. */
  password: string;
  /** Menandai apakah alamat email pengguna telah terverifikasi. Default `false`. */
  emailVerified?: boolean;
  /** Menandai apakah pengguna wajib mengganti password saat login berikutnya. */
  mustChangePassword?: boolean;
  /** Waktu persetujuan Syarat & Ketentuan serta Kebijakan Privasi. */
  termsAcceptedAt?: Date | null;
}

/** Input pembuatan akun pengguna memakai hash password yang sudah dihitung sebelumnya. */
export interface CreateCredentialUserFromHashInput {
  name: string;
  email: string;
  passwordHash: string;
  emailVerified?: boolean;
  mustChangePassword?: boolean;
  termsAcceptedAt?: Date | null;
}

/**
 * Membuat record `users` dan akun `credential` memakai hash password yang sudah tersedia.
 * @param tx Koneksi database atau transaksi Drizzle aktif.
 * @param input Data pengguna baru beserta hash password.
 */
export async function createCredentialUserFromHash(
  tx: DbOrTx,
  input: CreateCredentialUserFromHashInput
) {
  const email = normalizeEmail(input.email);

  const [user] = await tx
    .insert(users)
    .values({
      name: input.name.trim(),
      email,
      emailVerified: input.emailVerified ?? false,
      mustChangePassword: input.mustChangePassword ?? false,
      termsAcceptedAt: input.termsAcceptedAt ?? null,
    })
    .returning();

  if (!user) {
    throw new Error("Gagal membuat akun pengguna.");
  }

  await tx.insert(accounts).values({
    accountId: user.id,
    providerId: "credential",
    userId: user.id,
    password: input.passwordHash,
  });

  return user;
}

/**
 * Membuat record `users` dan akun `credential` terkait di dalam transaksi.
 * @param tx Koneksi database atau transaksi Drizzle aktif.
 * @param input Data pengguna baru beserta password awal.
 * @throws {Error} Jika record pengguna gagal dibuat.
 */
export async function createCredentialUser(tx: DbOrTx, input: CreateCredentialUserInput) {
  const passwordHash = await hashPassword(input.password);
  return createCredentialUserFromHash(tx, {
    name: input.name,
    email: input.email,
    passwordHash,
    emailVerified: input.emailVerified,
    mustChangePassword: input.mustChangePassword,
    termsAcceptedAt: input.termsAcceptedAt,
  });
}

/**
 * Memperbarui password kredensial pengguna, mengatur flag wajib ganti password, dan mencabut seluruh sesi aktif.
 * @param tx Koneksi database atau transaksi Drizzle aktif.
 * @param userId ID pengguna target.
 * @param newPassword Password baru mentah yang akan di-hash.
 * @param mustChangePassword Status wajib ganti password setelah pembaruan.
 */
export async function updateCredentialPasswordAndRevokeSessions(
  tx: DbOrTx,
  userId: string,
  newPassword: string,
  mustChangePassword: boolean
): Promise<void> {
  const passwordHash = await hashPassword(newPassword);
  const now = new Date();

  const updated = await tx
    .update(accounts)
    .set({ password: passwordHash, updatedAt: now })
    .where(and(eq(accounts.userId, userId), eq(accounts.providerId, "credential")))
    .returning({ id: accounts.id });

  if (updated.length === 0) {
    await tx.insert(accounts).values({
      accountId: userId,
      providerId: "credential",
      userId,
      password: passwordHash,
    });
  }

  await tx.update(users).set({ mustChangePassword, updatedAt: now }).where(eq(users.id, userId));

  await tx.delete(sessions).where(eq(sessions.userId, userId));
}
