import { Injectable } from '@nestjs/common'
import { AppLinks } from '@/@core/application/services/app-links'
import { EnvService } from '@/@infra/config/env/env.service'

@Injectable()
export class EnvAppLinks implements AppLinks {
  constructor(private readonly env: EnvService) {}

  passwordReset(token: string): string {
    const url = new URL('/reset-password', this.env.get('FRONTEND_URL'))
    url.searchParams.set('token', token)
    return url.toString()
  }
}
