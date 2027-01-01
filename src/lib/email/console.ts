import type { EmailAdapter, SendEmailInput } from "./types";

/** Adapter email lokal yang mencetak isi email (beserta tautan) ke stdout server. */
export class ConsoleEmailAdapter implements EmailAdapter {
  async send(input: SendEmailInput): Promise<void> {
    console.info(
      [
        "[EMAIL:console]",
        `To: ${input.to}`,
        `Subject: ${input.subject}`,
        "---",
        input.text,
        "---",
      ].join("\n")
    );
  }
}
