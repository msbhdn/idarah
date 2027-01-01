import { describe, expect, test } from "bun:test";
import { createCommentRateLimiter, extractClientIp } from "@/modules/publik/tentang/rate-limit";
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
      }).success
    ).toBe(true);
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

  test("enforces maxRequests per window and resets after windowMs", () => {
    const limiter = createCommentRateLimiter({ windowMs: 1000, maxRequests: 2 });
    expect(limiter.check("1.2.3.4", 100).allowed).toBe(true);
    expect(limiter.check("1.2.3.4", 200).allowed).toBe(true);
    expect(limiter.check("1.2.3.4", 300).allowed).toBe(false);
    expect(limiter.check("5.6.7.8", 300).allowed).toBe(true);
    expect(limiter.check("1.2.3.4", 1200).allowed).toBe(true);
  });
});
