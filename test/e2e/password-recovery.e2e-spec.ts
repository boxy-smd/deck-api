import { type INestApplication, Logger } from '@nestjs/common'
import request from 'supertest'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest'
import { EmailService } from '@/@core/application/services/email-service'
import { UsersRepository } from '@/@core/application/users/repositories/users-repository'
import * as schema from '@/@infra/database/drizzle/schema'
import { clearDatabase } from './database-utils'
import { getDrizzleInstance } from './helpers/drizzle.helper'
import { createTestApp } from './setup-e2e'

const email = 'joao@alu.ufc.br'

describe('Password recovery E2E', () => {
  let app: INestApplication
  let db: ReturnType<typeof getDrizzleInstance>
  let send: MockInstance<EmailService['send']>

  beforeAll(async () => {
    app = await createTestApp()
    db = getDrizzleInstance(app)
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(async () => {
    await clearDatabase(db)
    send = vi.spyOn(app.get(EmailService), 'send').mockResolvedValue()

    await request(app.getHttpServer())
      .post('/students')
      .send({
        name: 'João Silva',
        username: 'joaosilva',
        email,
        password: 'senha-antiga',
        semester: 3,
        trailsIds: [],
      })
      .expect(201)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  function forgot(address: string) {
    return request(app.getHttpServer())
      .post('/password/forgot')
      .send({ email: address })
  }

  function reset(token: unknown, newPassword: string) {
    return request(app.getHttpServer())
      .post('/password/reset')
      .send({ token, newPassword })
  }

  function login(password: string) {
    return request(app.getHttpServer())
      .post('/sessions')
      .send({ email, password })
  }

  async function receiveToken(): Promise<string> {
    await forgot(email).expect(200)
    // The email leaves after the response, so the test has to wait for it.
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1))

    return send.mock.calls[0][0].text.match(/token=([0-9a-f]{64})/)?.[1] ?? ''
  }

  it('should change the password with the emailed link', async () => {
    const token = await receiveToken()

    await reset(token, 'senha-nova').expect(200)

    await login('senha-nova').expect(200)
    await login('senha-antiga').expect(401)
  })

  it('should accept each link only once', async () => {
    const token = await receiveToken()

    await reset(token, 'senha-nova').expect(200)
    await reset(token, 'outra-senha').expect(400)

    await login('senha-nova').expect(200)

    const [user] = await db.select().from(schema.users)
    expect(user.passwordResetToken).toBeNull()
    expect(user.passwordResetExpires).toBeNull()
  })

  it('should refuse an expired link', async () => {
    const token = await receiveToken()
    await db
      .update(schema.users)
      .set({ passwordResetExpires: new Date(Date.now() - 1000) })

    await reset(token, 'senha-nova').expect(400)
    await login('senha-antiga').expect(200)
  })

  it('should refuse the stored hash and values that are not text', async () => {
    await receiveToken()
    const [user] = await db.select().from(schema.users)

    await reset(user.passwordResetToken, 'senha-nova').expect(400)
    await reset({ any: 'object' }, 'senha-nova').expect(400)
    await login('senha-antiga').expect(200)
  })

  it('should send one email when many requests arrive together', async () => {
    await Promise.all(
      Array.from({ length: 6 }, (_, index) =>
        forgot(email).set('cf-connecting-ip', `10.0.0.${index}`).expect(200),
      ),
    )

    await vi.waitFor(() => expect(send).toHaveBeenCalled())
    await new Promise(resolve => setTimeout(resolve, 200))

    expect(send).toHaveBeenCalledTimes(1)
  })

  it('should limit how often one visitor can ask', async () => {
    const askFrom = (ip: string) =>
      forgot('ninguem@alu.ufc.br').set('cf-connecting-ip', ip)

    for (let request = 0; request < 10; request++) {
      await askFrom('10.0.1.1').expect(200)
    }

    await askFrom('10.0.1.1').expect(429)
    await askFrom('10.0.1.2').expect(200)
  })

  it('should not log personal data when the database fails', async () => {
    const logError = vi.spyOn(Logger.prototype, 'error').mockReturnValue()
    vi.spyOn(
      app.get(UsersRepository, { strict: false }),
      'findByEmail',
    ).mockRejectedValue(
      new Error(`Failed query: select 1\nparams: ${email}`, {
        cause: new Error('connection refused'),
      }),
    )

    await forgot(email).expect(200)

    await vi.waitFor(() => expect(logError).toHaveBeenCalledTimes(1))
    expect(logError.mock.calls.flat().join()).toContain('connection refused')
    expect(logError.mock.calls.flat().join()).not.toContain(email)
  })

  it('should answer the same for unknown emails and failed sends', async () => {
    const logError = vi.spyOn(Logger.prototype, 'error').mockReturnValue()
    send.mockRejectedValue(new Error('Resend answered 500'))

    const known = await forgot(email).expect(200)
    const unknown = await forgot('ninguem@alu.ufc.br').expect(200)

    expect(known.body).toEqual(unknown.body)

    await vi.waitFor(() => expect(logError).toHaveBeenCalledTimes(1))
    expect(send).toHaveBeenCalledTimes(1)
    expect(logError.mock.calls.flat().join()).not.toMatch(/[0-9a-f]{64}/)
  })
})
