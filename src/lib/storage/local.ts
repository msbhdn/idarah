import { mkdir, unlink } from "node:fs/promises";
import path from "node:path";
import type { StorageAdapter } from "./types";

/** Adapter penyimpanan berkas pada filesystem lokal dengan perlindungan path traversal. */
export class LocalStorageAdapter implements StorageAdapter {
  private readonly rootDir: string;

  /**
   * Membuat adapter penyimpanan lokal.
   * @param basePath Direktori root tempat seluruh berkas disimpan.
   */
  constructor(basePath: string) {
    this.rootDir = path.resolve(basePath);
  }

  /**
   * Mengubah storage key menjadi path absolut yang dipastikan berada di dalam `rootDir`.
   * @throws {Error} Jika key kosong, absolut, mengandung null byte, atau keluar dari `rootDir`.
   */
  private resolveSafePath(key: string): string {
    if (!key || key.includes("\0") || path.isAbsolute(key)) {
      throw new Error("Storage key tidak valid.");
    }
    const normalized = path.normalize(key).replaceAll("\\", "/");
    if (normalized.startsWith("../") || normalized === "..") {
      throw new Error("Storage key tidak boleh keluar dari direktori root.");
    }
    const fullPath = path.resolve(this.rootDir, normalized);
    const rootWithSep = this.rootDir.endsWith(path.sep)
      ? this.rootDir
      : `${this.rootDir}${path.sep}`;
    if (!fullPath.startsWith(rootWithSep)) {
      throw new Error("Akses path di luar direktori penyimpanan ditolak.");
    }
    return fullPath;
  }

  /** Menulis isi berkas ke filesystem lokal pada lokasi `key`. */
  async put(
    key: string,
    data: Uint8Array | ArrayBuffer | ReadableStream<Uint8Array>,
    _contentType: string
  ): Promise<void> {
    const fullPath = this.resolveSafePath(key);
    await mkdir(path.dirname(fullPath), { recursive: true });
    if (data instanceof ReadableStream) {
      const buffer = await new Response(data).arrayBuffer();
      await Bun.write(fullPath, buffer);
      return;
    }
    await Bun.write(fullPath, data);
  }

  /** Membuka stream pembacaan berkas lokal, atau mengembalikan `null` bila berkas tidak ada. */
  async getStream(key: string): Promise<ReadableStream<Uint8Array> | null> {
    const fullPath = this.resolveSafePath(key);
    const file = Bun.file(fullPath);
    if (!(await file.exists())) return null;
    return file.stream() as ReadableStream<Uint8Array>;
  }

  /** Menghapus berkas lokal jika ada; mengabaikan error `ENOENT`. */
  async delete(key: string): Promise<void> {
    const fullPath = this.resolveSafePath(key);
    try {
      await unlink(fullPath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
        throw err;
      }
    }
  }
}
