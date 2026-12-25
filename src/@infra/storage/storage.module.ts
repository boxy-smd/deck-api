import { Module } from '@nestjs/common'
import { StorageUploader } from '@/@core/application/users/storage/uploader'
import { EnvModule } from '../config/env/env.module'
import { EnvService } from '../config/env/env.service'
import { LocalStorageUploader } from './local/storage-uploader'
import { SupabaseStorageUploader } from './supabase/storage-uploader'
import { SupabaseService } from './supabase/supabase.service'

@Module({
  imports: [EnvModule],
  providers: [
    SupabaseService,
    {
      provide: StorageUploader,
      inject: [SupabaseService, EnvService],
      useFactory: (supabase: SupabaseService, config: EnvService) => {
        if (config.get('STORAGE_DRIVER') === 'local') {
          return new LocalStorageUploader(
            `http://localhost:${config.get('PORT')}`,
          )
        }

        return new SupabaseStorageUploader(supabase, config)
      },
    },
  ],
  exports: [StorageUploader],
})
export class StorageModule {}
