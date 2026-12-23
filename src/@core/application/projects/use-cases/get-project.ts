import { Injectable } from '@nestjs/common'
import { ProjectStatus } from '@/@core/domain/projects/value-objects/project-status'
import { type Either, left, right } from '@/@shared/kernel/either'
import { ResourceNotFoundError } from '@/@shared/kernel/errors/resource-not-found.error'
import { CommentsRepository } from '../../interactions/repositories/comments-repository'
import type { ProjectDTO } from '../dtos/project.dto'
import { ProjectsRepository } from '../repositories/projects-repository'

interface GetProjectUseCaseRequest {
  projectId: string
  /** Who is asking. Unpublished projects are only returned to their author. */
  viewerId?: string
}

type GetProjectUseCaseResponse = Either<ResourceNotFoundError, ProjectDTO>

@Injectable()
export class GetProjectUseCase {
  constructor(
    private readonly projectsRepository: ProjectsRepository,
    private readonly commentsRepository: CommentsRepository,
  ) {}

  async execute({
    projectId,
    viewerId,
  }: GetProjectUseCaseRequest): Promise<GetProjectUseCaseResponse> {
    const projectDTO =
      await this.projectsRepository.findByIdWithDetails(projectId)

    if (!projectDTO) {
      return left(new ResourceNotFoundError('Project not found.'))
    }

    const isPublished = projectDTO.status === ProjectStatus.PUBLISHED

    if (!isPublished && projectDTO.authorId !== viewerId) {
      return left(new ResourceNotFoundError('Project not found.')) // Security: don't reveal existence
    }

    const comments =
      await this.commentsRepository.findManyByProjectIdWithAuthors(projectId)

    projectDTO.comments = comments

    return right(projectDTO)
  }
}
