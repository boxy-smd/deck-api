export interface SendEmailParams {
  to: string
  subject: string
  text: string
  html: string
}

export abstract class EmailService {
  abstract send(params: SendEmailParams): Promise<void>
}
