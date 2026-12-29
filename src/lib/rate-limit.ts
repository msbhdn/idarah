import { lte, sql } from "drizzle-orm";
import { getDb, type DbOrTx } from "@/db/index";
import { rateLimits } from "@/db/schema/core";

const MAX_IDENTIFIER_LENGTH = 180;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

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

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
}

/** Kontrak penyimpanan rate limit agar mudah diganti dari PostgreSQL ke Redis nanti. */
export interface RateLimitStore {
  hit(key: string, windowMs: number, maxRequests: number, now: Date): Promise<RateLimitResult>;
}

export interface RateLimiterOptions {
  prefix: string;
  windowMs: number;
  maxRequests: number;
  store?: RateLimitStore;
}

/** Menghapus baris rate limit yang jendela waktunya sudah kedaluwarsa. */
export async function purgeExpiredRateLimits(dbOrTx: DbOrTx, now = new Date()): Promise<void> {
  await dbOrTx.delete(rateLimits).where(lte(rateLimits.resetAt, now));
}

let lastCleanupAt = 0;

/**
 * Store rate limit berbasis PostgreSQL fixed-window atomik memakai upsert `ON CONFLICT`.
 * shortcut: PostgreSQL fixed-window rate limit, swap RateLimitStore to Redis when request volume requires sub-ms shared state
 */
export function createPostgresRateLimitStore(dbOrTx?: DbOrTx): RateLimitStore {
  return {
    async hit(key, windowMs, maxRequests, now) {
      const db = dbOrTx ?? getDb();
      const nowIso = now.toISOString();
      const nextResetAt = new Date(now.getTime() + windowMs);
      const nextResetIso = nextResetAt.toISOString();

      const [row] = await db
        .insert(rateLimits)
        .values({
          key,
          count: 1,
          resetAt: nextResetAt,
        })
        .onConflictDoUpdate({
          target: rateLimits.key,
          set: {
            count: sql`CASE WHEN ${rateLimits.resetAt} <= ${nowIso}::timestamptz THEN 1 WHEN ${rateLimits.count} <= ${maxRequests} THEN ${rateLimits.count} + 1 ELSE ${rateLimits.count} END`,
            resetAt: sql`CASE WHEN ${rateLimits.resetAt} <= ${nowIso}::timestamptz THEN ${nextResetIso}::timestamptz ELSE ${rateLimits.resetAt} END`,
          },
        })
        .returning({
          count: rateLimits.count,
          resetAt: rateLimits.resetAt,
        });

      const currentMs = now.getTime();
      if (!dbOrTx && currentMs - lastCleanupAt >= CLEANUP_INTERVAL_MS) {
        lastCleanupAt = currentMs;
        void purgeExpiredRateLimits(db, now).catch(() => {});
      }

      const count = row?.count ?? 1;
      const resetAt = row?.resetAt ?? nextResetAt;
      return {
        allowed: count <= maxRequests,
        remaining: Math.max(0, maxRequests - count),
        resetAt,
      };
    },
  };
}

/** Store rate limit in-memory dengan semantik fixed-window identik untuk pengujian unit. */
export function createMemoryRateLimitStore(maxTrackedKeys = 2000): RateLimitStore {
  const buckets = new Map<string, { count: number; resetAtMs: number }>();

  return {
    async hit(key, windowMs, maxRequests, now) {
      const nowMs = now.getTime();
      const existing = buckets.get(key);

      let count: number;
      let resetAtMs: number;

      if (!existing || existing.resetAtMs <= nowMs) {
        count = 1;
        resetAtMs = nowMs + windowMs;
      } else {
        count = existing.count <= maxRequests ? existing.count + 1 : existing.count;
        resetAtMs = existing.resetAtMs;
      }

      if (buckets.has(key)) {
        buckets.delete(key);
      } else if (buckets.size >= maxTrackedKeys) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey !== undefined) {
          buckets.delete(oldestKey);
        }
      }
      buckets.set(key, { count, resetAtMs });

      return {
        allowed: count <= maxRequests,
        remaining: Math.max(0, maxRequests - count),
        resetAt: new Date(resetAtMs),
      };
    },
  };
}

const defaultPostgresStore = createPostgresRateLimitStore();

/**
 * Membuat pembatas laju permintaan dengan prefix unik.
 * Secara bawaan memakai PostgreSQL (`rate_limits`); oper `store` lain untuk Redis atau unit test.
 */
export function createRateLimiter({
  prefix,
  windowMs,
  maxRequests,
  store = defaultPostgresStore,
}: RateLimiterOptions) {
  return {
    check(identifier: string, now = Date.now()): Promise<RateLimitResult> {
      const normalized = identifier.trim().slice(0, MAX_IDENTIFIER_LENGTH) || "unknown";
      return store.hit(`${prefix}:${normalized}`, windowMs, maxRequests, new Date(now));
    },
  };
}
