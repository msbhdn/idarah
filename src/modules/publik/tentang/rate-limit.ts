/** Mengambil alamat IP klien terbaik dari header HTTP untuk pembatasan laju permintaan. */
export function extractClientIp(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  return "unknown";
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  maxTrackedKeys?: number;
}

/**
 * Membuat pembatas laju permintaan sederhana berbasis jendela waktu di memori.
 * shortcut: in-memory rate limit resets on restart and is per-instance, move to Redis or DB table when scaling horizontally
 */
export function createCommentRateLimiter({
  windowMs,
  maxRequests,
  maxTrackedKeys = 2000,
}: RateLimiterOptions) {
  const hits = new Map<string, number[]>();

  return {
    check(key: string, now = Date.now()): { allowed: boolean } {
      const cutoff = now - windowMs;
      const existing = (hits.get(key) ?? []).filter((ts) => ts > cutoff);

      if (existing.length >= maxRequests) {
        hits.set(key, existing);
        return { allowed: false };
      }

      existing.push(now);
      if (hits.has(key)) {
        hits.delete(key);
      } else if (hits.size >= maxTrackedKeys) {
        const oldestKey = hits.keys().next().value;
        if (oldestKey !== undefined) {
          hits.delete(oldestKey);
        }
      }
      hits.set(key, existing);
      return { allowed: true };
    },
  };
}
