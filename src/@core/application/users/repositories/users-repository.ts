import type { DomainRepository } from '@/@shared/kernel/kernel/domain-repository'
import type { User } from '../../../domain/users/entities/user'

export interface ClaimPasswordResetParams {
  userId: string
  tokenHash: string
  expiresAt: Date
  /** The claim fails when the current token expires after this moment. */
  onlyIfExpiresBefore: Date
}

export abstract class UsersRepository implements DomainRepository<User> {
  abstract findById(id: string): Promise<User | null>

  abstract findAll(): Promise<User[]>

  abstract create(entity: User): Promise<void>

  abstract save(entity: User): Promise<void>

  abstract delete(entity: User): Promise<void>

  abstract deleteById(id: string): Promise<void>

  abstract existsById(id: string): Promise<boolean>

  /** Ignores letter case: the same mailbox can be typed in different ways. */
  abstract findByEmail(email: string): Promise<User | null>

  abstract findByUsername(username: string): Promise<User | null>

  abstract findManyByName(name: string): Promise<User[]>

  abstract findByPasswordResetToken(token: string): Promise<User | null>

  /**
   * Stores a new reset token in a single step, so that simultaneous requests
   * cannot all succeed. Returns whether this request was the one that did.
   */
  abstract claimPasswordReset(
    params: ClaimPasswordResetParams,
  ): Promise<boolean>
}
