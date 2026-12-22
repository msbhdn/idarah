/** Kontrak adapter penyimpanan berkas yang dapat memakai disk lokal atau object storage S3. */
export interface StorageAdapter {
  /**
   * Menyimpan berkas ke lokasi `key`.
   * @param key Kunci atau path relatif berkas.
   * @param data Isi berkas dalam bentuk buffer atau stream.
   * @param contentType Tipe MIME berkas.
   */
  put(
    key: string,
    data: Uint8Array | ArrayBuffer | ReadableStream<Uint8Array>,
    contentType: string
  ): Promise<void>;
  /**
   * Membaca berkas sebagai stream berdasarkan `key`, atau `null` jika tidak ditemukan.
   * @param key Kunci atau path relatif berkas.
   */
  getStream(key: string): Promise<ReadableStream<Uint8Array> | null>;
  /**
   * Menghapus berkas berdasarkan `key`.
   * @param key Kunci atau path relatif berkas.
   */
  delete(key: string): Promise<void>;
  /**
   * Menghasilkan signed URL sementara untuk mengunduh berkas bila didukung driver.
   * @param key Kunci atau path relatif berkas.
   * @param expiresInSeconds Masa berlaku URL dalam detik.
   */
  getSignedUrl?(key: string, expiresInSeconds?: number): Promise<string | null>;
}
