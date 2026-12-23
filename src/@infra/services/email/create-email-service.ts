import type { EmailService } from '@/@core/application/services/email-service'
import type { EnvService } from '../../config/env/env.service'
import { ConsoleEmailService } from './console-email-service'
import { ResendEmailService } from './resend-email-service'

/**
 * In production the email always goes through Resend, even when the key is
 * missing: failing to send is better than writing a reset link to the log.
 */
export function createEmailService(env: EnvService): EmailService {
  const apiKey = env.get('RESEND_API_KEY')

  if (!apiKey && env.get('NODE_ENV') !== 'production') {
    return new ConsoleEmailService()
  }

  return new ResendEmailService({ apiKey, from: env.get('EMAIL_FROM') })
}
