const ERROR_CODE_MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Email atau kata sandi salah.",
  INVALID_PASSWORD: "Kata sandi saat ini tidak sesuai.",
  PASSWORD_TOO_SHORT: "Kata sandi minimal 8 karakter.",
  PASSWORD_TOO_LONG: "Kata sandi maksimal 128 karakter.",
  INVALID_EMAIL: "Format alamat email tidak valid.",
  USER_ALREADY_EXISTS: "Alamat email sudah terdaftar.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Alamat email sudah terdaftar.",
  EMAIL_NOT_VERIFIED: "Alamat email belum terverifikasi.",
  CREDENTIAL_ACCOUNT_NOT_FOUND: "Akun kredensial tidak ditemukan.",
  ACCOUNT_NOT_FOUND: "Akun kredensial tidak ditemukan.",
  SESSION_EXPIRED: "Sesi login telah berakhir. Silakan masuk kembali.",
  FAILED_TO_GET_SESSION: "Sesi login telah berakhir. Silakan masuk kembali.",
  INVALID_TOKEN: "Tautan atau token tidak valid atau sudah kedaluwarsa.",
  TOKEN_EXPIRED: "Tautan atau token tidak valid atau sudah kedaluwarsa.",
  TOO_MANY_REQUESTS: "Terlalu banyak percobaan. Silakan coba beberapa saat lagi.",
};

const MESSAGE_PATTERNS: Array<{ match: string; message: string }> = [
  { match: "invalid email or password", message: "Email atau kata sandi salah." },
  { match: "invalid password", message: "Kata sandi saat ini tidak sesuai." },
  { match: "password too short", message: "Kata sandi minimal 8 karakter." },
  { match: "password too long", message: "Kata sandi maksimal 128 karakter." },
  { match: "user already exists", message: "Alamat email sudah terdaftar." },
  {
    match: "too many requests",
    message: "Terlalu banyak percobaan. Silakan coba beberapa saat lagi.",
  },
  {
    match: "session expired",
    message: "Sesi login telah berakhir. Silakan masuk kembali.",
  },
];

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function asNonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/** Translates Better Auth error codes and known English messages into natural Indonesian copy. */
export function translateBetterAuthError(error: unknown, fallback = "Terjadi kesalahan."): string {
  const record = asRecord(error);
  const body = asRecord(record?.body);
  const cause = asRecord(record?.cause);

  const code =
    asNonEmptyString(record?.code) ?? asNonEmptyString(body?.code) ?? asNonEmptyString(cause?.code);

  const message =
    typeof error === "string"
      ? asNonEmptyString(error)
      : (asNonEmptyString(record?.message) ?? asNonEmptyString(body?.message));

  if (code) {
    const mapped = ERROR_CODE_MESSAGES[code];
    if (mapped) return mapped;
    if (code === "CAPTCHA_VERIFICATION_FAILED") {
      return message ?? "Verifikasi keamanan gagal. Silakan coba lagi.";
    }
  } else if (message) {
    const lower = message.toLowerCase();
    for (const pattern of MESSAGE_PATTERNS) {
      if (lower.includes(pattern.match)) {
        return pattern.message;
      }
    }
  }

  return message ?? fallback;
}
