import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { getDb } from "@/db/index";
import { accounts, sessions, users, verifications } from "@/db/schema/core";
import { getEnv } from "@/lib/env";

/**
 * Membuat instance Better Auth yang terhubung ke PostgreSQL via Drizzle.
 * Pendaftaran publik dinonaktifkan karena seluruh akun dibuat lewat setup wizard,
 * registrasi SaaS, undangan, atau admin. `tanstackStartCookies()` wajib menjadi plugin
 * terakhir agar cookie SSR TanStack Start tersinkronisasi.
 */
function createAuth() {
  const env = getEnv();
  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: {
        user: users,
        session: sessions,
        account: accounts,
        verification: verifications,
      },
    }),
    advanced: {
      database: {
        generateId: "uuid",
      },
    },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
    },
    user: {
      additionalFields: {
        mustChangePassword: {
          type: "boolean",
          required: false,
          defaultValue: false,
          input: false,
        },
      },
    },
    plugins: [tanstackStartCookies()],
  });
}

/** Tipe instance Better Auth aplikasi Idarah. */
export type AuthInstance = ReturnType<typeof createAuth>;

let cachedAuth: AuthInstance | null = null;

/** Mengembalikan singleton instance Better Auth aplikasi. */
export function getAuth(): AuthInstance {
  if (!cachedAuth) {
    cachedAuth = createAuth();
  }
  return cachedAuth;
}
