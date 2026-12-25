import { makeUser } from 'test/factories/make-user'
import { InMemoryUsersRepository } from 'test/repositories/users-repository'
import type { User } from '@/@core/domain/users/entities/user'
import { ForbiddenError } from '@/@shared/kernel/errors/forbidden.error'
import { ResourceNotFoundError } from '@/@shared/kernel/errors/resource-not-found.error'
import type { UsersRepository } from '../repositories/users-repository'
import { UploadStudentProfileUseCase } from './upload-student-profile'

const downloadUrl = 'https://cdn.example.com/profile.png'
const file = { filename: 'photo.png', image: Buffer.from('image') }

let usersRepository: UsersRepository
let student: User

const upload = vi.fn()

let sut: UploadStudentProfileUseCase

describe('upload student profile use case', () => {
  beforeEach(async () => {
    upload.mockReset().mockResolvedValue({ downloadUrl })

    usersRepository = new InMemoryUsersRepository()
    student = await makeUser()
    await usersRepository.create(student)

    sut = new UploadStudentProfileUseCase(usersRepository, { upload })
  })

  it('should be able to change your own profile image', async () => {
    const result = await sut.execute({
      ...file,
      studentId: student.id.toString(),
      username: student.username.value,
    })

    expect(result.isRight()).toBe(true)
    // A URL ganha uma versão (?v=) para não exibir a imagem antiga em cache.
    const url = new URL(student.profileUrl ?? '')
    expect(url.origin + url.pathname).toBe(downloadUrl)
    expect(url.searchParams.get('v')).toMatch(/^\d+$/)
  })

  it('should not be able to change the profile image of another student', async () => {
    const previousUrl = student.profileUrl

    const result = await sut.execute({
      ...file,
      studentId: 'another-student-id',
      username: student.username.value,
    })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ForbiddenError)
    expect(upload).not.toHaveBeenCalled()
    expect(student.profileUrl).toBe(previousUrl)
  })

  it('should not be able to change the image of a non existing profile', async () => {
    const result = await sut.execute({
      ...file,
      studentId: student.id.toString(),
      username: 'missing',
    })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
