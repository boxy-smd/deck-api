import { Injectable } from '@nestjs/common'
import {
  EmailService,
  SendEmailParams,
} from '@/@core/application/services/email-service'

/** Prints the email instead of sending it. Never used in production. */
@Injectable()
export class ConsoleEmailService implements EmailService {
  send({ to, subject, text }: SendEmailParams): Promise<void> {
    console.log('--- EMAIL (not sent) ---')
    console.log(`To: ${to}`)
    console.log(`Subject: ${subject}`)
    console.log(text)
    console.log('------------------------')
    return Promise.resolve()
  }
}
