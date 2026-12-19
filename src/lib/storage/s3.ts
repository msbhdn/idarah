import { S3Client } from "bun";
import type { StorageAdapter } from "./types";

export interface S3StorageConfig {
  endpoint: string;
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export class S3StorageAdapter implements StorageAdapter {
  private readonly client: S3Client;

  constructor(config: S3StorageConfig) {
    this.client = new S3Client({
      endpoint: config.endpoint,
      bucket: config.bucket,
      region: config.region,
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    });
  }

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

  async getStream(key: string): Promise<ReadableStream<Uint8Array> | null> {
    const fileRef = this.client.file(key);
    const exists = await fileRef.exists();
    if (!exists) return null;
    return fileRef.stream() as ReadableStream<Uint8Array>;
  }

  async delete(key: string): Promise<void> {
    await this.client.file(key).delete();
  }

  async getSignedUrl(key: string, expiresInSeconds = 60): Promise<string> {
    return this.client.file(key).presign({
      method: "GET",
      expiresIn: expiresInSeconds,
    });
  }
}
