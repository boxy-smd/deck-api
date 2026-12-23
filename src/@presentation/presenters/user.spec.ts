import { makeUser } from 'test/factories/make-user'
import { describe, expect, it } from 'vitest'
import { UserDTOMapper } from '@/@core/application/users/dtos/user.dto'
import { UserPresenter } from './user'

describe('UserPresenter', () => {
  it('should include the email in the owner profile', async () => {
    const user = UserDTOMapper.toDTO(await makeUser())

    expect(UserPresenter.toHTTP(user).email).toBe(user.email)
  })

  it('should leave the email out of the public profile', async () => {
    const user = UserDTOMapper.toDTO(await makeUser())
    const profile = UserPresenter.publicProfileToHTTP(user)

    expect(profile).not.toHaveProperty('email')
    expect(profile.username).toBe(user.username)
  })
})
