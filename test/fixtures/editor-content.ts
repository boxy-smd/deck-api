import { load } from 'cheerio'

/** Output of `editor.getHTML()` in deck-web with every block and mark in use. */
export const EDITOR_CONTENT = `<h1>Título 1</h1><h2 style="text-align: center;">Título 2</h2><h3 style="text-align: right;">Título 3</h3><p style="text-align: left;">Esquerda</p><p style="text-align: center;">Centro</p><p style="text-align: right;">Direita</p><p style="text-align: justify;">Justificado</p><p><strong>negrito</strong> <em>itálico</em> <u>sublinhado</u> <s>riscado</s> <code>código</code><br>1 &lt; 2 &amp;&amp; "aspas" &gt; 'x' &nbsp; ção 🎮</p><p><a target="_blank" rel="noopener noreferrer nofollow" href="https://exemplo.com/a?b=1&amp;c=2">site</a> <a target="_blank" rel="noopener noreferrer nofollow" href="mailto:contato@exemplo.com">e-mail</a> <a target="_blank" rel="noopener noreferrer nofollow" href="https://exemplo.com"><strong><em>tudo</em></strong></a></p><ul><li><p>um</p><ul><li><p>aninhado</p></li></ul></li></ul><ol start="3"><li><p>três</p></li></ol><ul data-type="taskList"><li data-checked="true" data-type="taskItem"><label><input type="checkbox" checked="checked"><span></span></label><div><p>feito</p></div></li><li data-checked="false" data-type="taskItem"><label><input type="checkbox"><span></span></label><div><p>a fazer</p><ul data-type="taskList"><li data-checked="true" data-type="taskItem"><label><input type="checkbox" checked="checked"><span></span></label><div><p>sub</p></div></li></ul></div></li></ul><blockquote><p>citação</p></blockquote><pre><code class="language-javascript">if (a &lt; b &amp;&amp; c) {
  alert("&lt;script&gt;")
}</code></pre><pre><code>sem linguagem</code></pre><hr><img src="https://project.supabase.co/storage/v1/object/public/uploads/pic.png" alt="Tela &quot;inicial&quot; &amp; menu" title="Tela" data-width="33%" data-align="left" style="display: block; max-width: 100%; height: auto; width: 33%; margin: 0.75rem auto 0.75rem 0px;"><img src="https://project.supabase.co/storage/v1/object/public/uploads/pic.png" alt="Tela &quot;inicial&quot; &amp; menu" title="Tela" data-width="66%" data-align="center" style="display: block; max-width: 100%; height: auto; width: 66%; margin: 0.75rem auto;"><img src="https://project.supabase.co/storage/v1/object/public/uploads/pic.png" alt="Tela &quot;inicial&quot; &amp; menu" title="Tela" data-width="100%" data-align="right" style="display: block; max-width: 100%; height: auto; width: 100%; margin: 0.75rem 0px 0.75rem auto;"><img src="https://project.supabase.co/storage/v1/object/public/uploads/pic.png" alt="Tela &quot;inicial&quot; &amp; menu" title="Tela" data-width="47%" data-align="center" style="display: block; max-width: 100%; height: auto; width: 47%; margin: 0.75rem auto;"><table style="min-width: 205px;"><colgroup><col style="width: 180px;"><col style="min-width: 25px;"></colgroup><tbody><tr><th colspan="1" rowspan="1" colwidth="180"><p>A</p></th><th colspan="1" rowspan="1"><p>B</p></th></tr><tr><td colspan="2" rowspan="1" colwidth="180,0"><p>junto</p></td></tr><tr><td colspan="1" rowspan="1" colwidth="180"><p>c</p></td><td colspan="1" rowspan="1"><p>d</p></td></tr></tbody></table><div data-youtube-video=""><iframe width="640" height="480" allowfullscreen="true" autoplay="false" disablekbcontrols="false" enableiframeapi="false" endtime="0" ivloadpolicy="0" loop="false" modestbranding="false" origin="" playlist="" rel="1" src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?controls=0&amp;start=15&amp;rel=1" start="15"></iframe></div><p></p>`

/** Payloads that must never come back from the API. */
export const MALICIOUS_CONTENT = [
  '<p onclick="alert(1)">Texto seguro</p>',
  '<script>alert(1)</script>',
  '<img src="https://example.com/a.png" onerror="alert(1)">',
  '<a href="javascript:alert(1)">link</a>',
  '<a href="JaVa&#10;Script:alert(1)">link</a>',
  '<svg onload="alert(1)"><a xlink:href="javascript:alert(1)">svg</a></svg>',
  '<iframe srcdoc="&lt;script&gt;alert(1)&lt;/script&gt;"></iframe>',
  '<iframe src="https://evil.example/login"></iframe>',
  '<p style="position:fixed;inset:0">Cobertura</p>',
].join('')

export const DANGEROUS_HTML =
  /<script|<svg|srcdoc|evil\.example|position:|javascript:|\son\w+=/i

/**
 * Same elements, attributes and texts. Only the spacing inside `style` and the
 * way void tags are closed may differ.
 */
export function normalizeHtml(html: string): string {
  const $ = load(html, null, false)

  $('[style]').each((_, element) => {
    const declarations = ($(element).attr('style') ?? '')
      .split(';')
      .map(declaration => declaration.replace(/\s*:\s*/, ':').trim())
      .filter(Boolean)

    $(element).attr('style', declarations.join(';'))
  })

  return $.html()
}
