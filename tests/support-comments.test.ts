import { describe, expect, test } from "bun:test";
import { createMemoryRateLimitStore, createRateLimiter, extractClientIp } from "@/lib/rate-limit";
import { supportCommentFormSchema } from "@/modules/publik/tentang/schemas";

describe("supportCommentFormSchema", () => {
  test("accepts valid submission with empty or valid email", () => {
    expect(
      supportCommentFormSchema.safeParse({
        authorName: "Hamba Allah",
        authorEmail: "",
        body: "Semoga menjadi amal jariyah untuk tim pengembang.",
        website: "",
      }).success
    ).toBe(true);

    expect(
      supportCommentFormSchema.safeParse({
        authorName: "Ahmad",
        authorEmail: "ahmad@example.com",
        body: "Sangat membantu pengurus DKM kami.",
        website: "",
        turnstileToken: "cf-token-123",
      }).success
    ).toBe(true);
  });

  test("rejects overly long turnstileToken", () => {
    expect(
      supportCommentFormSchema.safeParse({
        authorName: "Ahmad",
        authorEmail: "",
        body: "Semoga berkah selalu.",
        website: "",
        turnstileToken: "t".repeat(4097),
      }).success
    ).toBe(false);
  });

  test("rejects invalid email, too-short name/body, and overly long body", () => {
    expect(
      supportCommentFormSchema.safeParse({
        authorName: "Ahmad",
        authorEmail: "bukan-email",
        body: "Semoga berkah selalu.",
        website: "",
      }).success
    ).toBe(false);

    expect(
      supportCommentFormSchema.safeParse({
        authorName: "A",
        authorEmail: "",
        body: "Semoga berkah selalu.",
        website: "",
      }).success
    ).toBe(false);

    expect(
      supportCommentFormSchema.safeParse({
        authorName: "Ahmad",
        authorEmail: "",
        body: "Ok",
        website: "",
      }).success
    ).toBe(false);

    expect(
      supportCommentFormSchema.safeParse({
        authorName: "Ahmad",
        authorEmail: "",
        body: "a".repeat(1001),
        website: "",
      }).success
    ).toBe(false);
  });
});

describe("comment rate limiter and IP extraction", () => {
  test("extracts client IP from forwarded headers with fallback", () => {
    expect(extractClientIp(new Headers({ "x-forwarded-for": "203.0.113.10, 10.0.0.1" }))).toBe(
      "203.0.113.10"
    );
    expect(extractClientIp(new Headers({ "x-real-ip": "198.51.100.5" }))).toBe("198.51.100.5");
    expect(extractClientIp(new Headers({ "cf-connecting-ip": "192.0.2.8" }))).toBe("192.0.2.8");
    expect(extractClientIp(new Headers())).toBe("unknown");
  });

  test("enforces maxRequests per window, isolates prefix/keys, caps blocked count, and resets after windowMs", async () => {
    const store = createMemoryRateLimitStore();
    const limiterA = createRateLimiter({
      prefix: "support-comment:ip",
      windowMs: 1000,
      maxRequests: 2,
      store,
    });
    const limiterB = createRateLimiter({
      prefix: "register-submit:ip",
      windowMs: 1000,
      maxRequests: 2,
      store,
    });

    const first = await limiterA.check("1.2.3.4", 100);
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(1);

    const second = await limiterA.check("1.2.3.4", 200);
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(0);

    const blocked1 = await limiterA.check("1.2.3.4", 300);
    const blocked2 = await limiterA.check("1.2.3.4", 400);
    expect(blocked1.allowed).toBe(false);
    expect(blocked1.remaining).toBe(0);
    expect(blocked2.allowed).toBe(false);
    expect(blocked2.remaining).toBe(0);

    expect((await limiterA.check("5.6.7.8", 300)).allowed).toBe(true);
    expect((await limiterB.check("1.2.3.4", 300)).allowed).toBe(true);

    const reset = await limiterA.check("1.2.3.4", 1100);
    expect(reset.allowed).toBe(true);
    expect(reset.remaining).toBe(1);
  });
});
