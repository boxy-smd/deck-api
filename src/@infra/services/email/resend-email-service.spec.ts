import { ResendEmailService } from './resend-email-service'

const email = {
  to: 'joao@alu.ufc.br',
  subject: 'Assunto',
  text: 'Texto',
  html: '<p>Texto</p>',
}

const config = { apiKey: 'test-key', from: 'Deck <no-reply@deck.test>' }

describe('ResendEmailService', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('should post the email to Resend', async () => {
    fetchMock.mockResolvedValue(new Response('{"id":"1"}', { status: 200 }))

    await new ResendEmailService(config).send(email)

    const [url, init] = fetchMock.mock.calls[0]
    const headers = new Headers(init?.headers)

    expect(url).toBe('https://api.resend.com/emails')
    expect(init?.method).toBe('POST')
    expect(headers.get('authorization')).toBe('Bearer test-key')
    expect(headers.get('user-agent')).toBeTruthy()
    expect(JSON.parse(String(init?.body))).toEqual({
      from: config.from,
      to: [email.to],
      subject: email.subject,
      text: email.text,
      html: email.html,
    })
  })

  it('should fail when Resend refuses the email', async () => {
    fetchMock.mockResolvedValue(
      new Response('{"message":"domain is not verified"}', { status: 403 }),
    )

    await expect(new ResendEmailService(config).send(email)).rejects.toThrow(
      'Resend answered 403: {"message":"domain is not verified"}',
    )
  })

  it.each([
    { ...config, apiKey: undefined },
    { ...config, from: undefined },
  ])('should fail without calling Resend when not configured', async incomplete => {
    await expect(
      new ResendEmailService(incomplete).send(email),
    ).rejects.toThrow('RESEND_API_KEY and EMAIL_FROM must be set')

    expect(fetchMock).not.toHaveBeenCalled()
  })
})
