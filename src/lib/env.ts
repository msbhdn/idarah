import { z } from "zod";

const EMAIL_FROM_REGEX = /^(?:[^<>]+<\s*)?[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+\s*>?$/;

/** Skema validasi konfigurasi environment aplikasi. */
export const envSchema = z
  .object({
    DATABASE_URL: z.string().min(1, "DATABASE_URL wajib diisi"),
    DEPLOYMENT_MODE: z.enum(["saas", "self-host"]).default("saas"),
    BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET minimal 32 karakter"),
    BETTER_AUTH_URL: z
      .url("BETTER_AUTH_URL harus berupa URL valid")
      .default("http://localhost:3000"),
    STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
    STORAGE_LOCAL_PATH: z.string().optional(),
    S3_ENDPOINT: z.url("S3_ENDPOINT harus berupa URL valid").optional(),
    S3_BUCKET: z.string().min(1).optional(),
    S3_REGION: z.string().min(1).optional(),
    S3_ACCESS_KEY_ID: z.string().min(1).optional(),
    S3_SECRET_ACCESS_KEY: z.string().min(1).optional(),
    EMAIL_DRIVER: z.enum(["console", "resend"]).default("console"),
    RESEND_API_KEY: z.string().min(1).optional(),
    EMAIL_FROM: z.string().min(1).optional(),
    TURNSTILE_SITE_KEY: z.string().min(1).optional(),
    TURNSTILE_SECRET_KEY: z.string().min(1).optional(),
    BLOCKED_EMAIL_DOMAINS: z.string().optional(),
    SAWERIA_URL: z
      .url("SAWERIA_URL harus berupa URL valid")
      .refine(
        (val) => val.startsWith("https://") || val.startsWith("http://"),
        "SAWERIA_URL harus menggunakan protokol http atau https"
      )
      .optional(),
  })
  .superRefine((val, ctx) => {
    if (val.STORAGE_DRIVER === "local") {
      if (!val.STORAGE_LOCAL_PATH || val.STORAGE_LOCAL_PATH.trim() === "") {
        ctx.addIssue({
          code: "custom",
          path: ["STORAGE_LOCAL_PATH"],
          message: "STORAGE_LOCAL_PATH wajib diisi saat STORAGE_DRIVER=local",
        });
      }
    } else if (val.STORAGE_DRIVER === "s3") {
      const requiredKeys = [
        "S3_ENDPOINT",
        "S3_BUCKET",
        "S3_REGION",
        "S3_ACCESS_KEY_ID",
        "S3_SECRET_ACCESS_KEY",
      ] as const;
      for (const key of requiredKeys) {
        if (!val[key] || val[key].trim() === "") {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: `${key} wajib diisi saat STORAGE_DRIVER=s3`,
          });
        }
      }
    }

    if (val.EMAIL_DRIVER === "resend") {
      if (!val.RESEND_API_KEY || val.RESEND_API_KEY.trim() === "") {
        ctx.addIssue({
          code: "custom",
          path: ["RESEND_API_KEY"],
          message: "RESEND_API_KEY wajib diisi saat EMAIL_DRIVER=resend",
        });
      }
      if (!val.EMAIL_FROM || val.EMAIL_FROM.trim() === "") {
        ctx.addIssue({
          code: "custom",
          path: ["EMAIL_FROM"],
          message: "EMAIL_FROM wajib diisi saat EMAIL_DRIVER=resend",
        });
      } else if (!EMAIL_FROM_REGEX.test(val.EMAIL_FROM.trim())) {
        ctx.addIssue({
          code: "custom",
          path: ["EMAIL_FROM"],
          message: "EMAIL_FROM harus berupa email atau format 'Nama <email@domain>'",
        });
      }
    }

    const hasSiteKey = Boolean(val.TURNSTILE_SITE_KEY?.trim());
    const hasSecretKey = Boolean(val.TURNSTILE_SECRET_KEY?.trim());
    if (hasSiteKey !== hasSecretKey) {
      ctx.addIssue({
        code: "custom",
        path: [hasSiteKey ? "TURNSTILE_SECRET_KEY" : "TURNSTILE_SITE_KEY"],
        message: "TURNSTILE_SITE_KEY dan TURNSTILE_SECRET_KEY harus diisi keduanya.",
      });
    }
  });

/** Tipe konfigurasi environment yang telah tervalidasi. */
export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

/**
 * Memvalidasi dan mengembalikan konfigurasi environment yang di-cache.
 * @throws {Error} Jika salah satu variabel environment wajib tidak valid atau hilang.
 */
export function getEnv(): AppEnv {
  if (cachedEnv) return cachedEnv;
  const parsed = envSchema.safeParse({
    DATABASE_URL: process.env.DATABASE_URL,
    DEPLOYMENT_MODE: process.env.DEPLOYMENT_MODE || undefined,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL || undefined,
    STORAGE_DRIVER: process.env.STORAGE_DRIVER || undefined,
    STORAGE_LOCAL_PATH: process.env.STORAGE_LOCAL_PATH || undefined,
    S3_ENDPOINT: process.env.S3_ENDPOINT || undefined,
    S3_BUCKET: process.env.S3_BUCKET || undefined,
    S3_REGION: process.env.S3_REGION || undefined,
    S3_ACCESS_KEY_ID: process.env.S3_ACCESS_KEY_ID || undefined,
    S3_SECRET_ACCESS_KEY: process.env.S3_SECRET_ACCESS_KEY || undefined,
    EMAIL_DRIVER: process.env.EMAIL_DRIVER?.trim() || undefined,
    RESEND_API_KEY: process.env.RESEND_API_KEY?.trim() || undefined,
    EMAIL_FROM: process.env.EMAIL_FROM?.trim() || undefined,
    TURNSTILE_SITE_KEY: process.env.TURNSTILE_SITE_KEY?.trim() || undefined,
    TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY?.trim() || undefined,
    BLOCKED_EMAIL_DOMAINS: process.env.BLOCKED_EMAIL_DOMAINS?.trim() || undefined,
    SAWERIA_URL: process.env.SAWERIA_URL?.trim() || undefined,
  });

  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Konfigurasi environment tidak valid - ${details}`);
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}

/** Mengecek apakah aplikasi berjalan pada mode `self-host`. */
export function isSelfHost(): boolean {
  return getEnv().DEPLOYMENT_MODE === "self-host";
}

/** Mengecek apakah aplikasi berjalan pada mode `saas`. */
export function isSaas(): boolean {
  return getEnv().DEPLOYMENT_MODE === "saas";
}

/** Mengembalikan URL origin aplikasi dari `BETTER_AUTH_URL` tanpa trailing slash. */
export function getSiteUrl(): string {
  return getEnv().BETTER_AUTH_URL.trim().replace(/\/+$/, "");
}

/** Mengembalikan site key Cloudflare Turnstile hanya jika kedua key dikonfigurasi. */
export function getTurnstileSiteKey(): string | null {
  const env = getEnv();
  if (env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY) {
    return env.TURNSTILE_SITE_KEY;
  }
  return null;
}
