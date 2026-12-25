import { type INestApplication } from '@nestjs/common'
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
import { seedCommonData } from './helpers/fixtures.helper'
import { createTestApp } from './setup-e2e'

/**
 * Projects E2E Tests - Simplified
 *
 * Only tests critical happy paths.
 * Validation and business logic are covered by unit/integration tests.
 */
describe('Projects E2E', () => {
  let app: INestApplication
  let db: ReturnType<typeof getDrizzleInstance>
  let authToken: string
  let seed: Awaited<ReturnType<typeof seedCommonData>>
  let uploadSpy: ReturnType<typeof vi.spyOn>

  beforeAll(async () => {
    app = await createTestApp()
    db = getDrizzleInstance(app)
    const storageUploader = app.get(StorageUploader)
    uploadSpy = vi.spyOn(storageUploader, 'upload').mockResolvedValue({
      downloadUrl: 'https://cdn.example.com/rich-text/test.png',
    })
  })

  afterAll(async () => {
    uploadSpy.mockRestore()
    await app.close()
  })

  beforeEach(async () => {
    await clearDatabase(db)
    seed = await seedCommonData(db)

    // Register and authenticate student
    await request(app.getHttpServer()).post('/students').send({
      name: 'Autor Teste',
      username: 'autorteste',
      email: 'autor@alu.ufc.br',
      password: 'senha123',
      semester: 3,
      trailsIds: [],
    })

    const loginResponse = await request(app.getHttpServer())
      .post('/sessions')
      .send({
        email: 'autor@alu.ufc.br',
        password: 'senha123',
      })

    authToken = loginResponse.body.token
  })

  it('should create a new project (happy path)', async () => {
    const response = await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Meu Projeto Incrível',
        description: 'Descrição do projeto',
        content: 'Conteúdo detalhado do projeto',
        semester: 5,
        publishedYear: 2024,
      })
      .expect(201)

    expect(response.body).toHaveProperty('project_id')
    expect(response.body.project_id).toBeDefined()
  })

  it('should list all projects (happy path)', async () => {
    // Create 2 projects
    await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Projeto 1',
        description: 'Descrição 1',
        publishedYear: 2024,
        semester: 1,
      })
      .expect(201)

    await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Projeto 2',
        description: 'Descrição 2',
        publishedYear: 2024,
        semester: 2,
      })
      .expect(201)

    // List projects
    const response = await request(app.getHttpServer())
      .get('/posts')
      .expect(200)

    expect(response.body).toHaveProperty('posts')
    expect(Array.isArray(response.body.posts)).toBe(true)
  })

  it('should get project by ID (happy path)', async () => {
    // Create project
    const createResponse = await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Projeto para Buscar',
        description: 'Descrição',
        content: 'Conteúdo',
        publishedYear: 2024,
        semester: 1,
      })
      .expect(201)

    const projectId = createResponse.body.project_id

    // Get project
    const response = await request(app.getHttpServer())
      .get(`/projects/${projectId}`)
      .expect(200)

    expect(response.body).toHaveProperty('id')
    expect(response.body.title).toBe('Projeto para Buscar')
    expect(response.body.description).toBe('Descrição')
  })

  describe('search filters', () => {
    async function search(query: Record<string, string | string[]>) {
      const response = await request(app.getHttpServer())
        .get('/posts/search')
        .query(query)
        .expect(200)

      return response.body.posts
        .map((post: { title: string }) => post.title)
        .sort()
    }

    beforeEach(async () => {
      const [design, audiovisual] = seed.trails
      const [programming, interfaces] = seed.subjects
      const posts = [
        ['Jogo A', 3, 2026, design.id, programming.id],
        ['Jogo B', 5, 2025, audiovisual.id, interfaces.id],
        ['Site C', 3, 2024, design.id, programming.id],
      ]

      for (const [
        title,
        semester,
        publishedYear,
        trailId,
        subjectId,
      ] of posts) {
        await request(app.getHttpServer())
          .post('/projects')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            title,
            description: 'Descrição',
            semester,
            publishedYear,
            trailsIds: [trailId],
            subjectId,
          })
          .expect(201)
      }
    })

    it('should filter by one trail', async () => {
      const [design] = seed.trails

      expect(await search({ trailsIds: design.id })).toEqual([
        'Jogo A',
        'Site C',
      ])
    })

    it('should return projects from any of the selected trails', async () => {
      const [design, audiovisual, systems] = seed.trails

      expect(await search({ trailsIds: [audiovisual.id, systems.id] })).toEqual(
        ['Jogo B'],
      )
      expect(await search({ trailsIds: [design.id, audiovisual.id] })).toEqual([
        'Jogo A',
        'Jogo B',
        'Site C',
      ])
    })

    it('should combine the title with the other filters', async () => {
      const [design] = seed.trails
      const [, interfaces] = seed.subjects

      expect(await search({ title: 'jogo' })).toEqual(['Jogo A', 'Jogo B'])
      expect(await search({ title: 'jogo', semester: '3' })).toEqual(['Jogo A'])
      expect(await search({ title: 'jogo', publishedYear: '2025' })).toEqual([
        'Jogo B',
      ])
      expect(await search({ title: 'jogo', subjectId: interfaces.id })).toEqual(
        ['Jogo B'],
      )
      expect(await search({ title: 'jogo', trailsIds: design.id })).toEqual([
        'Jogo A',
      ])
      expect(await search({ title: 'site', semester: '5' })).toEqual([])
    })

    it.each([
      { trailsIds: 'design' },
      { subjectId: 'programacao' },
      { semester: 'abc' },
    ])('should respond 400 to the invalid filter %o', async query => {
      await request(app.getHttpServer())
        .get('/posts/search')
        .query(query)
        .expect(400)
    })
  })

  it('should upload rich text image when authenticated', async () => {
    const response = await request(app.getHttpServer())
      .post('/projects/rich-text-images')
      .set('Authorization', `Bearer ${authToken}`)
      .attach('file', Buffer.from('fake-image-content'), 'editor-image.png')
      .expect(201)

    expect(response.body).toEqual({
      url: 'https://cdn.example.com/rich-text/test.png',
    })
    expect(uploadSpy).toHaveBeenCalledTimes(1)
  })

  it('should return 401 when uploading rich text image without token', async () => {
    await request(app.getHttpServer())
      .post('/projects/rich-text-images')
      .attach('file', Buffer.from('fake-image-content'), 'editor-image.png')
      .expect(401)
  })
})
