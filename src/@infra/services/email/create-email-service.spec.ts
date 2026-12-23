import type { Env } from '../../config/env/env'
import type { EnvService } from '../../config/env/env.service'
import { ConsoleEmailService } from './console-email-service'
import { createEmailService } from './create-email-service'
import { ResendEmailService } from './resend-email-service'

function envWith(values: Partial<Env>): EnvService {
  return { get: (key: keyof Env) => values[key] } as EnvService
}

describe('createEmailService', () => {
  it('should print emails in development when there is no key', () => {
    const service = createEmailService(envWith({ NODE_ENV: 'dev' }))

    expect(service).toBeInstanceOf(ConsoleEmailService)
  })

  it('should use Resend when there is a key', () => {
    const service = createEmailService(
      envWith({ NODE_ENV: 'dev', RESEND_API_KEY: 'test-key' }),
    )

    expect(service).toBeInstanceOf(ResendEmailService)
  })

  it('should never print emails in production, even without a key', () => {
    const service = createEmailService(envWith({ NODE_ENV: 'production' }))

    expect(service).toBeInstanceOf(ResendEmailService)
  })
})
