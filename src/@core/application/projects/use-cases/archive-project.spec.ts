import { makeProject } from 'test/factories/make-project'
import { makeUser } from 'test/factories/make-user'
import { InMemoryProjectsRepository } from 'test/repositories/projects-repository'
import type { Project } from '@/@core/domain/projects/entities/project'
import { ProjectStatus } from '@/@core/domain/projects/value-objects/project-status'
import type { User } from '@/@core/domain/users/entities/user'
import { ForbiddenError } from '@/@shared/kernel/errors/forbidden.error'
import { ResourceNotFoundError } from '@/@shared/kernel/errors/resource-not-found.error'
import type { ProjectsRepository } from '../repositories/projects-repository'
import { ArchiveProjectUseCase } from './archive-project'

let projectsRepository: ProjectsRepository
let author: User
let project: Project
let sut: ArchiveProjectUseCase

describe('archive project use case', () => {
  beforeEach(async () => {
    projectsRepository = new InMemoryProjectsRepository()
    author = await makeUser()
    project = makeProject({
      authorId: author.id,
      status: ProjectStatus.PUBLISHED,
    })

    await projectsRepository.save(project)

    sut = new ArchiveProjectUseCase(projectsRepository)
  })

  it('should be able to archive a project', async () => {
    const response = await sut.execute({
      studentId: author.id.toString(),
      projectId: project.id.toString(),
    })

    expect(response.isRight()).toBe(true)
    expect(
      (await projectsRepository.findById(project.id.toString()))?.status,
    ).toBe(ProjectStatus.ARCHIVED)
  })

  it('should not be able to archive a project that does not exist', async () => {
    const response = await sut.execute({
      studentId: author.id.toString(),
      projectId: 'invalid-id',
    })

    expect(response.isLeft()).toBe(true)
    expect(response.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('should not be able to archive a project from another student', async () => {
    const response = await sut.execute({
      studentId: 'another-student-id',
      projectId: project.id.toString(),
    })

    expect(response.isLeft()).toBe(true)
    expect(response.value).toBeInstanceOf(ForbiddenError)
    expect(
      (await projectsRepository.findById(project.id.toString()))?.status,
    ).toBe(ProjectStatus.PUBLISHED)
  })
})
