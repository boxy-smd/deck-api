import { makeUser } from 'test/factories/make-user'
import { InMemoryUsersRepository } from 'test/repositories/users-repository'
import type {
  EmailService,
  SendEmailParams,
} from '@/@core/application/services/email-service'
import { hashResetToken } from '@/@core/application/users/password-reset'
import { ForgotPasswordUseCase } from '@/@core/application/users/use-cases/forgot-password'
import { ResourceNotFoundError } from '@/@shared/kernel/errors/resource-not-found.error'

const resetPageUrl = 'https://deck.test/reset-password'

class FakeEmailService implements EmailService {
  public sentEmails: SendEmailParams[] = []

  send(params: SendEmailParams): Promise<void> {
    this.sentEmails.push(params)
    return Promise.resolve()
  }
}

function tokenFrom(email: SendEmailParams): string {
  return email.text.match(/reset-password\?token=([0-9a-f]+)/)?.[1] ?? ''
}

let usersRepository: InMemoryUsersRepository
let emailService: FakeEmailService
let sut: ForgotPasswordUseCase

describe('ForgotPasswordUseCase', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    usersRepository = new InMemoryUsersRepository()
    emailService = new FakeEmailService()
    sut = new ForgotPasswordUseCase(usersRepository, emailService)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('should email a link that is valid for one hour', async () => {
    const user = await makeUser()
    await usersRepository.create(user)

    const result = await sut.execute({ email: user.email.value, resetPageUrl })

    expect(result.isRight()).toBe(true)
    expect(emailService.sentEmails).toHaveLength(1)

    const [email] = emailService.sentEmails
    const link = `${resetPageUrl}?token=${tokenFrom(email)}`

    expect(email.to).toEqual(user.email.value)
    expect(tokenFrom(email)).toHaveLength(64)
    expect(email.html).toContain(`href="${link}"`)
    expect(user.passwordResetExpires?.getTime()).toBe(
      Date.now() + 60 * 60 * 1000,
    )
  })

  it('should store only the hash of the token', async () => {
    const user = await makeUser()
    await usersRepository.create(user)

    await sut.execute({ email: user.email.value, resetPageUrl })

    const token = tokenFrom(emailService.sentEmails[0])

    expect(user.passwordResetToken).not.toEqual(token)
    expect(user.passwordResetToken).toEqual(hashResetToken(token))
  })

  it('should not send a second email within a minute', async () => {
    const user = await makeUser()
    await usersRepository.create(user)

    await sut.execute({ email: user.email.value, resetPageUrl })
    const firstToken = user.passwordResetToken

    vi.advanceTimersByTime(59 * 1000)
    const result = await sut.execute({ email: user.email.value, resetPageUrl })

    expect(result.isRight()).toBe(true)
    expect(emailService.sentEmails).toHaveLength(1)
    expect(user.passwordResetToken).toEqual(firstToken)
  })

  it('should replace the token when asked again after a minute', async () => {
    const user = await makeUser()
    await usersRepository.create(user)

    await sut.execute({ email: user.email.value, resetPageUrl })
    const firstToken = user.passwordResetToken

    vi.advanceTimersByTime(60 * 1000)
    await sut.execute({ email: user.email.value, resetPageUrl })

    expect(emailService.sentEmails).toHaveLength(2)
    expect(user.passwordResetToken).not.toEqual(firstToken)
  })

  it('should not send an email to an address that is not registered', async () => {
    const result = await sut.execute({
      email: 'invalid-email@example.com',
      resetPageUrl,
    })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(emailService.sentEmails).toHaveLength(0)
  })
})
