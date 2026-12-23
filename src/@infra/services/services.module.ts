import { Module } from '@nestjs/common'
import { EmailService } from '@/@core/application/services/email-service'
import { EnvModule } from '../config/env/env.module'
import { EnvService } from '../config/env/env.service'
import { createEmailService } from './email/create-email-service'

@Module({
  imports: [EnvModule],
  providers: [
    {
      provide: EmailService,
      inject: [EnvService],
      useFactory: createEmailService,
    },
  ],
  exports: [EmailService],
})
export class ServicesModule {}
