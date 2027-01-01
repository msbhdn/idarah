import type { EmailAdapter, SendEmailInput } from "./types";

export interface ResendEmailAdapterConfig {
  apiKey: string;
  from: string;
  fetchImpl?: typeof fetch;
}

/** Adapter pengiriman email menggunakan Resend HTTP API tanpa SDK eksternal berat. */
export class ResendEmailAdapter implements EmailAdapter {
  private readonly apiKey: string;
  private readonly from: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: ResendEmailAdapterConfig) {
    this.apiKey = config.apiKey;
    this.from = config.from;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async send(input: SendEmailInput): Promise<void> {
    const response = await this.fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: this.from,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(
        `Resend API gagal (${response.status})${detail ? `: ${detail.slice(0, 200)}` : ""}`
      );
    }
  }
}
