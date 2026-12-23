import { createHash, randomBytes } from 'node:crypto'

export const RESET_TOKEN_TTL_IN_MS = 60 * 60 * 1000
export const RESET_REQUEST_COOLDOWN_IN_MS = 60 * 1000

export function createResetToken(): string {
  return randomBytes(32).toString('hex')
}

/** Only the hash is stored, so a database leak does not expose valid links. */
export function hashResetToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
