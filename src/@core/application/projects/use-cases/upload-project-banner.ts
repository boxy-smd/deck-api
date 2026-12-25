import { extname } from 'node:path'
import { Injectable } from '@nestjs/common'
import { type Either, left, right } from '@/@shared/kernel/either'
import { ForbiddenError } from '@/@shared/kernel/errors/forbidden.error'
import { ResourceNotFoundError } from '@/@shared/kernel/errors/resource-not-found.error'
import { StorageUploader } from '../../users/storage/uploader'
import { ProjectsRepository } from '../repositories/projects-repository'

interface UploadProjectBannerUseCaseRequest {
  studentId: string
  projectId: string
  filename: string
  image: Buffer
}

type UploadProjectBannerUseCaseResponse = Either<
  ForbiddenError | ResourceNotFoundError,
  void
>

@Injectable()
export class UploadProjectBannerUseCase {
  constructor(
    private readonly projectsRepository: ProjectsRepository,
    private readonly bannersUploader: StorageUploader,
  ) {}

  async execute({
    filename,
    image,
    projectId,
    studentId,
  }: UploadProjectBannerUseCaseRequest): Promise<UploadProjectBannerUseCaseResponse> {
    const project = await this.projectsRepository.findById(projectId)

    if (!project) {
      return left(new ResourceNotFoundError('Project not found.'))
    }

    if (project.authorId.toString() !== studentId) {
      return left(
        new ForbiddenError(
          'Você não tem permissão para alterar o banner deste projeto.',
        ),
      )
    }

    const extension = extname(filename)
    const path = `banners/${projectId}${extension}`

    const { downloadUrl } = await this.bannersUploader.upload(image, path)

    // O arquivo é sobrescrito sempre no mesmo caminho, então a URL pública
    // não muda entre uploads. O parâmetro de versão evita que navegador/CDN
    // continuem exibindo a capa antiga em cache.
    const versionedUrl = new URL(downloadUrl)
    versionedUrl.searchParams.set('v', Date.now().toString())

    project.editInfo({
      bannerUrl: versionedUrl.toString(),
    })

    await this.projectsRepository.save(project)

    return right(undefined)
  }
}
