import { ApiProperty } from '@nestjs/swagger'
import { IsNotEmpty, IsString, MinLength } from 'class-validator'

export class ResetPasswordDto {
  @ApiProperty({
    description: 'Token de recuperação de senha recebido por email',
    example: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
  })
  @IsString({ message: 'O token é obrigatório.' })
  @IsNotEmpty({ message: 'O token é obrigatório.' })
  token: string

  @ApiProperty({
    description: 'Nova senha do usuário',
    example: 'newpassword123',
    minLength: 6,
  })
  @IsString({ message: 'A nova senha é obrigatória.' })
  @IsNotEmpty({ message: 'A nova senha é obrigatória.' })
  @MinLength(6, { message: 'A senha deve ter no mínimo 6 caracteres.' })
  newPassword: string
}
