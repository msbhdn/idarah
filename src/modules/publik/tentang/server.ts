import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { count, desc, eq } from "drizzle-orm";
import { getDb } from "@/db/index";
import { supportComments } from "@/db/schema/core";
import { verifyTurnstileToken } from "@/lib/anti-spam";
import { getEnv, getTurnstileSiteKey } from "@/lib/env";
import { createRateLimiter, extractClientIp } from "@/lib/rate-limit";
import {
  listSupportCommentsInputSchema,
  SUPPORT_COMMENTS_PAGE_SIZE,
  supportCommentFormSchema,
  type PublicSupportComment,
} from "./schemas";

const COMMENT_RATE_LIMIT = {
  prefix: "support-comment:ip",
  windowMs: 10 * 60 * 1000,
  maxRequests: 3,
} as const;

async function queryVisibleComments(
  offset: number,
  limit: number
): Promise<{ comments: PublicSupportComment[]; hasMore: boolean }> {
  const db = getDb();
  const rows = await db
    .select({
      id: supportComments.id,
      authorName: supportComments.authorName,
      body: supportComments.body,
      createdAt: supportComments.createdAt,
    })
    .from(supportComments)
    .where(eq(supportComments.isVisible, true))
    .orderBy(desc(supportComments.createdAt), desc(supportComments.id))
    .offset(offset)
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const sliced = hasMore ? rows.slice(0, limit) : rows;

  return {
    comments: sliced.map((row) => ({
      id: row.id,
      authorName: row.authorName,
      body: row.body,
      createdAt: row.createdAt.toISOString(),
    })),
    hasMore,
  };
}

export const getDonatePageDataFn = createServerFn({ method: "GET" }).handler(async () => {
  const saweriaUrl = getEnv().SAWERIA_URL ?? null;
  const db = getDb();

  const [initial, countRows] = await Promise.all([
    queryVisibleComments(0, SUPPORT_COMMENTS_PAGE_SIZE),
    db.select({ value: count() }).from(supportComments).where(eq(supportComments.isVisible, true)),
  ]);

  return {
    saweriaUrl,
    comments: initial.comments,
    hasMore: initial.hasMore,
    totalCount: Number(countRows[0]?.value ?? 0),
    turnstileSiteKey: getTurnstileSiteKey(),
  };
});

export const listSupportCommentsFn = createServerFn({ method: "GET" })
  .validator(listSupportCommentsInputSchema)
  .handler(async ({ data }) => {
    return queryVisibleComments(data.offset, data.limit);
  });

export const createSupportCommentFn = createServerFn({ method: "POST" })
  .validator(supportCommentFormSchema)
  .handler(async ({ data }) => {
    if (data.website.trim().length > 0) {
      return { accepted: true as const, comment: null };
    }

    const clientIp = extractClientIp(new Headers(getRequestHeaders()));
    if (!(await createRateLimiter(COMMENT_RATE_LIMIT).check(clientIp)).allowed) {
      throw new Error(
        "Terlalu banyak kiriman dalam waktu singkat. Silakan coba beberapa saat lagi."
      );
    }

    const turnstile = await verifyTurnstileToken(data.turnstileToken, clientIp);
    if (!turnstile.ok) {
      throw new Error(turnstile.message ?? "Verifikasi keamanan gagal.");
    }

    const db = getDb();
    const [inserted] = await db
      .insert(supportComments)
      .values({
        authorName: data.authorName,
        authorEmail: data.authorEmail || null,
        body: data.body,
        isVisible: true,
      })
      .returning({
        id: supportComments.id,
        authorName: supportComments.authorName,
        body: supportComments.body,
        createdAt: supportComments.createdAt,
      });

    if (!inserted) {
      throw new Error("Gagal menyimpan komentar. Silakan coba lagi.");
    }

    return {
      accepted: true as const,
      comment: {
        id: inserted.id,
        authorName: inserted.authorName,
        body: inserted.body,
        createdAt: inserted.createdAt.toISOString(),
      },
    };
  });
