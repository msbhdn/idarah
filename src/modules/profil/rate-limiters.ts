import { createRateLimiter } from "@/lib/rate-limit";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

/** Pembatas permintaan ganti email per pengguna. */
export const emailChangeUserLimiter = createRateLimiter({
  prefix: "email-change:user",
  windowMs: FIFTEEN_MINUTES_MS,
  maxRequests: 5,
});

/** Pembatas permintaan ganti email per alamat IP. */
export const emailChangeIpLimiter = createRateLimiter({
  prefix: "email-change:ip",
  windowMs: FIFTEEN_MINUTES_MS,
  maxRequests: 10,
});

/** Pembatas kirim ulang verifikasi ganti email per pengguna. */
export const emailChangeResendUserLimiter = createRateLimiter({
  prefix: "email-change-resend:user",
  windowMs: FIFTEEN_MINUTES_MS,
  maxRequests: 8,
});

/** Pembatas kirim ulang verifikasi ganti email per alamat IP. */
export const emailChangeResendIpLimiter = createRateLimiter({
  prefix: "email-change-resend:ip",
  windowMs: FIFTEEN_MINUTES_MS,
  maxRequests: 10,
});

/** Pembatas permintaan ganti kata sandi per pengguna. */
export const changePasswordUserLimiter = createRateLimiter({
  prefix: "change-password:user",
  windowMs: FIFTEEN_MINUTES_MS,
  maxRequests: 5,
});

/** Pembatas permintaan ganti kata sandi per alamat IP. */
export const changePasswordIpLimiter = createRateLimiter({
  prefix: "change-password:ip",
  windowMs: FIFTEEN_MINUTES_MS,
  maxRequests: 10,
});

/** Pembatas unggahan foto profil per pengguna. */
export const avatarUploadUserLimiter = createRateLimiter({
  prefix: "avatar-upload:user",
  windowMs: FIFTEEN_MINUTES_MS,
  maxRequests: 15,
});

/** Pembatas unggahan foto profil per alamat IP. */
export const avatarUploadIpLimiter = createRateLimiter({
  prefix: "avatar-upload:ip",
  windowMs: FIFTEEN_MINUTES_MS,
  maxRequests: 30,
});
