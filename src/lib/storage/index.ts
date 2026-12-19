import path from "node:path";
import { getDb } from "@/db/index";
import { files, type FileVisibility } from "@/db/schema/core";
import { getEnv } from "@/lib/env";
import { LocalStorageAdapter } from "./local";
import { S3StorageAdapter } from "./s3";
import type { StorageAdapter } from "./types";

export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

let cachedAdapter: StorageAdapter | null = null;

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

function sanitizeFileExt(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  return /^\.[a-z0-9]{1,10}$/.test(ext) ? ext : "";
}

export interface UploadMosqueFileInput {
  mosqueId: string;
  uploadedBy: string;
  visibility: FileVisibility;
  fileName: string;
  mimeType: string;
  data: Uint8Array | ArrayBuffer;
}

export async function uploadMosqueFile(input: UploadMosqueFileInput) {
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(input.mimeType)) {
    throw new Error("Tipe berkas tidak didukung.");
  }
  const sizeBytes =
    input.data instanceof ArrayBuffer
      ? input.data.byteLength
      : input.data.byteLength;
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
