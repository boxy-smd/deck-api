import { Injectable } from '@nestjs/common'
import { createTransport, type Transporter } from 'nodemailer'
import {
  EmailService,
  SendEmailParams,
} from '@/@core/application/services/email-service'
import { EnvService } from '@/@infra/config/env/env.service'

@Injectable()
export class SmtpEmailService implements EmailService {
  private readonly transporter: Transporter
  private readonly from: string

  constructor(env: EnvService) {
    const user = env.get('SMTP_USER')
    const pass = env.get('SMTP_PASS')

    this.transporter = createTransport({
      host: env.get('SMTP_HOST'),
      port: env.get('SMTP_PORT'),
      secure: env.get('SMTP_SECURE'),
      auth: user && pass ? { user, pass } : undefined,
    })
    this.from = env.get('SMTP_FROM')
  }

  async send({ to, subject, body, html }: SendEmailParams): Promise<void> {
    await this.transporter.sendMail({
      from: this.from,
      to,
      subject,
      text: body,
      html,
    })
  }
}
