import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import type { DbOrTx } from "@/db/index";
import { accounts, sessions, users } from "@/db/schema/core";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function hashToken(rawToken: string): Promise<string> {
  const bytes = new TextEncoder().encode(rawToken);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function generateInviteToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes).toString("base64url");
}

const TEMP_PASSWORD_CHARSET =
  "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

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

export interface CreateCredentialUserInput {
  name: string;
  email: string;
  password: string;
  mustChangePassword?: boolean;
}

export async function createCredentialUser(
  tx: DbOrTx,
  input: CreateCredentialUserInput
) {
  const email = normalizeEmail(input.email);
  const passwordHash = await hashPassword(input.password);

  const [user] = await tx
    .insert(users)
    .values({
      name: input.name.trim(),
      email,
      emailVerified: false,
      mustChangePassword: input.mustChangePassword ?? false,
    })
    .returning();

  if (!user) {
    throw new Error("Gagal membuat akun pengguna.");
  }

  await tx.insert(accounts).values({
    accountId: user.id,
    providerId: "credential",
    userId: user.id,
    password: passwordHash,
  });

  return user;
}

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

  await tx
    .update(users)
    .set({ mustChangePassword, updatedAt: now })
    .where(eq(users.id, userId));

  await tx.delete(sessions).where(eq(sessions.userId, userId));
}
