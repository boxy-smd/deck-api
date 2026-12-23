import {
  DANGEROUS_HTML,
  EDITOR_CONTENT,
  MALICIOUS_CONTENT,
  normalizeHtml,
} from 'test/fixtures/editor-content'
import { sanitizeContent } from './sanitize-content'

describe('sanitize content', () => {
  it('should keep everything the editor produces', () => {
    const sanitized = sanitizeContent(EDITOR_CONTENT)

    expect(normalizeHtml(sanitized)).toBe(normalizeHtml(EDITOR_CONTENT))
  })

  it('should not change content that is already clean', () => {
    const sanitized = sanitizeContent(EDITOR_CONTENT)

    expect(sanitizeContent(sanitized)).toBe(sanitized)
  })

  it('should remove scripts, event handlers and dangerous links', () => {
    const sanitized = sanitizeContent(MALICIOUS_CONTENT)

    expect(MALICIOUS_CONTENT).toMatch(DANGEROUS_HTML)
    expect(sanitized).not.toMatch(DANGEROUS_HTML)
    expect(sanitized).toContain('<p>Texto seguro</p>')
    expect(sanitized).toContain('<img src="https://example.com/a.png" />')
    expect(sanitized).toContain('<a>link</a>')
  })

  it.each([
    '<iframe src="https://www.youtube.com.evil.example/embed/x"></iframe>',
    '<iframe src="javascript:alert(1)"></iframe>',
    '<iframe src="/local"></iframe>',
    '<input type="password">',
    '<input>',
    '<form action="https://evil.example"></form>',
    '<style>p { display: none }</style>',
  ])('should drop %s', html => {
    expect(sanitizeContent(html)).toBe('')
  })

  it('should keep plain text', () => {
    expect(sanitizeContent('Texto simples, 1 &lt; 2')).toBe(
      'Texto simples, 1 &lt; 2',
    )
  })
})
