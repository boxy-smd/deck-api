import { Module } from '@nestjs/common'
import { AppLinks } from '@/@core/application/services/app-links'
import { EmailService } from '@/@core/application/services/email-service'
import { EnvModule } from '../config/env/env.module'
import { EnvService } from '../config/env/env.service'
import { ConsoleEmailService } from './email/console-email-service'
import { SmtpEmailService } from './email/smtp-email-service'
import { EnvAppLinks } from './links/env-app-links'

@Module({
  imports: [EnvModule],
  providers: [
    {
      provide: EmailService,
      inject: [EnvService],
      // Sem SMTP configurado, os e-mails vão para o console (desenvolvimento).
      useFactory: (env: EnvService) =>
        env.get('SMTP_HOST')
          ? new SmtpEmailService(env)
          : new ConsoleEmailService(),
    },
    {
      provide: AppLinks,
      useClass: EnvAppLinks,
    },
  ],
  exports: [EmailService, AppLinks],
})
export class ServicesModule {}
