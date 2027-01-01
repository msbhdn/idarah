import type { PendingRegistrationKind } from "@/db/schema/core";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatExpiryText(expiresInMinutes: number): string {
  return expiresInMinutes >= 60 && expiresInMinutes % 60 === 0
    ? `${expiresInMinutes / 60} jam`
    : `${expiresInMinutes} menit`;
}

export interface VerificationEmailTemplateInput {
  recipientName: string;
  verifyUrl: string;
  kind: PendingRegistrationKind;
  mosqueName: string;
  roleLabel?: string;
  expiresInMinutes: number;
}

export interface EmailChangeVerificationTemplateInput {
  recipientName: string;
  newEmail: string;
  verifyUrl: string;
  expiresInMinutes: number;
}

/** Menyusun subjek, HTML responsif, dan plain-text email verifikasi akun Idarah. */
export function buildVerificationEmail(input: VerificationEmailTemplateInput): {
  subject: string;
  html: string;
  text: string;
} {
  const safeName = escapeHtml(input.recipientName);
  const safeMosque = escapeHtml(input.mosqueName);
  const safeUrl = escapeHtml(input.verifyUrl);
  const safeRole = input.roleLabel ? escapeHtml(input.roleLabel) : null;
  const expiryText = formatExpiryText(input.expiresInMinutes);

  let subject: string;
  let introText: string;
  let introHtml: string;

  if (input.kind === "DIRECT_CREATE") {
    subject = `Verifikasi Email - Akun Pengurus ${input.mosqueName}`;
    introText = `Admin ${input.mosqueName} telah membuatkan akun pengurus untuk Anda${input.roleLabel ? ` sebagai ${input.roleLabel}` : ""}. Klik tautan di bawah untuk memverifikasi alamat email dan mengatur kata sandi akun Anda.`;
    introHtml = `Admin <strong>${safeMosque}</strong> telah membuatkan akun pengurus untuk Anda${safeRole ? ` sebagai <strong>${safeRole}</strong>` : ""}. Klik tautan di bawah untuk memverifikasi alamat email dan mengatur kata sandi akun Anda.`;
  } else if (input.kind === "INVITE_ACCEPT") {
    subject = `Verifikasi Email - Undangan Pengurus ${input.mosqueName}`;
    introText = `Anda menerima tautan ini karena telah mengajukan penerimaan undangan pengurus di ${input.mosqueName}${input.roleLabel ? ` sebagai ${input.roleLabel}` : ""}.`;
    introHtml = `Anda menerima email ini karena telah mengajukan penerimaan undangan pengurus di <strong>${safeMosque}</strong>${safeRole ? ` sebagai <strong>${safeRole}</strong>` : ""}.`;
  } else {
    subject = `Verifikasi Email - Pendaftaran ${input.mosqueName}`;
    introText = `Terima kasih telah mendaftarkan ${input.mosqueName} di Idarah. Klik tombol di bawah untuk memverifikasi alamat email Anda dan mengaktifkan akun Admin/Ketua.`;
    introHtml = `Terima kasih telah mendaftarkan <strong>${safeMosque}</strong> di Idarah. Klik tombol di bawah untuk memverifikasi alamat email Anda dan mengaktifkan akun Admin/Ketua.`;
  }

  const text = [
    `Assalamu'alaikum ${input.recipientName},`,
    "",
    introText,
    "",
    "Verifikasi Email & Aktifkan Akun:",
    input.verifyUrl,
    "",
    `Tautan ini berlaku selama ${expiryText} dan hanya dapat digunakan satu kali.`,
    "Jika Anda tidak merasa melakukan permintaan ini, abaikan email ini. Tidak ada akun yang dibuat sebelum tautan dibuka dan dikonfirmasi.",
    "",
    "Salam,",
    "Tim Idarah",
  ].join("\n");

  const html = `<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:24px;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#18181b;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background-color:#ffffff;border:1px solid #e4e4e7;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="padding:32px 28px;">
          <p style="margin:0 0 20px;font-size:18px;font-weight:700;letter-spacing:-0.02em;color:#18181b;">idarah</p>
          <h1 style="margin:0 0 12px;font-size:20px;line-height:1.35;color:#18181b;">Verifikasi Email Anda</h1>
          <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#3f3f46;">Assalamu'alaikum <strong>${safeName}</strong>,</p>
          <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#3f3f46;">${introHtml}</p>
          <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px;">
            <tr>
              <td style="border-radius:9999px;background-color:#18181b;">
                <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">Verifikasi Email &amp; Aktifkan Akun</a>
              </td>
            </tr>
          </table>
          <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#71717a;">Jika tombol di atas tidak berfungsi, salin dan buka tautan berikut di browser Anda:</p>
          <p style="margin:0 0 20px;font-size:12px;line-height:1.5;word-break:break-all;color:#3f3f46;"><a href="${safeUrl}" style="color:#18181b;">${safeUrl}</a></p>
          <hr style="border:none;border-top:1px solid #e4e4e7;margin:20px 0;" />
          <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#71717a;">Tautan ini berlaku selama <strong>${escapeHtml(expiryText)}</strong>.</p>
          <p style="margin:0;font-size:12px;line-height:1.5;color:#71717a;">Jika Anda tidak merasa melakukan permintaan ini, abaikan saja email ini. Tidak ada akun yang dibuat sebelum tautan dikonfirmasi.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, text };
}

/** Menyusun subjek, HTML responsif, dan plain-text email verifikasi perubahan alamat email. */
export function buildEmailChangeVerificationEmail(input: EmailChangeVerificationTemplateInput): {
  subject: string;
  html: string;
  text: string;
} {
  const safeName = escapeHtml(input.recipientName);
  const safeNewEmail = escapeHtml(input.newEmail);
  const safeUrl = escapeHtml(input.verifyUrl);
  const expiryText = formatExpiryText(input.expiresInMinutes);
  const subject = "Verifikasi Perubahan Email - Akun Idarah";

  const text = [
    `Assalamu'alaikum ${input.recipientName},`,
    "",
    `Kami menerima permintaan untuk mengganti alamat email akun Idarah Anda menjadi ${input.newEmail}.`,
    "",
    "Konfirmasi Perubahan Email:",
    input.verifyUrl,
    "",
    `Tautan ini berlaku selama ${expiryText} dan hanya dapat digunakan satu kali.`,
    "Alamat email akun Anda tidak akan berubah sebelum tautan ini dibuka dan dikonfirmasi. Setelah konfirmasi, sesi di perangkat lain akan dikeluarkan secara otomatis demi keamanan akun Anda.",
    "Jika Anda tidak merasa melakukan permintaan ini, abaikan email ini.",
    "",
    "Salam,",
    "Tim Idarah",
  ].join("\n");

  const html = `<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:24px;background-color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#18181b;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background-color:#ffffff;border:1px solid #e4e4e7;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="padding:32px 28px;">
          <p style="margin:0 0 20px;font-size:18px;font-weight:700;letter-spacing:-0.02em;color:#18181b;">idarah</p>
          <h1 style="margin:0 0 12px;font-size:20px;line-height:1.35;color:#18181b;">Verifikasi Perubahan Email</h1>
          <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#3f3f46;">Assalamu'alaikum <strong>${safeName}</strong>,</p>
          <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#3f3f46;">Kami menerima permintaan untuk mengganti alamat email akun Idarah Anda menjadi <strong>${safeNewEmail}</strong>. Klik tombol di bawah untuk mengonfirmasi perubahan ini.</p>
          <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px;">
            <tr>
              <td style="border-radius:9999px;background-color:#18181b;">
                <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">Konfirmasi Perubahan Email</a>
              </td>
            </tr>
          </table>
          <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#71717a;">Jika tombol di atas tidak berfungsi, salin dan buka tautan berikut di browser Anda:</p>
          <p style="margin:0 0 20px;font-size:12px;line-height:1.5;word-break:break-all;color:#3f3f46;"><a href="${safeUrl}" style="color:#18181b;">${safeUrl}</a></p>
          <hr style="border:none;border-top:1px solid #e4e4e7;margin:20px 0;" />
          <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#71717a;">Tautan ini berlaku selama <strong>${escapeHtml(expiryText)}</strong> dan hanya dapat digunakan satu kali.</p>
          <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#71717a;">Alamat email akun Anda tidak akan berubah sebelum tautan ini dibuka dan dikonfirmasi. Setelah konfirmasi, sesi di perangkat lain akan dikeluarkan secara otomatis demi keamanan akun Anda.</p>
          <p style="margin:0;font-size:12px;line-height:1.5;color:#71717a;">Jika Anda tidak merasa melakukan permintaan ini, abaikan saja email ini.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, text };
}
