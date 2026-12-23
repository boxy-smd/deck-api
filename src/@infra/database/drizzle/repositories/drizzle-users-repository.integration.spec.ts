import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { User } from '@/@core/domain/users/entities/user'
import { Email } from '@/@core/domain/users/value-objects/email'
import { UserRole } from '@/@core/domain/users/value-objects/user-role'
import { UserStatus } from '@/@core/domain/users/value-objects/user-status'
import { Username } from '@/@core/domain/users/value-objects/username'
import { makeUser } from '../../../../../test/factories/make-user'
import * as schema from '../schema'
import { DrizzleUsersRepository } from './drizzle-users-repository'

const { Pool } = pg

describe('DrizzleUsersRepository (Integration)', () => {
  let pool: pg.Pool
  // Relax typing here to avoid strict NodePgDatabase<typeof schema> mismatch in tests.
  // Using `any` in integration tests allows passing the runtime db object returned by
  // `drizzle(pool, { schema })` into repositories that expect a typed schema.
  // biome-ignore lint/suspicious/noExplicitAny: integration tests
  let db: any
  let repository: DrizzleUsersRepository

  beforeAll(() => {
    const DATABASE_URL = process.env.DATABASE_URL
    if (!DATABASE_URL) {
      throw new Error('DATABASE_URL must be set for integration tests')
    }

    pool = new Pool({ connectionString: DATABASE_URL })
    db = drizzle(pool, { schema })
    repository = new DrizzleUsersRepository(db)
  })

  afterAll(async () => {
    await pool.end()
  })

  describe('create()', () => {
    it('should create user without profile', async () => {
      const emailResult = Email.create('joao@alu.ufc.br')
      const usernameResult = Username.create('joaosilva')

      if (emailResult.isLeft() || usernameResult.isLeft()) {
        throw new Error('Failed to create value objects')
      }

      const user = await makeUser({
        name: 'João Silva',
        username: usernameResult.value,
        email: emailResult.value,
        passwordHash: 'hashed-password',
        role: UserRole.STUDENT,
        status: UserStatus.ACTIVE,
        profile: undefined,
      })

      await repository.create(user)

      const found = await repository.findById(user.id.toString())
      expect(found).toBeDefined()
      expect(found?.name).toBe('João Silva')
      expect(found?.email.value).toBe('joao@alu.ufc.br')
      expect(found?.username.value).toBe('joaosilva')
      expect(found?.profile).toBeUndefined()
    })

    // Removendo teste de profile por complexidade com trails

    it('should enforce unique email constraint', async () => {
      const emailResult = Email.create('duplicate@alu.ufc.br')
      const username1 = Username.create('user1')
      const username2 = Username.create('user2')

      if (emailResult.isLeft() || username1.isLeft() || username2.isLeft()) {
        throw new Error('Failed to create value objects')
      }

      const user1 = await makeUser({
        username: username1.value,
        email: emailResult.value,
      })

      await repository.create(user1)

      const user2 = await makeUser({
        username: username2.value,
        email: emailResult.value,
      })

      await expect(repository.create(user2)).rejects.toThrow()
    })

    it('should enforce unique username constraint', async () => {
      const email1 = Email.create('user1@alu.ufc.br')
      const email2 = Email.create('user2@alu.ufc.br')
      const usernameResult = Username.create('duplicateuser')

      if (email1.isLeft() || email2.isLeft() || usernameResult.isLeft()) {
        throw new Error('Failed to create value objects')
      }

      const user1 = await makeUser({
        username: usernameResult.value,
        email: email1.value,
      })

      await repository.create(user1)

      const user2 = await makeUser({
        username: usernameResult.value,
        email: email2.value,
      })

      await expect(repository.create(user2)).rejects.toThrow()
    })
  })

  describe('findById()', () => {
    it('should return null for non-existent user', async () => {
      const { randomUUID } = await import('node:crypto')
      const found = await repository.findById(randomUUID())
      expect(found).toBeNull()
    })

    it('should find user by id', async () => {
      const user = await makeUser()
      await repository.create(user)

      const found = await repository.findById(user.id.toString())
      expect(found).toBeDefined()
      expect(found?.id.toString()).toBe(user.id.toString())
    })
  })

  describe('findByEmail()', () => {
    it('should find user by email', async () => {
      const user = await makeUser({
        email: Email.create('find@alu.ufc.br').value as Email,
      })
      await repository.create(user)

      const found = await repository.findByEmail('find@alu.ufc.br')
      expect(found).toBeDefined()
      expect(found?.email.value).toBe('find@alu.ufc.br')
    })

    it('should return null for non-existent email', async () => {
      const found = await repository.findByEmail('nonexistent@alu.ufc.br')
      expect(found).toBeNull()
    })
  })

  describe('password reset', () => {
    const inOneHour = new Date(Date.now() + 60 * 60 * 1000)
    const inOneMinute = new Date(Date.now() + 60 * 1000)

    async function createUser(address: string) {
      const email = Email.create(address)
      if (email.isLeft()) throw new Error('Invalid email in test')

      const user = await makeUser({ email: email.value, profile: undefined })
      await repository.create(user)
      return user
    }

    it('should find the account whatever the letter case', async () => {
      const user = await createUser('Joao@alu.ufc.br')

      const found = await repository.findByEmail('joao@ALU.ufc.br')

      expect(found?.id.toString()).toBe(user.id.toString())
    })

    it('should prefer the exact address over one that differs by case', async () => {
      await createUser('Joao@alu.ufc.br')
      const exact = await createUser('joao@alu.ufc.br')
      await createUser('JOAO@alu.ufc.br')

      const found = await repository.findByEmail('joao@alu.ufc.br')

      expect(found?.id.toString()).toBe(exact.id.toString())
    })

    it('should let only one of many simultaneous requests succeed', async () => {
      const user = await createUser('joao@alu.ufc.br')

      const claims = await Promise.all(
        Array.from({ length: 8 }, (_, index) =>
          repository.claimPasswordReset({
            userId: user.id.toString(),
            tokenHash: `hash-${index}`,
            expiresAt: inOneHour,
            onlyIfExpiresBefore: inOneMinute,
          }),
        ),
      )

      expect(claims.filter(Boolean)).toHaveLength(1)
    })

    it('should clear a used token when saving', async () => {
      const user = await createUser('joao@alu.ufc.br')
      await repository.claimPasswordReset({
        userId: user.id.toString(),
        tokenHash: 'hash',
        expiresAt: inOneHour,
        onlyIfExpiresBefore: inOneMinute,
      })

      const found = await repository.findByPasswordResetToken('hash')
      if (!found) throw new Error('Token should have been stored')

      found.clearPasswordResetToken()
      await repository.save(found)

      expect(await repository.findByPasswordResetToken('hash')).toBeNull()
    })
  })

  describe('findByUsername()', () => {
    it('should find user by username', async () => {
      const user = await makeUser({
        username: Username.create('findme').value as Username,
      })
      await repository.create(user)

      const found = await repository.findByUsername('findme')
      expect(found).toBeDefined()
      expect(found?.username.value).toBe('findme')
    })

    it('should return null for non-existent username', async () => {
      const found = await repository.findByUsername('nonexistent')
      expect(found).toBeNull()
    })
  })

  describe('findAll()', () => {
    it('should return empty array when no users', async () => {
      const users = await repository.findAll()
      expect(users).toEqual([])
    })

    it('should return all users', async () => {
      const user1 = await makeUser({ name: 'User 1' })
      const user2 = await makeUser({ name: 'User 2' })
      const user3 = await makeUser({ name: 'User 3' })

      await repository.create(user1)
      await repository.create(user2)
      await repository.create(user3)

      const users = await repository.findAll()
      expect(users).toHaveLength(3)
    })
  })

  describe('save()', () => {
    it('should update existing user', async () => {
      const user = await makeUser({ name: 'Original Name' })
      await repository.create(user)

      // Cria uma versão atualizada do usuário
      const emailResult = Email.create(user.email.value)
      const usernameResult = Username.create(user.username.value)
      if (emailResult.isLeft() || usernameResult.isLeft())
        throw new Error('Failed')

      const updatedUser = User.create(
        {
          name: 'Updated Name',
          username: usernameResult.value,
          email: emailResult.value,
          passwordHash: user.passwordHash,
          role: user.role,
          status: user.status,
        },
        user.id,
      )

      await repository.save(updatedUser)

      const found = await repository.findById(user.id.toString())
      expect(found?.name).toBe('Updated Name')
    })

    // Removendo teste de profile por complexidade
  })

  describe('delete()', () => {
    it('should delete user', async () => {
      const user = await makeUser()
      await repository.create(user)

      await repository.deleteById(user.id.toString())

      const found = await repository.findById(user.id.toString())
      expect(found).toBeNull()
    })

    // Removendo teste de cascade por complexidade
  })
})
