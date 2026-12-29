/** Payload email siap kirim untuk adapter email aplikasi. */
export interface SendEmailInput {
  /** Alamat email penerima. */
  to: string;
  /** Subjek email. */
  subject: string;
  /** Isi email dalam format HTML. */
  html: string;
  /** Isi email alternatif dalam format teks biasa. */
  text: string;
}

/** Kontrak adapter pengiriman email (console untuk dev/test atau Resend HTTP API). */
export interface EmailAdapter {
  /**
   * Mengirim satu email ke penerima yang ditentukan.
   * @param input Data email yang akan dikirim.
   */
  send(input: SendEmailInput): Promise<void>;
}
