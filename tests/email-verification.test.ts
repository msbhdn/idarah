import { describe, expect, test } from "bun:test";
import {
  isDisposableEmail,
  parseBlockedDomainsEnv,
  verifyLoginTurnstileRequest,
  verifyTurnstileToken,
} from "@/lib/anti-spam";
import { signBetterAuthCookieValue } from "@/lib/auth/session";
import { buildEmailChangeVerificationEmail, buildVerificationEmail } from "@/lib/email/templates";
import { canUserCreateAdditionalMosque, MAX_ACTIVE_MOSQUES_PER_USER } from "@/lib/mosque-quota";

describe("disposable email detection", () => {
  test("blocks known disposable domains and their subdomains", () => {
    expect(isDisposableEmail("spammer@mailinator.com", [])).toBe(true);
    expect(isDisposableEmail("bot@sub.mailinator.com", [])).toBe(true);
    expect(isDisposableEmail("user@YOPMAIL.COM", [])).toBe(true);
  });

  test("allows legitimate domains and supports custom blocked domains", () => {
    expect(isDisposableEmail("ketua@gmail.com", [])).toBe(false);
    expect(isDisposableEmail("admin@masjid-al-ikhlas.or.id", [])).toBe(false);

    const extra = parseBlockedDomainsEnv(" custom-spam.id , .burner.org , ");
    expect(extra).toEqual(["custom-spam.id", "burner.org"]);
    expect(isDisposableEmail("x@custom-spam.id", extra)).toBe(true);
    expect(isDisposableEmail("x@sub.burner.org", extra)).toBe(true);
  });
});

describe("buildVerificationEmail", () => {
  test("builds escaped Indonesian HTML and plain-text email for SAAS_REGISTER without em dash", () => {
    const email = buildVerificationEmail({
      recipientName: 'Ahmad <script>alert("x")</script>',
      verifyUrl: "https://idarah.id/verify-email?token=abc123",
      kind: "SAAS_REGISTER",
      mosqueName: "Masjid Al-Ikhlas & Co",
      expiresInMinutes: 60,
    });

    expect(email.subject).toContain("Masjid Al-Ikhlas & Co");
    expect(email.text).toContain("https://idarah.id/verify-email?token=abc123");
    expect(email.text).toContain("1 jam");
    expect(email.html).toContain("&lt;script&gt;");
    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("Masjid Al-Ikhlas &amp; Co");
    expect(email.subject).not.toContain("\u2014");
    expect(email.html).not.toContain("\u2014");
    expect(email.text).not.toContain("\u2014");
  });

  test("includes role label for INVITE_ACCEPT emails", () => {
    const email = buildVerificationEmail({
      recipientName: "Siti",
      verifyUrl: "https://idarah.id/verify-email?token=xyz",
      kind: "INVITE_ACCEPT",
      mosqueName: "Masjid An-Nur",
      roleLabel: "Bendahara",
      expiresInMinutes: 60,
    });

    expect(email.subject).toContain("Undangan Pengurus");
    expect(email.text).toContain("Bendahara");
    expect(email.html).toContain("<strong>Bendahara</strong>");
  });

  test("builds escaped Indonesian email for DIRECT_CREATE with role label and 1 jam expiry", () => {
    const email = buildVerificationEmail({
      recipientName: "Budi",
      verifyUrl: "https://idarah.id/verify-email?token=direct123",
      kind: "DIRECT_CREATE",
      mosqueName: "Masjid Al-Ikhlas & Co",
      roleLabel: "Sekretaris <Admin>",
      expiresInMinutes: 60,
    });

    expect(email.subject).toBe("Verifikasi Email - Akun Pengurus Masjid Al-Ikhlas & Co");
    expect(email.text).toContain("Admin Masjid Al-Ikhlas & Co");
    expect(email.text).toContain("Sekretaris <Admin>");
    expect(email.text).toContain("mengatur kata sandi akun Anda");
    expect(email.text).toContain("1 jam");
    expect(email.html).toContain("<strong>Masjid Al-Ikhlas &amp; Co</strong>");
    expect(email.html).toContain("<strong>Sekretaris &lt;Admin&gt;</strong>");
    expect(email.html).not.toContain("<Admin>");
    expect(email.subject).not.toContain("\u2014");
    expect(email.html).not.toContain("\u2014");
    expect(email.text).not.toContain("\u2014");
  });
});

describe("buildEmailChangeVerificationEmail", () => {
  test("builds escaped Indonesian HTML and plain-text email with 1 jam expiry and no em dash", () => {
    const email = buildEmailChangeVerificationEmail({
      recipientName: 'Hasan <img src=x onerror="alert(1)">',
      newEmail: "baru+test@example.com",
      verifyUrl: "https://idarah.id/verify-email-change?token=tok-abc",
      expiresInMinutes: 60,
    });

    expect(email.subject).toBe("Verifikasi Perubahan Email - Akun Idarah");
    expect(email.text).toContain("https://idarah.id/verify-email-change?token=tok-abc");
    expect(email.text).toContain("baru+test@example.com");
    expect(email.text).toContain("1 jam");
    expect(email.text).toContain("tidak akan berubah sebelum tautan ini dibuka dan dikonfirmasi");
    expect(email.text).toContain("sesi di perangkat lain akan dikeluarkan");
    expect(email.html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    expect(email.html).not.toContain("<img");
    expect(email.html).toContain("<strong>baru+test@example.com</strong>");
    expect(email.html).toContain("1 jam");
    expect(email.subject).not.toContain("\u2014");
    expect(email.html).not.toContain("\u2014");
    expect(email.text).not.toContain("\u2014");
  });
});

describe("verifyTurnstileToken", () => {
  test("bypasses verification when Turnstile keys are not configured", async () => {
    const res = await verifyTurnstileToken("", "203.0.113.10", {
      siteKey: undefined,
      secretKey: undefined,
    });
    expect(res).toEqual({ ok: true });
  });

  test("rejects missing token when configured", async () => {
    const res = await verifyTurnstileToken("   ", "203.0.113.10", {
      siteKey: "site",
      secretKey: "secret",
    });
    expect(res.ok).toBe(false);
  });

  test("handles Cloudflare siteverify success and failure responses", async () => {
    let capturedBody = "";
    const okFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      capturedBody = String(init?.body ?? "");
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }) as unknown as typeof fetch;

    const okRes = await verifyTurnstileToken("tok-123", "203.0.113.10", {
      siteKey: "site",
      secretKey: "secret",
      fetchImpl: okFetch,
    });
    expect(okRes).toEqual({ ok: true });
    expect(capturedBody).toContain("response=tok-123");
    expect(capturedBody).toContain("remoteip=203.0.113.10");

    const failFetch = (async () =>
      new Response(JSON.stringify({ success: false }), {
        status: 200,
      })) as unknown as typeof fetch;
    const failRes = await verifyTurnstileToken("tok-bad", "unknown", {
      siteKey: "site",
      secretKey: "secret",
      fetchImpl: failFetch,
    });
    expect(failRes.ok).toBe(false);
  });
});

describe("verifyLoginTurnstileRequest", () => {
  test("skips non-login POST endpoints even when Turnstile is configured", async () => {
    const req = new Request("https://idarah.id/api/auth/sign-out", { method: "POST" });
    const res = await verifyLoginTurnstileRequest(req, {
      siteKey: "site",
      secretKey: "secret",
    });
    expect(res).toBeNull();
  });

  test("bypasses login verification when Turnstile keys are not configured", async () => {
    const req = new Request("https://idarah.id/api/auth/sign-in/email", { method: "POST" });
    const res = await verifyLoginTurnstileRequest(req, {
      siteKey: undefined,
      secretKey: undefined,
    });
    expect(res).toBeNull();
  });

  test("returns 400 JSON when header is missing or rejected", async () => {
    const missingReq = new Request("https://idarah.id/api/auth/sign-in/email", { method: "POST" });
    const missingRes = await verifyLoginTurnstileRequest(missingReq, {
      siteKey: "site",
      secretKey: "secret",
    });
    expect(missingRes?.status).toBe(400);
    expect(await missingRes?.json()).toMatchObject({
      code: "CAPTCHA_VERIFICATION_FAILED",
      message: expect.any(String),
    });

    const failFetch = (async () =>
      new Response(JSON.stringify({ success: false }), {
        status: 200,
      })) as unknown as typeof fetch;
    const badReq = new Request("https://idarah.id/api/auth/sign-in/email", {
      method: "POST",
      headers: { "x-captcha-response": "bad-token" },
    });
    const badRes = await verifyLoginTurnstileRequest(badReq, {
      siteKey: "site",
      secretKey: "secret",
      fetchImpl: failFetch,
    });
    expect(badRes?.status).toBe(400);
    expect(await badRes?.json()).toMatchObject({
      code: "CAPTCHA_VERIFICATION_FAILED",
      message: expect.any(String),
    });
  });

  test("returns null and forwards client IP when token is valid", async () => {
    let capturedBody = "";
    const okFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      capturedBody = String(init?.body ?? "");
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }) as unknown as typeof fetch;

    const req = new Request("https://idarah.id/api/auth/sign-in/email", {
      method: "POST",
      headers: {
        "x-captcha-response": "valid-token",
        "x-forwarded-for": "203.0.113.10, 10.0.0.1",
      },
    });
    const res = await verifyLoginTurnstileRequest(req, {
      siteKey: "site",
      secretKey: "secret",
      fetchImpl: okFetch,
    });
    expect(res).toBeNull();
    expect(capturedBody).toContain("response=valid-token");
    expect(capturedBody).toContain("remoteip=203.0.113.10");
  });
});

describe("signBetterAuthCookieValue", () => {
  test("produces HMAC-SHA256 base64 signature verifiable by WebCrypto", async () => {
    const token = "session-token-abc";
    const secret = "test-secret-key-at-least-32-characters-long";
    const signed = await signBetterAuthCookieValue(token, secret);
    const dotIndex = signed.lastIndexOf(".");
    expect(dotIndex).toBeGreaterThan(0);

    const valuePart = signed.slice(0, dotIndex);
    const sigPart = signed.slice(dotIndex + 1);
    expect(valuePart).toBe(token);

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const bin = atob(sigPart);
    const sigBytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      sigBytes[i] = bin.charCodeAt(i);
    }
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes,
      new TextEncoder().encode(valuePart)
    );
    expect(valid).toBe(true);
  });
});

describe("mosque quota and eligibility", () => {
  test("MAX_ACTIVE_MOSQUES_PER_USER is 3", () => {
    expect(MAX_ACTIVE_MOSQUES_PER_USER).toBe(3);
  });

  test("canUserCreateAdditionalMosque allows 0 mosques or any ADMIN_KETUA membership only", () => {
    expect(canUserCreateAdditionalMosque([])).toBe(true);
    expect(canUserCreateAdditionalMosque([{ role: "ADMIN_KETUA" }])).toBe(true);
    expect(canUserCreateAdditionalMosque([{ role: "BENDAHARA" }])).toBe(false);
    expect(canUserCreateAdditionalMosque([{ role: "SEKRETARIS" }, { role: "PENGAWAS" }])).toBe(
      false
    );
    expect(canUserCreateAdditionalMosque([{ role: "BENDAHARA" }, { role: "ADMIN_KETUA" }])).toBe(
      true
    );
  });
});
