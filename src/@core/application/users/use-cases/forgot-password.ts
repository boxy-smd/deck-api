import { randomUUID } from 'node:crypto'
import { Injectable } from '@nestjs/common'
import { Either, left, right } from '@/@shared/kernel/either'
import { ResourceNotFoundError } from '@/@shared/kernel/errors/resource-not-found.error'
import { AppLinks } from '../../services/app-links'
import { EmailService } from '../../services/email-service'
import { UsersRepository } from '../repositories/users-repository'

interface ForgotPasswordUseCaseRequest {
  email: string
}

type ForgotPasswordUseCaseResponse = Either<ResourceNotFoundError, null>

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function passwordResetHtml(name: string, link: string) {
  const safeLink = escapeHtml(link)
  return `<div style="font-family:Arial,sans-serif;color:#1f002e;max-width:480px">
  <h2 style="margin:0 0 16px">Recuperação de senha</h2>
  <p>Olá, ${escapeHtml(name)}!</p>
  <p>Recebemos um pedido para redefinir a senha da sua conta no Deck. O link vale por 1 hora.</p>
  <p style="margin:24px 0"><a href="${safeLink}" style="background:#1f002e;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;display:inline-block">Criar nova senha</a></p>
  <p style="font-size:13px;color:#555">Se o botão não funcionar, copie este endereço: <br><a href="${safeLink}">${safeLink}</a></p>
  <p style="font-size:13px;color:#555">Se não foi você, ignore este e-mail: sua senha continua a mesma.</p>
</div>`
}

@Injectable()
export class ForgotPasswordUseCase {
  constructor(
    private usersRepository: UsersRepository,
    private emailService: EmailService,
    private appLinks: AppLinks,
  ) {}

  async execute({
    email,
  }: ForgotPasswordUseCaseRequest): Promise<ForgotPasswordUseCaseResponse> {
    const user = await this.usersRepository.findByEmail(email)

    if (!user) {
      return left(new ResourceNotFoundError())
    }

    const token = randomUUID()
    const expires = new Date()
    expires.setHours(expires.getHours() + 1) // 1 hour expiration

    user.setPasswordResetToken(token, expires)

    await this.usersRepository.save(user)

    const link = this.appLinks.passwordReset(token)

    await this.emailService.send({
      to: user.email.value,
      subject: 'Recuperação de senha – Deck',
      body: [
        `Olá, ${user.name}!`,
        '',
        'Recebemos um pedido para redefinir a senha da sua conta no Deck.',
        `Para criar uma nova senha, abra este link (vale por 1 hora): ${link}`,
        '',
        'Se não foi você, ignore este e-mail: sua senha continua a mesma.',
      ].join('\n'),
      html: passwordResetHtml(user.name, link),
    })

    return right(null)
  }
}
