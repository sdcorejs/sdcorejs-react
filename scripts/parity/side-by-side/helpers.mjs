// Functions and formats: run the same calls on both pages and compare every answer.
import { openPair } from './browser.mjs';
import { report } from './report.mjs';

const texts = [
  null,
  undefined,
  '',
  ' ',
  'Nguyễn Văn Đức',
  'ĐƯỜNG Đông Đô',
  'Nguye\u0302\u0303n',
  'İstanbul',
  'a.b*c(d)[e]',
  '😀 Đà 😀 Nẵng',
  'ddddd',
  'Straße',
  '한국어 검색',
  '東京都',
  'A+B=C & <b>',
  '  Trim  me ',
  'e\u0301e\u0301',
  12,
  {},
  [],
];
const terms = [
  'duc',
  'đ',
  'D',
  'dong do',
  '.',
  '*',
  '(d)',
  '[',
  '',
  ' ',
  '\u0301',
  'i',
  'dd',
  '😀',
  'ss',
  '국',
  'e',
  null,
  undefined,
  'nguyen van',
  '+b',
];
const urls = [
  null,
  undefined,
  '',
  ' ',
  '/',
  '/orders/1?tab=a#x',
  'orders',
  '#x',
  '?a=1',
  '//evil.example',
  '/\\evil.example',
  '\\\\evil.example',
  'http://a.example',
  'https://a.example/x?y=1#z',
  'HTTPS://A.EXAMPLE',
  ' https://a.example ',
  'httpfoo',
  'http:',
  'https:/a.example',
  'javascript:alert(1)',
  'JaVaScRiPt:alert(1)',
  'java\nscript:alert(1)',
  '\u0001javascript:alert(1)',
  'vbscript:x',
  'data:text/html,<b>',
  'data:image/png;base64,AAAA',
  'data:image/svg+xml,<svg/>',
  'data:application/pdf;base64,AA',
  'blob:https://a.example/1',
  'mailto:a@a.example',
  'tel:+84901',
  'ftp://a.example',
  'file:///c:/x',
  'https://a.example@evil.example',
  'http://localhost:4200/x',
  'https://a.example:8443/x',
  'https://xn--fsq.example',
  'https://a.example/%2e%2e/b',
  'about:blank',
  'ws://a.example',
  'https://',
  5,
  {},
];
const bases = [
  'https://a.example',
  'https://a.example/app',
  'http://localhost:4200/x',
  '/api',
  '',
  null,
  undefined,
];
const html = [
  '',
  'plain',
  '<b>x</b>',
  '<script>alert(1)</script>a',
  '<img src=x onerror=alert(1)>',
  '<a href="javascript:alert(1)">x</a>',
  '<a href="https://a.example" target="_blank">x</a>',
  '<a href="mailto:a@a.example">m</a>',
  '<p style="color:red">x</p>',
  '<p style="position:fixed;top:0">x</p>',
  '<svg><script>1</script></svg>',
  '<math><mi>x</mi></math>',
  '<iframe src="https://a.example"></iframe>',
  '<form><input name="attributes"></form>',
  '<table><tbody><tr><td colspan="2">a</td></tr></tbody></table>',
  '<figure class="image"><img src="/a.png" alt="A" width="10"></figure>',
  '<h1 id="x">T</h1>',
  '<ul><li>a<li>b</ul>',
  '<span class="mention" data-mention="@a">@a</span>',
  '<img src="data:image/png;base64,AAAA">',
  '<img src="data:text/html,x">',
  '<!-- c --><p>a</p>',
  '<p>a<br>b</p>',
  '<template><b>x</b></template>',
  '<style>p{}</style><p>a</p>',
  '1 < 2 & 3 > 2',
  '<a href="//evil.example">x</a>',
  '<a href="/a b">x</a>',
  '<video src="https://a.example/v.mp4" controls></video>',
  '<button onclick="x()">b</button>',
  '<ol start="3" reversed><li value="5">x</li></ol>',
  '<a name="q" rel="opener" href="#q">x</a>',
  '<p dir="rtl" lang="ar">x</p>',
  '<font color="red">x</font>',
];
const values = [
  null,
  undefined,
  '',
  0,
  -0,
  1,
  -1234567.891,
  1234567.895,
  0.005,
  1e21,
  '12',
  '1,234',
  ' 7 ',
  'abc',
  NaN,
  Infinity,
  true,
  false,
  [],
  [1],
  {},
  [null, 'a', '', 2, [3, null]],
];
const dates = [
  null,
  undefined,
  '',
  'abc',
  '2026-12-17',
  '2026-12-17T16:30:00Z',
  '2026-12-17T16:30:00',
  '2026-12-17T23:30:00+07:00',
  '2026-12-17 08:05',
  1797525000000,
  '1797525000000',
  0,
  -1,
  '2026-02-30',
  '17/12/2026',
  '2026-03-08T02:30:00',
  { date: 'x' },
  'D:2026-12-17T16:30:00Z',
  '0001-01-01',
  true,
  [],
];

const tagNames =
  'a abbr acronym address applet area article aside audio b base basefont bdi bdo big blockquote body br button canvas caption center cite code col colgroup data datalist dd del details dfn dialog dir div dl dt em embed fieldset figcaption figure font footer form frame frameset h1 h2 h3 h4 h5 h6 head header hgroup hr html i iframe image img input ins kbd label legend li link main map mark marquee math menu meta meter nav nobr noembed noframes noscript object ol optgroup option output p param picture plaintext pre progress q rb rp rt ruby s samp script search section select slot small source span strike strong style sub summary sup svg table tbody td template textarea tfoot th thead time title tr track tt u ul use var video wbr xmp x-custom';
for (const tag of tagNames.split(' ')) {
  html.push(
    `x<${tag}>in <b>side</b></${tag}>y`,
    `<p>x</p><${tag} class="k" title="t" onclick="x()">a</${tag}>`,
  );
}
html.push(
  '<table><tr><td><button>A</button></td></tr></table>',
  '<select><option>A<option>B</select>c',
  '<textarea><img src=x onerror=1></textarea>',
);
html.push(
  '<form action="/x">a <input name="childNodes"><input name="parentNode"><b>b</b></form>c',
  '<form><form>x</form>y</form>',
  '<div><form>a</form></div>',
);
const attributeNames =
  'abbr accesskey align alt autoplay axis background bgcolor border cellpadding cellspacing charset class clear color cols colspan compact contenteditable controls coords datetime default dir download draggable face for headers height hidden href hreflang hspace id inert is ismap itemid itemprop itemscope itemtype kind label lang language longdesc loop media muted name nohref nonce nowrap open part ping popover poster preload rel rev role rows rowspan rules scope scrolling shape size sizes slot span src srcdoc srclang srcset start style summary tabindex target title translate type usemap valign value vspace width xlink:href xmlns aria-label aria-hidden aria-describedby data-x data-sd-theme formaction action onload onerror';
for (const name of attributeNames.split(' '))
  html.push(
    `<${/^(src|poster|srcset|autoplay|controls)/.test(name) ? 'video' : 'a'} ${name}="1">x</${/^(src|poster|srcset|autoplay|controls)/.test(name) ? 'video' : 'a'}>`,
  );

/** Each case is a list of calls: [name, arguments]. */
const calls = [];
const call = (name, ...args) => calls.push([name, args]);
for (const t of texts) {
  call('sdNormalizeSearchText', t);
  for (const term of terms) call('sdFindHighlightRanges', t, term);
  call('SdUtilities.changeAliasLowerCase', t);
}
for (const u of urls) {
  for (const f of ['sdIsExternalHttpUrl', 'sdIsSafeResourceUrl', 'sdParseUrl', 'sdResolveBaseOrigin']) {
    call(f, u);
    for (const b of bases) call(f, u, b);
  }
  for (const list of [
    [],
    ['https://a.example'],
    ['https://a.example:8443', 'http://localhost:4200'],
    ['*'],
    null,
  ])
    call('sdIsAllowedOrigin', u, list);
}
for (const path of [
  '/',
  '/api',
  '/api/',
  '/api/x',
  '/apix',
  '/API',
  'api',
  '',
  null,
  '/a/../api',
  '/api?x',
  '/%61pi',
])
  for (const prefix of ['/', '/api', '/api/', 'api', '', null]) call('sdIsPathPrefix', path, prefix);
for (const u of [
  ...urls,
  '/orders/1',
  '/ordersx',
  '/shared',
  'https://a.example/orders/2',
  'https://a.example/x/y',
])
  for (const route of [
    'https://a.example',
    'https://a.example/x',
    '/orders',
    'http://localhost:4200',
    '',
    '*',
    /orders/,
    null,
  ])
    for (const b of [undefined, 'https://a.example/app'])
      call('sdMatchesSecureRoute', u, [route, '/shared/'], b);
for (const h of html) {
  call('sdSanitizeEditorHtml', h);
  call('html', h);
  call('html', h, true);
}
for (const v of values) {
  call('format.view', v);
  call('format.empty', v);
  call('format.number', v);
  for (const digits of [0, 1, 4])
    for (const f of [undefined, '1,234,567.89', '1.234.567,89']) call('format.number', v, digits, f);
}
for (const d of dates) {
  call('format.date', d);
  call('format.datetime', d);
  for (const f of ['HH:mm', 'yyyy-MM-dd HH:mm:ss', 'MM/yyyy', 'EEEE', '', "dd 'tháng' MM"])
    call('format.date', d, f);
  for (const unit of [undefined, 'second', 'minute', 'hour', 'day', 'month'])
    call('age', d, 'dd/MM/yyyy HH:mm', unit);
}
for (const q of [undefined, '', '?a=1&b=2', 'a=1&a=2', 'a=%C4%91&b=x+y', '?', 'a', '=1'])
  call('SdUtilities.parseQueryParams', q);
const nested = { a: { b: [{ c: 1 }], 'x.y': 2, n: null }, length: 3 };
for (const p of [
  'a',
  'a.b',
  'a.b.0.c',
  'a.b.1.c',
  'a.x.y',
  'a.n.q',
  '',
  'length',
  'toString',
  'a.b.length',
  null,
  '__proto__.x',
])
  call('SdUtilities.getNestedValue', nested, p);
for (const v of [
  null,
  undefined,
  1,
  'a',
  {},
  { a: 1, b: 2 },
  { b: 2, a: 1 },
  [1, 2],
  [2, 1],
  { d: 'D:2026-12-17T16:30:00Z' },
  { a: undefined },
  NaN,
  true,
])
  call('SdUtilities.hash', v);
const idle = { status: 'idle', operation: 'VALUE' };
for (const a of [
  idle,
  { status: 'error', operation: 'VALUE', error: 'x' },
  { status: 'loading', operation: 'VALUE' },
])
  for (const b of [
    { status: 'idle', operation: 'SEARCH' },
    { status: 'empty', operation: 'SEARCH' },
    { status: 'error', operation: 'SEARCH', error: 'y' },
  ])
    call('combineReadStates', a, b);
for (const pages of [[], [[1, 2], [3]], [[1], [], [2]], [null]]) call('paging', pages);

// Runs in the page.
async function answer(list) {
  const revive = (v) =>
    typeof v === 'string' && v.startsWith('D:')
      ? new Date(v.slice(2))
      : v && Object.getPrototypeOf(v) === Object.prototype
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, revive(x)]))
        : v;
  const show = (v) =>
    v === undefined
      ? 'undefined'
      : typeof v === 'number'
        ? Object.is(v, -0)
          ? '-0'
          : String(v)
        : v instanceof URL
          ? 'URL ' + v.href
          : v instanceof Date
            ? 'Date ' + v.toISOString()
            : v && typeof v === 'object'
              ? JSON.stringify(v, (_, x) =>
                  x === undefined
                    ? 'undefined'
                    : typeof x === 'number' && !Number.isFinite(x)
                      ? String(x)
                      : x,
                )
              : typeof v === 'function'
                ? 'function'
                : JSON.stringify(v)?.replaceAll(location.origin, 'http://page.example');
  const out = [];
  for (const [name, args] of list) {
    let result;
    try {
      if (name === 'paging') {
        const pages = args[0],
          asked = [];
        const rows = await window.sd.SdUtilities.allWithPaging(async (size, page) => {
          asked.push(size + ':' + page);
          return { items: pages[page] ?? [], total: pages.flat().filter((x) => x !== null).length };
        });
        result = { rows, asked };
      } else {
        const target = name.split('.').reduce((o, k) => o[k], window.sd);
        result = await target(...args.map(revive));
      }
      out.push(show(result));
    } catch (error) {
      out.push('throws ' + error.name);
    }
  }
  return out;
}

const pair = await openPair();
const result = report('helpers');
result.accept('html', 'An unsafe address is removed in place of a prefix.', ([, text]) =>
  /javascript:|data:text\/html/.test(text),
);
result.accept('html', 'The fallback text of embedded content is removed with it.', ([, text]) =>
  /<(applet|iframe|noembed|noframes|noscript|object|plaintext|use|xmp)\b/.test(text),
);
result.accept('html', 'Obsolete attributes with an address are removed.', ([, text]) =>
  /^<a (background|itemtype|longdesc|xlink:href)=/.test(text),
);
result.accept('html', 'The browser writes this attribute back.', ([, text]) => text.startsWith('<a is='));
result.accept(
  'SdUtilities.getNestedValue',
  'Only own values are read. An unsafe path throws.',
  ([, , path]) => ['toString', '__proto__.x'].includes(path),
);
for (const query of [
  'lang=en',
  'lang=en&zone=Asia/Tokyo&number=1.234.567,89',
  'zone=America/New_York&lang=en',
]) {
  const pages = await pair.open({ query });
  const { angular, react } = await pages.each((page) => page.evaluate(answer, calls));
  calls.forEach(([name, args], i) => {
    // Only these calls read the configuration of the page.
    if (query !== 'lang=en' && !/^(format|age)/.test(name)) return;
    result.compare(name, [query, ...args], angular[i], react[i]);
  });
  result.problems(query, pages);
  await pages.close();
}
await pair.close();
result.finish();
