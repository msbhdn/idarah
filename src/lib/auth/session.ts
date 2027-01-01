import { setCookie } from "@tanstack/react-start/server";
import { getAuth } from "@/lib/auth/index";
import { extractClientIp } from "@/lib/rate-limit";

const HMAC_ALGORITHM = { name: "HMAC", hash: "SHA-256" } as const;

/**
 * Menandatangani nilai cookie memakai format HMAC-SHA256 base64 yang sama dengan `better-call`.
 * Mengembalikan string mentah `${value}.${signature}` (belum di-URL-encode) karena `setCookie`
 * dari TanStack Start melakukan encoding sendiri.
 */
export async function signBetterAuthCookieValue(value: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), HMAC_ALGORITHM, false, [
    "sign",
  ]);
  const signature = await crypto.subtle.sign(HMAC_ALGORITHM.name, key, encoder.encode(value));
  const base64Signature = btoa(String.fromCharCode(...new Uint8Array(signature)));
  return `${value}.${base64Signature}`;
}

/**
 * Membuat sesi Better Auth di database untuk `userId` tanpa membutuhkan password mentah,
 * lalu memasang cookie sesi bertanda tangan pada response SSR/Server Function saat ini.
 */
export async function createAuthenticatedSessionCookie(
  userId: string,
  headers: Headers
): Promise<void> {
  const ctx = await getAuth().$context;
  const ipAddress = extractClientIp(headers);
  const session = await ctx.internalAdapter.createSession(userId, false, {
    ipAddress: ipAddress === "unknown" ? null : ipAddress,
    userAgent: headers.get("user-agent") ?? null,
  });
  const signedValue = await signBetterAuthCookieValue(session.token, ctx.secret);
  const cookieDef = ctx.authCookies.sessionToken;
  const attrs = cookieDef.attributes;
  const sameSite = attrs.sameSite
    ? (attrs.sameSite.toLowerCase() as "lax" | "strict" | "none")
    : undefined;
  setCookie(cookieDef.name, signedValue, {
    domain: attrs.domain,
    expires: attrs.expires,
    httpOnly: attrs.httpOnly,
    path: attrs.path,
    secure: attrs.secure,
    partitioned: attrs.partitioned,
    sameSite,
    maxAge: ctx.sessionConfig.expiresIn,
  });
}
