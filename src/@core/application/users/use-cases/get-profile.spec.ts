import { makeProject } from 'test/factories/make-project'
import { makeUser } from 'test/factories/make-user'
import { InMemoryProjectsRepository } from 'test/repositories/projects-repository'
import { InMemoryTrailsRepository } from 'test/repositories/trails-repository'
import { InMemoryUsersRepository } from 'test/repositories/users-repository'
import { ResourceNotFoundError } from '@/@shared/kernel/errors/resource-not-found.error'
import type { User } from '../../../domain/users/entities/user'
import { ProjectsRepository } from '../../projects/repositories/projects-repository'
import type { TrailsRepository } from '../../trails/repositories/trails-repository'
import type { UsersRepository } from '../repositories/users-repository'
import { GetProfileUseCase } from './get-profile'

let usersRepository: UsersRepository
let trailsRepository: TrailsRepository
let projectsRepository: ProjectsRepository

let student: User

let sut: GetProfileUseCase

describe('get profile use case', () => {
  beforeEach(async () => {
    usersRepository = new InMemoryUsersRepository()
    trailsRepository = new InMemoryTrailsRepository()
    projectsRepository = new InMemoryProjectsRepository(usersRepository)

    student = await makeUser()

    sut = new GetProfileUseCase(
      usersRepository,
      trailsRepository,
      projectsRepository,
    )
  })

  it('should be able to get a student profile', async () => {
    await usersRepository.create(student)

    const result = await sut.execute({
      username: student.username.value,
    })

    expect(result.isRight()).toBe(true)
    expect(result.value).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        name: student.name,
        username: student.username.value,
        email: student.email.value,
      }),
    )
  })

  it('should return drafts only to their author', async () => {
    await usersRepository.create(student)
    const draft = makeProject({ authorId: student.id })
    await projectsRepository.create(draft)

    const username = student.username.value

    for (const viewerId of [undefined, 'another-student-id']) {
      const result = await sut.execute({ username, viewerId })

      expect(result.value).toMatchObject({ drafts: [] })
    }

    const result = await sut.execute({
      username,
      viewerId: student.id.toString(),
    })

    expect(result.value).toMatchObject({
      drafts: [{ id: draft.id.toString() }],
    })
  })

  it('should not be able to get a student with no id', async () => {
    const result = await sut.execute({
      username: '',
    })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('should not be able to get a student with no student', async () => {
    const result = await sut.execute({
      username: 'invalid-id',
    })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
