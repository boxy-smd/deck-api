import { Injectable } from '@nestjs/common'
import { type Either, left, right } from '@/@shared/kernel/either'
import { ForbiddenError } from '@/@shared/kernel/errors/forbidden.error'
import { ResourceNotFoundError } from '@/@shared/kernel/errors/resource-not-found.error'
import { ProjectsRepository } from '../repositories/projects-repository'

interface ArchiveProjectUseCaseRequest {
  studentId: string
  projectId: string
}

type ArchiveProjectUseCaseResponse = Either<
  ForbiddenError | ResourceNotFoundError,
  void
>

@Injectable()
export class ArchiveProjectUseCase {
  constructor(private projectRepository: ProjectsRepository) {}

  async execute({
    studentId,
    projectId,
  }: ArchiveProjectUseCaseRequest): Promise<ArchiveProjectUseCaseResponse> {
    const project = await this.projectRepository.findById(projectId)

    if (!project) {
      return left(new ResourceNotFoundError('Projeto não encontrado.'))
    }

    if (project.authorId.toString() !== studentId) {
      return left(
        new ForbiddenError('Você não tem permissão para arquivar este projeto.'),
      )
    }

    project.archive()

    await this.projectRepository.save(project)

    return right(undefined)
  }
}
