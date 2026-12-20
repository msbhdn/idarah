import path from "node:path";
import { getDb } from "@/db/index";
import { files, type FileVisibility } from "@/db/schema/core";
import { getEnv } from "@/lib/env";
import { LocalStorageAdapter } from "./local";
import { S3StorageAdapter } from "./s3";
import type { StorageAdapter } from "./types";

/** Batas maksimum ukuran unggahan berkas (10 MB). */
export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024;

/** Daftar tipe MIME yang diizinkan untuk diunggah ke penyimpanan masjid. */
export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

let cachedAdapter: StorageAdapter | null = null;

/** Mengembalikan singleton adapter penyimpanan sesuai konfigurasi `STORAGE_DRIVER`. */
export function getStorageAdapter(): StorageAdapter {
  if (cachedAdapter) return cachedAdapter;
  const env = getEnv();
  if (env.STORAGE_DRIVER === "s3") {
    cachedAdapter = new S3StorageAdapter({
      endpoint: env.S3_ENDPOINT!,
      bucket: env.S3_BUCKET!,
      region: env.S3_REGION!,
      accessKeyId: env.S3_ACCESS_KEY_ID!,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
    });
  } else {
    cachedAdapter = new LocalStorageAdapter(env.STORAGE_LOCAL_PATH!);
  }
  return cachedAdapter;
}

/**
 * Membuat instance adapter penyimpanan berdasarkan nama driver tersimpan pada metadata berkas.
 * @param driver Nama driver (`s3` atau `local`).
 */
export function getAdapterForDriver(driver: string): StorageAdapter {
  const env = getEnv();
  if (driver === "s3") {
    return new S3StorageAdapter({
      endpoint: env.S3_ENDPOINT!,
      bucket: env.S3_BUCKET!,
      region: env.S3_REGION!,
      accessKeyId: env.S3_ACCESS_KEY_ID!,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
    });
  }
  return new LocalStorageAdapter(env.STORAGE_LOCAL_PATH!);
}

/** Mengekstrak ekstensi file yang aman (huruf/angka kecil, maks. 10 karakter). */
function sanitizeFileExt(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  return /^\.[a-z0-9]{1,10}$/.test(ext) ? ext : "";
}

/** Input unggahan berkas milik masjid. */
export interface UploadMosqueFileInput {
  /** ID masjid pemilik berkas. */
  mosqueId: string;
  /** ID pengguna pengunggah. */
  uploadedBy: string;
  /** Visibilitas berkas (`PRIVATE` atau `PUBLIC`). */
  visibility: FileVisibility;
  /** Nama asli berkas dari klien. */
  fileName: string;
  /** Tipe MIME berkas. */
  mimeType: string;
  /** Konten biner berkas. */
  data: Uint8Array | ArrayBuffer;
}

/**
 * Memvalidasi tipe dan ukuran berkas, menyimpannya ke storage driver aktif,
 * lalu mencatat metadata berkas ke tabel `files`.
 * @param input Detail berkas yang akan diunggah.
 * @throws {Error} Jika tipe MIME tidak didukung, ukuran melebihi batas, atau metadata gagal disimpan.
 */
export async function uploadMosqueFile(input: UploadMosqueFileInput) {
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(input.mimeType)) {
    throw new Error("Tipe berkas tidak didukung.");
  }
  const sizeBytes =
    input.data instanceof ArrayBuffer ? input.data.byteLength : input.data.byteLength;
  if (sizeBytes <= 0 || sizeBytes > MAX_UPLOAD_SIZE_BYTES) {
    throw new Error("Ukuran berkas harus antara 1 byte hingga 10 MB.");
  }

  const env = getEnv();
  const safeExt = sanitizeFileExt(input.fileName);
  const storageKey = `${input.mosqueId}/${input.visibility.toLowerCase()}/${crypto.randomUUID()}${safeExt}`;
  const adapter = getStorageAdapter();

  await adapter.put(storageKey, input.data, input.mimeType);

  const db = getDb();
  const [record] = await db
    .insert(files)
    .values({
      mosqueId: input.mosqueId,
      storageDriver: env.STORAGE_DRIVER,
      storageKey,
      originalName: path.basename(input.fileName).slice(0, 200),
      mimeType: input.mimeType,
      sizeBytes,
      visibility: input.visibility,
      uploadedBy: input.uploadedBy,
    })
    .returning();

  if (!record) {
    await adapter.delete(storageKey);
    throw new Error("Gagal menyimpan metadata berkas.");
  }

  return record;
}
