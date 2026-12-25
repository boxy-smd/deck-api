import { makeProject } from 'test/factories/make-project'
import { InMemoryProjectsRepository } from 'test/repositories/projects-repository'
import type { Project } from '@/@core/domain/projects/entities/project'
import { ForbiddenError } from '@/@shared/kernel/errors/forbidden.error'
import { ResourceNotFoundError } from '@/@shared/kernel/errors/resource-not-found.error'
import type { ProjectsRepository } from '../repositories/projects-repository'
import { UploadProjectBannerUseCase } from './upload-project-banner'

const downloadUrl = 'https://cdn.example.com/banner.png'
const file = { filename: 'banner.png', image: Buffer.from('image') }

let projectsRepository: ProjectsRepository
let project: Project

const upload = vi.fn()

let sut: UploadProjectBannerUseCase

describe('upload project banner use case', () => {
  beforeEach(async () => {
    upload.mockReset().mockResolvedValue({ downloadUrl })

    projectsRepository = new InMemoryProjectsRepository()
    project = makeProject()
    await projectsRepository.create(project)

    sut = new UploadProjectBannerUseCase(projectsRepository, { upload })
  })

  it('should be able to change the banner of your own project', async () => {
    const result = await sut.execute({
      ...file,
      studentId: project.authorId.toString(),
      projectId: project.id.toString(),
    })

    expect(result.isRight()).toBe(true)
    // A URL ganha uma versão (?v=) para não exibir a imagem antiga em cache.
    const url = new URL(project.bannerUrl ?? '')
    expect(url.origin + url.pathname).toBe(downloadUrl)
    expect(url.searchParams.get('v')).toMatch(/^\d+$/)
  })

  it('should not be able to change the banner of a project from another student', async () => {
    const previousUrl = project.bannerUrl

    const result = await sut.execute({
      ...file,
      studentId: 'another-student-id',
      projectId: project.id.toString(),
    })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ForbiddenError)
    expect(upload).not.toHaveBeenCalled()
    expect(project.bannerUrl).toBe(previousUrl)
  })

  it('should not be able to change the banner of a non existing project', async () => {
    const result = await sut.execute({
      ...file,
      studentId: project.authorId.toString(),
      projectId: 'non-existing-project-id',
    })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
