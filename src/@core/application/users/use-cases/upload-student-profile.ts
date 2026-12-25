import { extname } from 'node:path'
import { Injectable } from '@nestjs/common'
import { UsersRepository } from '@/@core/application/users/repositories/users-repository'
import { type Either, left, right } from '@/@shared/kernel/either'
import { ForbiddenError } from '@/@shared/kernel/errors/forbidden.error'
import { ResourceNotFoundError } from '@/@shared/kernel/errors/resource-not-found.error'
import { StorageUploader } from '../storage/uploader'

interface UploadStudentProfileUseCaseRequest {
  studentId: string
  username: string
  filename: string
  image: Buffer
}

type UploadStudentProfileUseCaseResponse = Either<
  ForbiddenError | ResourceNotFoundError,
  void
>

@Injectable()
export class UploadStudentProfileUseCase {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly profilesUploader: StorageUploader,
  ) {}

  async execute({
    filename,
    image,
    studentId,
    username,
  }: UploadStudentProfileUseCaseRequest): Promise<UploadStudentProfileUseCaseResponse> {
    const student = await this.usersRepository.findByUsername(username)

    if (!student) {
      return left(new ResourceNotFoundError('Student not found.'))
    }

    if (student.id.toString() !== studentId) {
      return left(
        new ForbiddenError(
          'Você não tem permissão para alterar a foto deste perfil.',
        ),
      )
    }

    const extension = extname(filename)
    const path = `profiles/${student.id.toString()}${extension}`

    const { downloadUrl } = await this.profilesUploader.upload(image, path)

    // O caminho é sempre o mesmo, então a versão na URL evita exibir a foto
    // antiga em cache.
    const versionedUrl = new URL(downloadUrl)
    versionedUrl.searchParams.set('v', Date.now().toString())

    student.changeProfilePicture(versionedUrl.toString())

    await this.usersRepository.save(student)

    return right(undefined)
  }
}
