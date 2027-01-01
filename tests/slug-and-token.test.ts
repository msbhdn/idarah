import { describe, expect, test } from "bun:test";
import { generateInviteToken, generateTemporaryPassword, hashToken } from "@/lib/auth/credentials";
import { RESERVED_SLUGS, validateMosqueSlug } from "@/lib/tenant";

describe("slug validation and token hashing", () => {
  test("accepts valid lowercase slugs", () => {
    expect(validateMosqueSlug("masjid-al-ikhlas")).toEqual({
      ok: true,
      slug: "masjid-al-ikhlas",
    });
    expect(validateMosqueSlug("  An-Nur-123  ")).toEqual({
      ok: true,
      slug: "an-nur-123",
    });
  });

  test("rejects reserved slugs", () => {
    for (const reserved of RESERVED_SLUGS) {
      const res = validateMosqueSlug(reserved);
      expect(res.ok).toBe(false);
    }
    expect(validateMosqueSlug("terms").ok).toBe(false);
    expect(validateMosqueSlug("privacy").ok).toBe(false);
    expect(validateMosqueSlug("about").ok).toBe(false);
    expect(validateMosqueSlug("donate").ok).toBe(false);
    expect(validateMosqueSlug("register").ok).toBe(false);
    expect(validateMosqueSlug("verify-email").ok).toBe(false);
    expect(validateMosqueSlug("profil").ok).toBe(false);
  });

  test("rejects too short or malformed slugs", () => {
    expect(validateMosqueSlug("ab").ok).toBe(false);
    expect(validateMosqueSlug("-mulai-dash").ok).toBe(false);
    expect(validateMosqueSlug("spasi tidak boleh").ok).toBe(false);
    expect(validateMosqueSlug("double--dash").ok).toBe(false);
  });

  test("hashToken produces deterministic 64-char SHA-256 hex digest", async () => {
    const token = generateInviteToken();
    const h1 = await hashToken(token);
    const h2 = await hashToken(token);
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
    expect(h1).not.toBe(token);
  });

  test("generateTemporaryPassword creates random string of requested length", () => {
    const p1 = generateTemporaryPassword(14);
    const p2 = generateTemporaryPassword(14);
    expect(p1.length).toBe(14);
    expect(p2.length).toBe(14);
    expect(p1).not.toBe(p2);
  });
});
