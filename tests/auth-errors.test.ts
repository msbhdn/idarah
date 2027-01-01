import { describe, expect, it } from "bun:test";
import { translateBetterAuthError } from "../src/lib/auth/errors";

describe("translateBetterAuthError", () => {
  const codeCases: Array<[string, string]> = [
    ["INVALID_EMAIL_OR_PASSWORD", "Email atau kata sandi salah."],
    ["INVALID_PASSWORD", "Kata sandi saat ini tidak sesuai."],
    ["PASSWORD_TOO_SHORT", "Kata sandi minimal 8 karakter."],
    ["PASSWORD_TOO_LONG", "Kata sandi maksimal 128 karakter."],
    ["INVALID_EMAIL", "Format alamat email tidak valid."],
    ["USER_ALREADY_EXISTS", "Alamat email sudah terdaftar."],
    ["USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", "Alamat email sudah terdaftar."],
    ["EMAIL_NOT_VERIFIED", "Alamat email belum terverifikasi."],
    ["CREDENTIAL_ACCOUNT_NOT_FOUND", "Akun kredensial tidak ditemukan."],
    ["ACCOUNT_NOT_FOUND", "Akun kredensial tidak ditemukan."],
    ["SESSION_EXPIRED", "Sesi login telah berakhir. Silakan masuk kembali."],
    ["FAILED_TO_GET_SESSION", "Sesi login telah berakhir. Silakan masuk kembali."],
    ["INVALID_TOKEN", "Tautan atau token tidak valid atau sudah kedaluwarsa."],
    ["TOKEN_EXPIRED", "Tautan atau token tidak valid atau sudah kedaluwarsa."],
    ["TOO_MANY_REQUESTS", "Terlalu banyak percobaan. Silakan coba beberapa saat lagi."],
  ];

  for (const [code, expected] of codeCases) {
    it(`maps ${code}`, () => {
      const result = translateBetterAuthError({ code, message: "English fallback" });
      expect(result).toBe(expected);
      expect(result).not.toContain("\u2014");
    });
  }

  it("maps CAPTCHA_VERIFICATION_FAILED with message or fallback", () => {
    expect(
      translateBetterAuthError({
        code: "CAPTCHA_VERIFICATION_FAILED",
        message: "Token captcha tidak valid.",
      })
    ).toBe("Token captcha tidak valid.");
    expect(translateBetterAuthError({ code: "CAPTCHA_VERIFICATION_FAILED" })).toBe(
      "Verifikasi keamanan gagal. Silakan coba lagi."
    );
  });

  it("reads nested body.code and cause.code", () => {
    expect(
      translateBetterAuthError({
        body: { code: "INVALID_PASSWORD", message: "Invalid password" },
      })
    ).toBe("Kata sandi saat ini tidak sesuai.");
    expect(
      translateBetterAuthError({
        cause: { code: "TOO_MANY_REQUESTS" },
      })
    ).toBe("Terlalu banyak percobaan. Silakan coba beberapa saat lagi.");
  });

  it("normalizes known English messages when code is missing", () => {
    const messageCases: Array<[string, string]> = [
      ["Invalid email or password.", "Email atau kata sandi salah."],
      ["Invalid password provided", "Kata sandi saat ini tidak sesuai."],
      ["Password too short", "Kata sandi minimal 8 karakter."],
      ["Password too long", "Kata sandi maksimal 128 karakter."],
      ["User already exists. Use another email.", "Alamat email sudah terdaftar."],
      [
        "Too many requests. Please try again later.",
        "Terlalu banyak percobaan. Silakan coba beberapa saat lagi.",
      ],
      ["Your session expired", "Sesi login telah berakhir. Silakan masuk kembali."],
    ];

    for (const [raw, expected] of messageCases) {
      const result = translateBetterAuthError(new Error(raw));
      expect(result).toBe(expected);
      expect(result).not.toContain("\u2014");
    }
    expect(translateBetterAuthError("Invalid email or password")).toBe(
      "Email atau kata sandi salah."
    );
  });

  it("normalizes known English messages when code is unrecognized", () => {
    expect(translateBetterAuthError({ code: "BAD_REQUEST", message: "Invalid password" })).toBe(
      "Kata sandi saat ini tidak sesuai."
    );
  });

  it("preserves custom Indonesian error messages verbatim", () => {
    const custom = 'Slug "masjid-al-ikhlas" sudah digunakan masjid lain.';
    expect(translateBetterAuthError(new Error(custom))).toBe(custom);
    expect(translateBetterAuthError({ body: { message: custom } })).toBe(custom);
  });

  it("returns fallback on empty or unknown inputs", () => {
    expect(translateBetterAuthError(null)).toBe("Terjadi kesalahan.");
    expect(translateBetterAuthError(undefined, "Gagal masuk.")).toBe("Gagal masuk.");
    expect(translateBetterAuthError({}, "Gagal memproses.")).toBe("Gagal memproses.");
    expect(translateBetterAuthError("   ", "Kosong.")).toBe("Kosong.");
  });
});
