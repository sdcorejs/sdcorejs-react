import { afterEach, expect, it, vi } from 'vitest';
import { sdSanitizeEditorHtml as clean } from '../index.js';

afterEach(() => void vi.unstubAllGlobals());

it('returns clean editor output unchanged', () => {
  for (const html of [
    '<p style="text-align:center">Xin <strong>chào</strong> &amp; tạm biệt</p>',
    '<ol type="a" start="3" reversed=""><li>Một</li></ol>',
    '<figure class="image"><img src="/a.png" srcset="/a.png 1x, /b.png 2x" sizes="100vw" loading="lazy" alt=""></figure>',
    '<p><a href="mailto:a@example.com">Thư</a> <a href="#top">Đầu trang</a></p>',
    '<p><span class="mention" contenteditable="false" data-id="7">@An</span></p>',
    '<table><tbody><tr><td colspan="2">1</td></tr></tbody></table>',
  ])
    expect(clean(html)).toBe(html);
  for (const empty of [null, undefined, '']) expect(clean(empty)).toBe('');
});

it.each([
  ['<p>a<script>alert(1)</script></p>', '<p>a</p>'],
  ['<img src="x" onerror="alert(1)">', '<img src="x">'],
  ['<a href="javascript:alert(1)">x</a>', '<a>x</a>'],
  ['<a href=" java\nscript:alert(1)">x</a>', '<a>x</a>'],
  ['<img src="data:text/html,x">', '<img>'],
  ['<img src="data:image/png;base64,AA">', '<img src="data:image/png;base64,AA">'],
  ['<img srcset="/a.png 1x, javascript:alert(1) 2x">', '<img>'],
  ['<img srcset="data:image/png;base64,A,B 1x">', '<img srcset="data:image/png;base64,A,B 1x">'],
  ['<iframe srcdoc="<b>x</b>"></iframe>a<!--c-->', 'a'],
  ['<section><h2>T</h2></section>', '<h2>T</h2>'],
  ['<svg><a xlink:href="javascript:1"><text>x</text></a></svg>', 'x'],
  ['<svg><use href="data:image/svg+xml,x"></use></svg>', ''],
  [
    '<math><mtext><table><mglyph><style><img src=x onerror=alert(1)></style></mglyph></table></mtext></math>',
    '<table></table>',
  ],
  // The parser reads noscript as text while scripts run, so the image is real and loses its handler.
  ['<noscript><p title="</noscript><img src=x onerror=alert(1)>"></noscript>b', '<img src="x">"&gt;b'],
  ['<p contenteditable="true" formaction="x">a</p>', '<p>a</p>'],
  ['<body onload="alert(1)"><p>a</p></body>', '<p>a</p>'],
  ['<style>p{}</style><p>a</p>', '<p>a</p>'],
])('cleans %s', (html, expected) => {
  const output = clean(html);
  expect(output).toBe(expected);
  expect(clean(output)).toBe(output);
});

it('removes a form whose controls replace its own properties', () => {
  expect(clean('<form><input name="localName"><input name="remove"></form><p>a</p>')).toBe('<p>a</p>');
  expect(clean('<div><form id="f"><input name="attributes"></form></div>')).toBe('<div></div>');
  expect(clean('<img name="body" src="/a.png" onload="x"><p>a</p>')).toBe('<img src="/a.png"><p>a</p>');
});

it('escapes everything without a document', () => {
  vi.stubGlobal('document', undefined);
  expect(clean(`<b title='1'>a & "b"</b>`)).toBe(
    '&lt;b title=&#39;1&#39;&gt;a &amp; &quot;b&quot;&lt;/b&gt;',
  );
});
