import type { StorageAdapter } from "./types";

/** Konfigurasi koneksi object storage kompatibel S3. */
export interface S3StorageConfig {
  /** URL endpoint layanan S3. */
  endpoint: string;
  /** Nama bucket tujuan penyimpanan. */
  bucket: string;
  /** Region bucket S3. */
  region: string;
  /** Access key ID untuk autentikasi S3. */
  accessKeyId: string;
  /** Secret access key untuk autentikasi S3. */
  secretAccessKey: string;
}

/** Adapter penyimpanan berkas menggunakan `Bun.S3Client` untuk object storage kompatibel S3. */
export class S3StorageAdapter implements StorageAdapter {
  private readonly client: InstanceType<typeof Bun.S3Client>;

  /**
   * Membuat adapter penyimpanan S3.
   * @param config Kredensial dan parameter bucket S3.
   */
  constructor(config: S3StorageConfig) {
    this.client = new Bun.S3Client({
      endpoint: config.endpoint,
      bucket: config.bucket,
      region: config.region,
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    });
  }

  /** Mengunggah berkas ke bucket S3 pada lokasi `key`. */
  async put(
    key: string,
    data: Uint8Array | ArrayBuffer | ReadableStream<Uint8Array>,
    contentType: string
  ): Promise<void> {
    const fileRef = this.client.file(key);
    if (data instanceof ReadableStream) {
      const buffer = await new Response(data).arrayBuffer();
      await fileRef.write(buffer, { type: contentType });
      return;
    }
    await fileRef.write(data, { type: contentType });
  }

  /** Membaca stream berkas dari bucket S3, atau mengembalikan `null` bila tidak ditemukan. */
  async getStream(key: string): Promise<ReadableStream<Uint8Array> | null> {
    const fileRef = this.client.file(key);
    const exists = await fileRef.exists();
    if (!exists) return null;
    return fileRef.stream() as ReadableStream<Uint8Array>;
  }

  /** Menghapus objek berkas dari bucket S3. */
  async delete(key: string): Promise<void> {
    await this.client.file(key).delete();
  }

  /**
   * Membuat presigned URL `GET` sementara untuk mengunduh berkas dari S3.
   * @param key Kunci objek berkas di bucket.
   * @param expiresInSeconds Masa berlaku URL dalam detik. Default `60`.
   */
  async getSignedUrl(key: string, expiresInSeconds = 60): Promise<string> {
    return this.client.file(key).presign({
      method: "GET",
      expiresIn: expiresInSeconds,
    });
  }
}
