import { Injectable } from '@nestjs/common'
import { Either, left, right } from '@/@shared/kernel/either'
import { ResourceNotFoundError } from '@/@shared/kernel/errors/resource-not-found.error'
import { EmailService } from '../../services/email-service'
import { passwordResetEmail } from '../emails/password-reset-email'
import {
  createResetToken,
  hashResetToken,
  RESET_REQUEST_COOLDOWN_IN_MS,
  RESET_TOKEN_TTL_IN_MS,
} from '../password-reset'
import { UsersRepository } from '../repositories/users-repository'

interface ForgotPasswordUseCaseRequest {
  email: string
  /** Page that receives the token in the `token` query parameter. */
  resetPageUrl: string
}

type ForgotPasswordUseCaseResponse = Either<ResourceNotFoundError, null>

@Injectable()
export class ForgotPasswordUseCase {
  constructor(
    private usersRepository: UsersRepository,
    private emailService: EmailService,
  ) {}

  async execute({
    email,
    resetPageUrl,
  }: ForgotPasswordUseCaseRequest): Promise<ForgotPasswordUseCaseResponse> {
    const user = await this.usersRepository.findByEmail(email)

    if (!user) {
      return left(new ResourceNotFoundError())
    }

    const token = createResetToken()
    const now = Date.now()

    const wasClaimed = await this.usersRepository.claimPasswordReset({
      userId: user.id.toString(),
      tokenHash: hashResetToken(token),
      expiresAt: new Date(now + RESET_TOKEN_TTL_IN_MS),
      onlyIfExpiresBefore: new Date(
        now + RESET_TOKEN_TTL_IN_MS - RESET_REQUEST_COOLDOWN_IN_MS,
      ),
    })

    // Asked again too soon: the link already sent is still the valid one.
    if (!wasClaimed) {
      return right(null)
    }

    const link = new URL(resetPageUrl)
    link.searchParams.set('token', token)

    await this.emailService.send(
      passwordResetEmail(user.email.value, link.toString()),
    )

    return right(null)
  }
}
