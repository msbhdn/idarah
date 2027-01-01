import { getEnv } from "@/lib/env";
import { ConsoleEmailAdapter } from "./console";
import { ResendEmailAdapter } from "./resend";
import {
  buildEmailChangeVerificationEmail,
  buildVerificationEmail,
  type EmailChangeVerificationTemplateInput,
  type VerificationEmailTemplateInput,
} from "./templates";
import type { EmailAdapter } from "./types";

let cachedAdapter: EmailAdapter | null = null;

/** Mengembalikan singleton adapter email sesuai konfigurasi `EMAIL_DRIVER`. */
export function getEmailAdapter(): EmailAdapter {
  if (cachedAdapter) return cachedAdapter;
  const env = getEnv();
  if (env.EMAIL_DRIVER === "resend") {
    cachedAdapter = new ResendEmailAdapter({
      apiKey: env.RESEND_API_KEY!,
      from: env.EMAIL_FROM!,
    });
  } else {
    cachedAdapter = new ConsoleEmailAdapter();
  }
  return cachedAdapter;
}

/** Mengirim email verifikasi pendaftaran atau penerimaan undangan pengguna baru. */
export async function sendVerificationEmail(
  to: string,
  input: VerificationEmailTemplateInput
): Promise<void> {
  const { subject, html, text } = buildVerificationEmail(input);
  await getEmailAdapter().send({ to, subject, html, text });
}

/** Mengirim email verifikasi perubahan alamat email akun pengguna. */
export async function sendEmailChangeVerificationEmail(
  to: string,
  input: EmailChangeVerificationTemplateInput
): Promise<void> {
  const { subject, html, text } = buildEmailChangeVerificationEmail(input);
  await getEmailAdapter().send({ to, subject, html, text });
}
