export interface SendEmailParams {
  to: string
  subject: string
  body: string
  /** Versão HTML opcional; `body` continua sendo o texto puro. */
  html?: string
}

export abstract class EmailService {
  abstract send(params: SendEmailParams): Promise<void>
}
