import { Injectable } from '@nestjs/common'
import { ProjectsRepository } from '@/@core/application/projects/repositories/projects-repository'
import { UsersRepository } from '@/@core/application/users/repositories/users-repository'
import { type Either, left, right } from '@/@shared/kernel/either'
import { ForbiddenError } from '@/@shared/kernel/errors/forbidden.error'
import { ResourceNotFoundError } from '@/@shared/kernel/errors/resource-not-found.error'
import { CommentsRepository } from '../repositories/comments-repository'

interface DeleteCommentUseCaseRequest {
  authorId: string
  projectId: string
  commentId: string
}

type DeleteCommentUseCaseResponse = Either<
  ForbiddenError | ResourceNotFoundError,
  void
>

@Injectable()
export class DeleteCommentUseCase {
  constructor(
    private readonly commentsRepository: CommentsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly projectsRepository: ProjectsRepository,
  ) {}

  async execute({
    authorId,
    projectId,
    commentId,
  }: DeleteCommentUseCaseRequest): Promise<DeleteCommentUseCaseResponse> {
    if (!authorId) {
      return left(
        new ForbiddenError(
          'Você deve estar logado para deletar um comentário.',
        ),
      )
    }

    const author = await this.usersRepository.findById(authorId)

    if (!author) {
      return left(new ResourceNotFoundError('Autor não encontrado.'))
    }

    const comment = await this.commentsRepository.findById(commentId)

    if (!comment) {
      return left(new ResourceNotFoundError('Comentário não encontrado.'))
    }

    if (comment.projectId.toString() !== projectId) {
      return left(
        new ResourceNotFoundError('Comentário não encontrado neste projeto.'),
      )
    }

    const isCommentAuthor = comment.authorId.toString() === authorId

    if (
      !(isCommentAuthor || (await this.isProjectAuthor(projectId, authorId)))
    ) {
      return left(
        new ForbiddenError(
          'Você não tem permissão para deletar este comentário.',
        ),
      )
    }

    await this.commentsRepository.delete(comment)

    return right(undefined)
  }

  private async isProjectAuthor(
    projectId: string,
    userId: string,
  ): Promise<boolean> {
    const project = await this.projectsRepository.findById(projectId)

    return project?.authorId.toString() === userId
  }
}
