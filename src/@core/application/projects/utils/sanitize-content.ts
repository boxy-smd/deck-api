import sanitizeHtml from 'sanitize-html'

const TEXT_BLOCKS = ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']

// Written by the TipTap YouTube block. Browsers ignore them.
const YOUTUBE_ATTRIBUTES = [
  'autoplay',
  'cclanguage',
  'ccloadpolicy',
  'disablekbcontrols',
  'enableiframeapi',
  'endtime',
  'interfacelanguage',
  'ivloadpolicy',
  'loop',
  'modestbranding',
  'origin',
  'playlist',
  'progressbarcolor',
  'rel',
  'start',
]

const LENGTH = /^\d+(?:\.\d+)?(?:%|px|r?em)$/
const MARGIN =
  /^(?:auto|\d+(?:\.\d+)?(?:%|px|r?em)?)(?: (?:auto|\d+(?:\.\d+)?(?:%|px|r?em)?)){0,3}$/

/**
 * Everything the deck-web editor (TipTap) can produce, and nothing else.
 * Keep it in sync with `src/lib/sanitize-content.ts` in deck-web.
 */
const EDITOR_HTML: sanitizeHtml.IOptions = {
  allowedTags: [
    ...TEXT_BLOCKS,
    'br',
    'hr',
    'blockquote',
    'pre',
    'code',
    'strong',
    'b',
    'em',
    'i',
    'u',
    's',
    'a',
    'span',
    'ul',
    'ol',
    'li',
    'label',
    'input',
    'div',
    'img',
    'table',
    'colgroup',
    'col',
    'thead',
    'tbody',
    'tr',
    'th',
    'td',
    'iframe',
  ],
  allowedAttributes: {
    ...Object.fromEntries(TEXT_BLOCKS.map(tag => [tag, ['style']])),
    a: ['href', 'rel', { name: 'target', values: ['_blank'] }],
    ol: ['start', 'type'],
    ul: [{ name: 'data-type', values: ['taskList'] }],
    li: [{ name: 'data-type', values: ['taskItem'] }, 'data-checked'],
    input: [{ name: 'type', values: ['checkbox'] }, 'checked'],
    img: ['src', 'alt', 'title', 'style', 'data-width', 'data-align'],
    table: ['style'],
    col: ['style'],
    th: ['colspan', 'rowspan', 'colwidth'],
    td: ['colspan', 'rowspan', 'colwidth'],
    div: ['data-youtube-video'],
    iframe: [
      'src',
      'width',
      'height',
      'allowfullscreen',
      ...YOUTUBE_ATTRIBUTES,
    ],
  },
  allowedClasses: { code: ['language-*'] },
  allowedStyles: {
    ...Object.fromEntries(
      TEXT_BLOCKS.map(tag => [
        tag,
        { 'text-align': [/^(?:left|center|right|justify)$/] },
      ]),
    ),
    img: {
      display: [/^block$/],
      'max-width': [LENGTH],
      height: [/^auto$/],
      width: [LENGTH],
      margin: [MARGIN],
    },
    table: { width: [LENGTH], 'min-width': [LENGTH] },
    col: { width: [LENGTH], 'min-width': [LENGTH] },
  },
  allowedSchemes: ['http', 'https'],
  allowedSchemesByTag: {
    // The same schemes the TipTap link accepts
    a: [
      'http',
      'https',
      'ftp',
      'ftps',
      'mailto',
      'tel',
      'callto',
      'sms',
      'cid',
      'xmpp',
    ],
  },
  allowedIframeHostnames: ['www.youtube-nocookie.com', 'www.youtube.com'],
  exclusiveFilter: ({ tag, attribs }) =>
    (tag === 'iframe' && !attribs.src) ||
    (tag === 'input' && attribs.type !== 'checkbox'),
}

export function sanitizeContent(content: string): string {
  return sanitizeHtml(content, EDITOR_HTML)
}
