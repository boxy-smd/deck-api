import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { StorageUploader } from '@/@core/application/users/storage/uploader'

export const LOCAL_UPLOADS_DIR = join(process.cwd(), 'uploads')
export const LOCAL_UPLOADS_ROUTE = '/uploads'

/**
 * Armazenamento em disco para desenvolvimento, sem depender do Supabase.
 * Os arquivos são servidos pela própria API em LOCAL_UPLOADS_ROUTE.
 */
export class LocalStorageUploader implements StorageUploader {
  constructor(
    private readonly baseUrl: string,
    private readonly directory = LOCAL_UPLOADS_DIR,
  ) {}

  async upload(image: Buffer, path: string): Promise<{ downloadUrl: string }> {
    const destination = join(this.directory, path)

    await mkdir(dirname(destination), { recursive: true })
    await writeFile(destination, image)

    return {
      downloadUrl: `${this.baseUrl}${LOCAL_UPLOADS_ROUTE}/${path}`,
    }
  }
}
