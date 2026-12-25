import { makeProject } from 'test/factories/make-project'
import { makeTrail } from 'test/factories/make-trail'
import { makeUser } from 'test/factories/make-user'
import { InMemoryProjectsRepository } from 'test/repositories/projects-repository'
import { InMemorySubjectsRepository } from 'test/repositories/subjects-repository'
import { InMemoryTrailsRepository } from 'test/repositories/trails-repository'
import { InMemoryUsersRepository } from 'test/repositories/users-repository'
import type { UsersRepository } from '@/@core/application/users/repositories/users-repository'
import type { User } from '@/@core/domain/users/entities/user'
import type { SubjectsRepository } from '../../subjects/repositories/subjects-repository'
import type { TrailsRepository } from '../../trails/repositories/trails-repository'
import type { ProjectsRepository } from '../repositories/projects-repository'
import { SearchProjectsUseCase } from './search-projects'

let projectsRepository: ProjectsRepository
let usersRepository: UsersRepository
let subjectsRepository: SubjectsRepository
let trailsRepository: TrailsRepository
let author: User
let sut: SearchProjectsUseCase

describe('search projects use case', () => {
  beforeEach(async () => {
    usersRepository = new InMemoryUsersRepository()
    subjectsRepository = new InMemorySubjectsRepository()
    trailsRepository = new InMemoryTrailsRepository()

    projectsRepository = new InMemoryProjectsRepository(
      usersRepository,
      subjectsRepository,
      trailsRepository,
    )

    author = await makeUser()
    await usersRepository.create(author)

    sut = new SearchProjectsUseCase(projectsRepository)
  })

  it('should be able to search projects by title', async () => {
    const project1 = makeProject({
      title: 'React Project',
      authorId: author.id,
    })
    project1.post()

    const project2 = makeProject({
      title: 'Vue Project',
      authorId: author.id,
    })
    project2.post()

    const project3 = makeProject({
      title: 'Angular Project',
      authorId: author.id,
    })
    project3.post()

    await projectsRepository.create(project1)
    await projectsRepository.create(project2)
    await projectsRepository.create(project3)

    const result = await sut.execute({
      title: 'React',
    })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.items).toHaveLength(1)
      expect(result.value.items[0].title).toContain('React')
      expect(result.value.total).toBe(1)
      expect(result.value.totalPages).toBe(1)
    }
  })

  it('should be able to filter projects by year and semester', async () => {
    const project1 = makeProject({
      publishedYear: 2024,
      semester: 1,
      authorId: author.id,
    })
    project1.post()

    const project2 = makeProject({
      publishedYear: 2024,
      semester: 2,
      authorId: author.id,
    })
    project2.post()

    const project3 = makeProject({
      publishedYear: 2023,
      semester: 1,
      authorId: author.id,
    })
    project3.post()

    await projectsRepository.create(project1)
    await projectsRepository.create(project2)
    await projectsRepository.create(project3)

    const result = await sut.execute({
      publishedYear: 2024,
      semester: 1,
    })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.items).toHaveLength(1)
      expect(result.value.items[0].publishedYear).toBe(2024)
      expect(result.value.items[0].semester).toBe(1)
    }
  })

  it('should only return projects that match every filter', async () => {
    const trail = makeTrail()
    const filters = {
      title: 'Jogo',
      semester: 3,
      publishedYear: 2026,
      trails: new Set([trail.id]),
    }
    const variations = [
      {},
      { title: 'Site' },
      { semester: 4 },
      { publishedYear: 2025 },
      { trails: new Set([makeTrail().id]) },
    ]

    for (const variation of variations) {
      const project = makeProject({
        ...filters,
        ...variation,
        authorId: author.id,
      })
      project.post()
      await projectsRepository.create(project)
    }

    const result = await sut.execute({
      title: 'jogo',
      semester: 3,
      publishedYear: 2026,
      trailsIds: [trail.id.toString()],
    })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.total).toBe(1)
      expect(result.value.items[0]).toMatchObject({
        title: 'Jogo',
        semester: 3,
        publishedYear: 2026,
      })
    }
  })

  it('should return paginated results', async () => {
    for (let i = 0; i < 25; i++) {
      const project = makeProject({
        title: `Project ${i}`,
        authorId: author.id,
      })
      project.post()
      await projectsRepository.create(project)
    }

    const result = await sut.execute({
      page: 1,
      perPage: 10,
    })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.items).toHaveLength(10)
      expect(result.value.total).toBe(25)
      expect(result.value.totalPages).toBe(3)
      expect(result.value.hasNext).toBe(true)
      expect(result.value.hasPrevious).toBe(false)
    }
  })

  it('should return all projects when no filters are provided', async () => {
    const project1 = makeProject({ authorId: author.id })
    project1.post()
    const project2 = makeProject({ authorId: author.id })
    project2.post()
    const project3 = makeProject({ authorId: author.id })
    project3.post()
    const draft = makeProject({ authorId: author.id })

    await projectsRepository.create(project1)
    await projectsRepository.create(project2)
    await projectsRepository.create(project3)
    await projectsRepository.create(draft)

    const result = await sut.execute({})

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.items).toHaveLength(3)
      expect(result.value.total).toBe(3)
      expect(result.value.page).toBe(1)
      expect(result.value.perPage).toBe(20)
    }
  })
})
