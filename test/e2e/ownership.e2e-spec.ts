import { type INestApplication } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import request from 'supertest'
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { StorageUploader } from '@/@core/application/users/storage/uploader'
import { clearDatabase } from './database-utils'
import { getDrizzleInstance } from './helpers/drizzle.helper'
import { createTestApp } from './setup-e2e'

const DRAFT_TITLE = 'Rascunho reservado'
const POST_TITLE = 'Projeto publicado'
const IMAGE_URL = 'https://cdn.example.com/image.png'

interface Student {
  id: string
  username: string
  token: string
}

/**
 * Ownership E2E Tests
 *
 * Drafts are visible only to their author, and only the owner can replace
 * the images of a profile or project.
 */
describe('Ownership E2E', () => {
  let app: INestApplication
  let db: ReturnType<typeof getDrizzleInstance>
  let uploadSpy: ReturnType<typeof vi.spyOn>

  let owner: Student
  let other: Student
  let draftId: string
  let postId: string

  function get(route: string, token?: string) {
    const req = request(app.getHttpServer()).get(route)
    return token ? req.set('Authorization', `Bearer ${token}`) : req
  }

  function upload(route: string, token?: string) {
    const req = request(app.getHttpServer()).post(route)

    if (token) {
      req.set('Authorization', `Bearer ${token}`)
    }

    return req.attach('file', Buffer.from('fake-image-content'), 'image.png')
  }

  async function createStudent(username: string): Promise<Student> {
    const credentials = {
      email: `${username}@alu.ufc.br`,
      password: 'senha123',
    }

    const registerResponse = await request(app.getHttpServer())
      .post('/students')
      .send({
        ...credentials,
        name: 'Estudante Teste',
        username,
        semester: 3,
        trailsIds: [],
      })
      .expect(201)

    const loginResponse = await request(app.getHttpServer())
      .post('/sessions')
      .send(credentials)
      .expect(200)

    return {
      id: registerResponse.body.user_id,
      username,
      token: loginResponse.body.token,
    }
  }

  async function createProject(route: string, title: string) {
    const response = await request(app.getHttpServer())
      .post(route)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        title,
        description: 'Descrição',
        content: 'Conteúdo',
        publishedYear: 2024,
        semester: 3,
      })
      .expect(201)

    return response.body.project_id as string
  }

  beforeAll(async () => {
    app = await createTestApp()
    db = getDrizzleInstance(app)
    uploadSpy = vi
      .spyOn(app.get(StorageUploader), 'upload')
      .mockResolvedValue({ downloadUrl: IMAGE_URL })
  })

  afterAll(async () => {
    uploadSpy.mockRestore()
    await app.close()
  })

  beforeEach(async () => {
    await clearDatabase(db)
    uploadSpy.mockClear()

    owner = await createStudent('autora')
    other = await createStudent('colega')
    draftId = await createProject('/projects/drafts', DRAFT_TITLE)
    postId = await createProject('/projects', POST_TITLE)
  })

  describe('drafts', () => {
    it('should hide drafts in the profile from visitors and other students', async () => {
      for (const route of [
        `/profiles/${owner.username}`,
        `/students/${owner.id}`,
      ]) {
        for (const token of [undefined, other.token]) {
          const response = await get(route, token).expect(200)

          expect(response.body.drafts).toEqual([])
          expect(response.body.posts).toHaveLength(1)
          expect(response.text).not.toContain(DRAFT_TITLE)
        }
      }
    })

    it('should return the drafts to their author', async () => {
      for (const route of [
        '/students/me',
        `/profiles/${owner.username}`,
        `/students/${owner.id}`,
      ]) {
        const response = await get(route, owner.token).expect(200)

        expect(response.body.drafts).toEqual([
          expect.objectContaining({ id: draftId, title: DRAFT_TITLE }),
        ])
      }
    })

    it('should return the drafts when the author logs in or refreshes the token', async () => {
      const drafts = [expect.objectContaining({ id: draftId })]

      const loginResponse = await request(app.getHttpServer())
        .post('/sessions')
        .send({ email: `${owner.username}@alu.ufc.br`, password: 'senha123' })
        .expect(200)

      expect(loginResponse.body.user.drafts).toEqual(drafts)

      const refreshResponse = await request(app.getHttpServer())
        .patch('/token/refresh')
        .set('Authorization', `Bearer ${owner.token}`)
        .expect(200)

      expect(refreshResponse.body.user.drafts).toEqual(drafts)
    })

    it('should return a draft project only to its author', async () => {
      const route = `/projects/${draftId}`

      for (const token of [undefined, other.token]) {
        const response = await get(route, token).expect(404)

        expect(response.text).not.toContain(DRAFT_TITLE)
      }

      const response = await get(route, owner.token).expect(200)

      expect(response.body).toMatchObject({ id: draftId, title: DRAFT_TITLE })
    })

    it('should make a draft visible to everyone once it is published', async () => {
      await request(app.getHttpServer())
        .post('/projects')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({
          title: DRAFT_TITLE,
          description: 'Descrição',
          publishedYear: 2024,
          semester: 3,
          draftId,
        })
        .expect(201)

      await get(`/projects/${draftId}`).expect(200)
      await get(`/projects/${draftId}`, other.token).expect(200)
    })

    it('should treat an invalid or expired token as a visitor on public routes', async () => {
      const expiredToken = app
        .get(JwtService, { strict: false })
        .sign({ sub: owner.id, role: 'STUDENT' }, { expiresIn: '-1h' })

      for (const token of ['invalid-token', expiredToken]) {
        await get(`/projects/${postId}`, token).expect(200)
        await get(`/projects/${draftId}`, token).expect(404)

        const profile = await get(`/profiles/${owner.username}`, token)

        expect(profile.status).toBe(200)
        expect(profile.body.drafts).toEqual([])

        await get('/students/me', token).expect(401)
      }
    })
  })

  describe('images', () => {
    it('should let only the owner change the profile image', async () => {
      const route = `/profile-images/${owner.username}`

      await upload(route).expect(401)
      await upload(route, other.token).expect(403)

      expect(uploadSpy).not.toHaveBeenCalled()

      const before = await get(`/profiles/${owner.username}`).expect(200)
      expect(before.body.profileUrl).not.toBe(IMAGE_URL)

      await upload(route, owner.token).expect(201)

      const after = await get(`/profiles/${owner.username}`).expect(200)
      expect(after.body.profileUrl).toBe(IMAGE_URL)
    })

    it('should let only the author change the project banner', async () => {
      for (const projectId of [postId, draftId]) {
        const route = `/projects/${projectId}/banner`
        uploadSpy.mockClear()

        await upload(route).expect(401)
        await upload(route, other.token).expect(403)

        expect(uploadSpy).not.toHaveBeenCalled()

        const before = await get(`/projects/${projectId}`, owner.token)
        expect(before.body.bannerUrl).not.toBe(IMAGE_URL)

        await upload(route, owner.token).expect(201)

        const after = await get(`/projects/${projectId}`, owner.token)
        expect(after.body.bannerUrl).toBe(IMAGE_URL)
      }
    })
  })
})
