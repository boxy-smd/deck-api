import { type INestApplication } from '@nestjs/common'
import { eq } from 'drizzle-orm'
import request from 'supertest'
import {
  DANGEROUS_HTML,
  EDITOR_CONTENT,
  MALICIOUS_CONTENT,
  normalizeHtml,
} from 'test/fixtures/editor-content'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { projects } from '@/@infra/database/drizzle/schema'
import { clearDatabase } from './database-utils'
import { getDrizzleInstance } from './helpers/drizzle.helper'
import { createTestApp } from './setup-e2e'

const ROUTES = ['/projects/drafts', '/projects']

/**
 * Content Sanitization E2E Tests
 *
 * The content is HTML written by students and displayed to everyone, so the
 * API only stores what the editor can produce.
 */
describe('Content Sanitization E2E', () => {
  let app: INestApplication
  let db: ReturnType<typeof getDrizzleInstance>
  let token: string

  async function send(route: string, content?: string, draftId?: string) {
    const response = await request(app.getHttpServer())
      .post(route)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Projeto com HTML',
        description: 'Descrição',
        content,
        publishedYear: 2024,
        semester: 3,
        draftId,
      })
      .expect(201)

    return response.body.project_id as string
  }

  async function readContent(projectId: string) {
    const response = await request(app.getHttpServer())
      .get(`/projects/${projectId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200)

    return response.body.content as string
  }

  beforeAll(async () => {
    app = await createTestApp()
    db = getDrizzleInstance(app)
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(async () => {
    await clearDatabase(db)

    const credentials = { email: 'autor@alu.ufc.br', password: 'senha123' }

    await request(app.getHttpServer())
      .post('/students')
      .send({
        ...credentials,
        name: 'Autor Teste',
        username: 'autorteste',
        semester: 3,
        trailsIds: [],
      })
      .expect(201)

    const response = await request(app.getHttpServer())
      .post('/sessions')
      .send(credentials)
      .expect(200)

    token = response.body.token
  })

  it.each(ROUTES)('should clean malicious HTML sent to %s', async route => {
    const content = await readContent(await send(route, MALICIOUS_CONTENT))

    expect(content).not.toMatch(DANGEROUS_HTML)
    expect(content).toContain('<p>Texto seguro</p>')
  })

  it.each(ROUTES)('should clean a draft updated through %s', async route => {
    const draftId = await send('/projects/drafts', '<p>Primeira versão</p>')

    await send(route, MALICIOUS_CONTENT, draftId)

    const content = await readContent(draftId)
    expect(content).not.toMatch(DANGEROUS_HTML)
    expect(content).toContain('<p>Texto seguro</p>')
  })

  it.each([
    ['without new content', undefined],
    ['with content that is only a script', '<script>alert(1)</script>'],
  ])('should clean an old draft published %s', async (_, content) => {
    const draftId = await send('/projects/drafts', '<p>Rascunho</p>')
    await db
      .update(projects)
      .set({ content: MALICIOUS_CONTENT })
      .where(eq(projects.id, draftId))

    await send('/projects', content, draftId)

    expect(await readContent(draftId)).not.toMatch(DANGEROUS_HTML)
  })

  it.each(ROUTES)('should keep the editor content sent to %s', async route => {
    const content = await readContent(await send(route, EDITOR_CONTENT))

    expect(normalizeHtml(content)).toBe(normalizeHtml(EDITOR_CONTENT))
  })
})
