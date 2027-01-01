import path from "node:path";
import { and, eq, ne } from "drizzle-orm";
import { getDb } from "@/db/index";
import { userAvatars, users } from "@/db/schema/core";
import { getEnv } from "@/lib/env";
import { getAdapterForDriver, getStorageAdapter } from "./index";

/** Batas maksimum ukuran unggahan foto profil (2 MB). */
export const MAX_AVATAR_SIZE_BYTES = 2 * 1024 * 1024;

/** Daftar tipe MIME yang diizinkan untuk foto profil pengguna. */
export const ALLOWED_AVATAR_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

type AvatarMimeType = "image/jpeg" | "image/png" | "image/webp";

const AVATAR_URL_PATTERN =
  /^\/api\/files\/avatar\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

const MIME_TO_EXT: Record<AvatarMimeType, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

/** Mendeteksi tipe MIME gambar dari magic bytes header berkas. */
export function detectImageMimeFromBytes(bytes: Uint8Array): AvatarMimeType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

/** Mengekstrak UUID avatar dari URL internal `/api/files/avatar/<uuid>`. */
export function extractAvatarIdFromUrl(imageUrl: string | null | undefined): string | null {
  if (!imageUrl) return null;
  const match = AVATAR_URL_PATTERN.exec(imageUrl);
  return match ? match[1]! : null;
}

/** Membentuk URL internal untuk menyajikan foto profil berdasarkan ID avatar. */
export function buildAvatarUrl(avatarId: string): string {
  return `/api/files/avatar/${avatarId}`;
}

/** Input unggahan foto profil pengguna. */
export interface UploadUserAvatarInput {
  /** ID pengguna pemilik foto profil. */
  userId: string;
  /** Nama asli berkas dari klien. */
  fileName: string;
  /** Tipe MIME yang dikirim klien. */
  mimeType: string;
  /** Konten biner berkas gambar. */
  data: Uint8Array | ArrayBuffer;
}

/** Kesalahan validasi berkas foto profil sebelum penyimpanan. */
export class AvatarValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AvatarValidationError";
  }
}

/**
 * Memvalidasi tipe MIME, ukuran, dan magic bytes foto profil, menyimpannya ke storage driver aktif,
 * lalu mencatat metadata berkas ke tabel `user_avatars`.
 */
export async function uploadUserAvatar(input: UploadUserAvatarInput) {
  if (!ALLOWED_AVATAR_MIME_TYPES.has(input.mimeType)) {
    throw new AvatarValidationError("Foto profil harus berformat JPG, PNG, atau WEBP.");
  }

  const bytes = input.data instanceof ArrayBuffer ? new Uint8Array(input.data) : input.data;
  if (bytes.byteLength <= 0 || bytes.byteLength > MAX_AVATAR_SIZE_BYTES) {
    throw new AvatarValidationError("Ukuran foto profil maksimal 2 MB.");
  }

  const detectedMime = detectImageMimeFromBytes(bytes);
  if (!detectedMime) {
    throw new AvatarValidationError("Isi berkas gambar tidak valid. Gunakan JPG, PNG, atau WEBP.");
  }

  const env = getEnv();
  const ext = MIME_TO_EXT[detectedMime];
  const storageKey = `users/${input.userId}/avatar/${crypto.randomUUID()}${ext}`;
  const adapter = getStorageAdapter();

  await adapter.put(storageKey, bytes, detectedMime);

  const db = getDb();
  let record: typeof userAvatars.$inferSelect | undefined;
  try {
    [record] = await db
      .insert(userAvatars)
      .values({
        userId: input.userId,
        storageDriver: env.STORAGE_DRIVER,
        storageKey,
        originalName: path.basename(input.fileName).slice(0, 200),
        mimeType: detectedMime,
        sizeBytes: bytes.byteLength,
      })
      .returning();
  } catch (err) {
    await adapter.delete(storageKey).catch((delErr) => {
      console.warn("Gagal menghapus berkas foto profil setelah insert gagal:", delErr);
    });
    throw err;
  }

  if (!record) {
    await adapter.delete(storageKey).catch((delErr) => {
      console.warn("Gagal menghapus berkas foto profil setelah insert gagal:", delErr);
    });
    throw new Error("Gagal menyimpan metadata foto profil.");
  }

  return record;
}

/**
 * Menghapus record dan berkas fisik foto profil lama milik pengguna selain foto aktif terbaru.
 * Baris pengguna dikunci dalam transaksi agar penggantian bersamaan tidak menghapus foto yang baru dipasang.
 * Kegagalan penghapusan berkas fisik hanya dicatat ke log tanpa melempar error.
 */
export async function cleanupOrphanUserAvatars(userId: string): Promise<void> {
  const db = getDb();
  const removed = await db.transaction(async (tx) => {
    const [latest] = await tx
      .select({ image: users.image })
      .from(users)
      .where(eq(users.id, userId))
      .for("update")
      .limit(1);

    const keepAvatarId = extractAvatarIdFromUrl(latest?.image);
    const whereClause = keepAvatarId
      ? and(eq(userAvatars.userId, userId), ne(userAvatars.id, keepAvatarId))
      : eq(userAvatars.userId, userId);

    return tx.delete(userAvatars).where(whereClause).returning({
      storageDriver: userAvatars.storageDriver,
      storageKey: userAvatars.storageKey,
    });
  });

  for (const row of removed) {
    try {
      await getAdapterForDriver(row.storageDriver).delete(row.storageKey);
    } catch (err) {
      console.warn(
        `[avatar-cleanup] Gagal menghapus berkas ${row.storageDriver}:${row.storageKey}:`,
        err
      );
    }
  }
}
