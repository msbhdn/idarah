import { mkdir, unlink } from "node:fs/promises";
import path from "node:path";
import type { StorageAdapter } from "./types";

export class LocalStorageAdapter implements StorageAdapter {
  private readonly rootDir: string;

  constructor(basePath: string) {
    this.rootDir = path.resolve(basePath);
  }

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

  async getStream(key: string): Promise<ReadableStream<Uint8Array> | null> {
    const fullPath = this.resolveSafePath(key);
    const file = Bun.file(fullPath);
    if (!(await file.exists())) return null;
    return file.stream() as ReadableStream<Uint8Array>;
  }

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
