import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { LocalStorageUploader } from './storage-uploader'

let directory: string
let sut: LocalStorageUploader

describe('local storage uploader', () => {
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'deck-uploads-'))
    sut = new LocalStorageUploader('http://localhost:3333', directory)
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('should write the file and return its public url', async () => {
    const { downloadUrl } = await sut.upload(
      Buffer.from('image'),
      'profiles/user-1.png',
    )

    expect(downloadUrl).toBe(
      'http://localhost:3333/uploads/profiles/user-1.png',
    )
    expect(
      await readFile(join(directory, 'profiles/user-1.png'), 'utf8'),
    ).toBe('image')
  })

  it('should overwrite an existing file', async () => {
    await sut.upload(Buffer.from('old'), 'profiles/user-1.png')
    await sut.upload(Buffer.from('new'), 'profiles/user-1.png')

    expect(
      await readFile(join(directory, 'profiles/user-1.png'), 'utf8'),
    ).toBe('new')
  })
})
