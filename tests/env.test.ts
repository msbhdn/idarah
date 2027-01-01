import { describe, expect, test } from "bun:test";
import { envSchema } from "@/lib/env";

const baseEnv = {
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/idarah",
  BETTER_AUTH_SECRET: "a-very-secure-secret-key-with-32-chars-min",
  BETTER_AUTH_URL: "http://localhost:3000",
};

describe("envSchema", () => {
  test("defaults DEPLOYMENT_MODE to saas and STORAGE_DRIVER to local", () => {
    const parsed = envSchema.parse({
      ...baseEnv,
      STORAGE_LOCAL_PATH: "./storage",
    });
    expect(parsed.DEPLOYMENT_MODE).toBe("saas");
    expect(parsed.STORAGE_DRIVER).toBe("local");
  });

  test("accepts self-host mode with local storage", () => {
    const parsed = envSchema.parse({
      ...baseEnv,
      DEPLOYMENT_MODE: "self-host",
      STORAGE_DRIVER: "local",
      STORAGE_LOCAL_PATH: "./data/files",
    });
    expect(parsed.DEPLOYMENT_MODE).toBe("self-host");
  });

  test("rejects local storage when STORAGE_LOCAL_PATH is missing", () => {
    const result = envSchema.safeParse({
      ...baseEnv,
      STORAGE_DRIVER: "local",
    });
    expect(result.success).toBe(false);
  });

  test("rejects s3 storage when required credentials are missing", () => {
    const result = envSchema.safeParse({
      ...baseEnv,
      STORAGE_DRIVER: "s3",
      S3_BUCKET: "idarah",
    });
    expect(result.success).toBe(false);
  });

  test("accepts s3 storage when all required fields are set", () => {
    const parsed = envSchema.parse({
      ...baseEnv,
      STORAGE_DRIVER: "s3",
      S3_ENDPOINT: "https://example.r2.cloudflarestorage.com",
      S3_BUCKET: "idarah",
      S3_REGION: "auto",
      S3_ACCESS_KEY_ID: "test-key",
      S3_SECRET_ACCESS_KEY: "test-secret",
    });
    expect(parsed.STORAGE_DRIVER).toBe("s3");
  });

  test("rejects short BETTER_AUTH_SECRET", () => {
    const result = envSchema.safeParse({
      ...baseEnv,
      BETTER_AUTH_SECRET: "short",
      STORAGE_LOCAL_PATH: "./storage",
    });
    expect(result.success).toBe(false);
  });

  test("validates optional SAWERIA_URL", () => {
    const omitted = envSchema.parse({
      ...baseEnv,
      STORAGE_LOCAL_PATH: "./storage",
    });
    expect(omitted.SAWERIA_URL).toBeUndefined();

    const valid = envSchema.parse({
      ...baseEnv,
      STORAGE_LOCAL_PATH: "./storage",
      SAWERIA_URL: "https://saweria.co/idarah",
    });
    expect(valid.SAWERIA_URL).toBe("https://saweria.co/idarah");

    expect(
      envSchema.safeParse({
        ...baseEnv,
        STORAGE_LOCAL_PATH: "./storage",
        SAWERIA_URL: "not-a-url",
      }).success
    ).toBe(false);

    expect(
      envSchema.safeParse({
        ...baseEnv,
        STORAGE_LOCAL_PATH: "./storage",
        SAWERIA_URL: "javascript:alert(1)",
      }).success
    ).toBe(false);
  });

  test("defaults EMAIL_DRIVER to console and validates resend requirements", () => {
    const defaults = envSchema.parse({
      ...baseEnv,
      STORAGE_LOCAL_PATH: "./storage",
    });
    expect(defaults.EMAIL_DRIVER).toBe("console");

    expect(
      envSchema.safeParse({
        ...baseEnv,
        STORAGE_LOCAL_PATH: "./storage",
        EMAIL_DRIVER: "resend",
      }).success
    ).toBe(false);

    expect(
      envSchema.safeParse({
        ...baseEnv,
        STORAGE_LOCAL_PATH: "./storage",
        EMAIL_DRIVER: "resend",
        RESEND_API_KEY: "re_test_key",
        EMAIL_FROM: "bukan-email",
      }).success
    ).toBe(false);

    const validPlain = envSchema.parse({
      ...baseEnv,
      STORAGE_LOCAL_PATH: "./storage",
      EMAIL_DRIVER: "resend",
      RESEND_API_KEY: "re_test_key",
      EMAIL_FROM: "noreply@idarah.id",
    });
    expect(validPlain.EMAIL_DRIVER).toBe("resend");

    const validNamed = envSchema.parse({
      ...baseEnv,
      STORAGE_LOCAL_PATH: "./storage",
      EMAIL_DRIVER: "resend",
      RESEND_API_KEY: "re_test_key",
      EMAIL_FROM: "Idarah <noreply@idarah.id>",
    });
    expect(validNamed.EMAIL_FROM).toBe("Idarah <noreply@idarah.id>");
  });

  test("requires both Turnstile keys when either is provided", () => {
    expect(
      envSchema.safeParse({
        ...baseEnv,
        STORAGE_LOCAL_PATH: "./storage",
        TURNSTILE_SITE_KEY: "site-only",
      }).success
    ).toBe(false);

    expect(
      envSchema.safeParse({
        ...baseEnv,
        STORAGE_LOCAL_PATH: "./storage",
        TURNSTILE_SECRET_KEY: "secret-only",
      }).success
    ).toBe(false);

    const valid = envSchema.parse({
      ...baseEnv,
      STORAGE_LOCAL_PATH: "./storage",
      TURNSTILE_SITE_KEY: "site-key",
      TURNSTILE_SECRET_KEY: "secret-key",
      BLOCKED_EMAIL_DOMAINS: "spam.example,throwaway.test",
    });
    expect(valid.TURNSTILE_SITE_KEY).toBe("site-key");
    expect(valid.BLOCKED_EMAIL_DOMAINS).toBe("spam.example,throwaway.test");
  });
});
