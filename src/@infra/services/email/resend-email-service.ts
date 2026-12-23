import {
  EmailService,
  SendEmailParams,
} from '@/@core/application/services/email-service'

const RESEND_URL = 'https://api.resend.com/emails'
const TIMEOUT_IN_MS = 10_000

interface ResendConfig {
  apiKey?: string
  from?: string
}

/**
 * Sends emails through the Resend HTTP API. SMTP is not an option here:
 * Render blocks its ports on free web services.
 */
export class ResendEmailService implements EmailService {
  constructor(private readonly config: ResendConfig) {}

  async send({ to, subject, text, html }: SendEmailParams): Promise<void> {
    const { apiKey, from } = this.config

    if (!(apiKey && from)) {
      throw new Error('RESEND_API_KEY and EMAIL_FROM must be set to send email')
    }

    const response = await fetch(RESEND_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        // Resend answers 403 to requests without a User-Agent.
        'User-Agent': 'deck-api/1.0',
      },
      body: JSON.stringify({ from, to: [to], subject, text, html }),
      signal: AbortSignal.timeout(TIMEOUT_IN_MS),
    })

    if (!response.ok) {
      const reason = await response.text()
      throw new Error(`Resend answered ${response.status}: ${reason}`)
    }
  }
}
