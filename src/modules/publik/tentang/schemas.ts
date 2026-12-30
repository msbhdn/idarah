import { z } from "zod";

export const SUPPORT_COMMENTS_PAGE_SIZE = 20;

export const supportCommentFormSchema = z.object({
  authorName: z
    .string()
    .trim()
    .min(2, "Nama minimal 2 karakter.")
    .max(80, "Nama maksimal 80 karakter."),
  authorEmail: z
    .string()
    .trim()
    .max(120, "Email maksimal 120 karakter.")
    .refine((val) => val === "" || z.email().safeParse(val).success, "Format email tidak valid."),
  body: z
    .string()
    .trim()
    .min(5, "Komentar minimal 5 karakter.")
    .max(1000, "Komentar maksimal 1000 karakter."),
  website: z.string().max(200),
  turnstileToken: z.string().max(4096).optional(),
});

export const listSupportCommentsInputSchema = z.object({
  offset: z.number().int().min(0).default(0),
  limit: z.number().int().min(1).max(50).default(SUPPORT_COMMENTS_PAGE_SIZE),
});

export interface PublicSupportComment {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
}
