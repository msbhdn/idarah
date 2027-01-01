import disposableDomains from "disposable-email-domains/index.json";
import { getEnv } from "@/lib/env";
import { extractClientIp } from "@/lib/rate-limit";

const baseDisposableDomainSet = new Set(
  disposableDomains.map((domain) => domain.trim().toLowerCase())
);

/** Mengurai variabel env `BLOCKED_EMAIL_DOMAINS` (dipisahkan koma) menjadi array domain bersih. */
export function parseBlockedDomainsEnv(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((entry) => entry.trim().toLowerCase().replace(/^\.+/, ""))
    .filter((entry) => entry.length > 0);
}

/**
 * Mengecek apakah alamat email memakai domain sekali pakai (disposable) atau domain terblokir.
 * Mendukung pencocokan subdomain (mis. `sub.mailinator.com` cocok dengan `mailinator.com`).
 */
export function isDisposableEmail(email: string, extraBlockedDomains?: string[]): boolean {
  const atIndex = email.lastIndexOf("@");
  if (atIndex === -1) return false;
  const domain = email
    .slice(atIndex + 1)
    .trim()
    .toLowerCase();
  if (!domain) return false;

  const extraList =
    extraBlockedDomains !== undefined
      ? extraBlockedDomains
      : parseBlockedDomainsEnv(getEnv().BLOCKED_EMAIL_DOMAINS);
  const extraSet =
    extraList.length > 0
      ? new Set(extraList.map((d) => d.trim().toLowerCase().replace(/^\.+/, "")))
      : null;

  const labels = domain.split(".");
  for (let i = 0; i <= labels.length - 2; i++) {
    const candidate = labels.slice(i).join(".");
    if (baseDisposableDomainSet.has(candidate) || extraSet?.has(candidate)) {
      return true;
    }
  }
  return false;
}

export interface VerifyTurnstileConfig {
  siteKey?: string;
  secretKey?: string;
  fetchImpl?: typeof fetch;
}

/**
 * Memverifikasi token Cloudflare Turnstile di server.
 * Jika key Turnstile tidak dikonfigurasi, verifikasi dilewati (mengembalikan `{ ok: true }`).
 */
export async function verifyTurnstileToken(
  token: string | undefined,
  clientIp: string,
  config?: VerifyTurnstileConfig
): Promise<{ ok: boolean; message?: string }> {
  const siteKey = config ? config.siteKey : getEnv().TURNSTILE_SITE_KEY;
  const secretKey = config ? config.secretKey : getEnv().TURNSTILE_SECRET_KEY;

  if (!siteKey || !secretKey) {
    return { ok: true };
  }

  const trimmed = token?.trim() ?? "";
  if (!trimmed) {
    return {
      ok: false,
      message: "Harap selesaikan verifikasi keamanan terlebih dahulu.",
    };
  }

  const body = new URLSearchParams({
    secret: secretKey,
    response: trimmed,
  });
  if (clientIp && clientIp !== "unknown") {
    body.set("remoteip", clientIp);
  }

  const fetchImpl = config?.fetchImpl ?? fetch;
  try {
    const response = await fetchImpl("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(8_000),
    });

    if (!response.ok) {
      return {
        ok: false,
        message: "Gagal memverifikasi keamanan. Silakan coba lagi.",
      };
    }

    const result = (await response.json()) as { success?: boolean };
    if (!result.success) {
      return {
        ok: false,
        message: "Verifikasi keamanan gagal atau kedaluwarsa. Silakan ulangi.",
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      message: "Layanan verifikasi keamanan sedang tidak dapat dihubungi. Silakan coba lagi.",
    };
  }
}

/**
 * Memverifikasi token Cloudflare Turnstile untuk endpoint HTTP `POST /api/auth/sign-in/email`.
 * Mengembalikan `Response` 400 bila gagal, atau `null` bila diizinkan/bukan endpoint login.
 */
export async function verifyLoginTurnstileRequest(
  request: Request,
  config?: VerifyTurnstileConfig
): Promise<Response | null> {
  const pathname = new URL(request.url).pathname.replace(/\/+$/, "");
  if (pathname !== "/api/auth/sign-in/email") {
    return null;
  }

  const token = request.headers.get("x-captcha-response") ?? undefined;
  const clientIp = extractClientIp(request.headers);
  const turnstile = await verifyTurnstileToken(token, clientIp, config);

  if (!turnstile.ok) {
    return Response.json(
      {
        code: "CAPTCHA_VERIFICATION_FAILED",
        message: turnstile.message ?? "Verifikasi keamanan gagal.",
      },
      { status: 400 }
    );
  }

  return null;
}
