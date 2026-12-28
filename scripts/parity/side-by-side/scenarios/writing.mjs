// The editor and the mini editor.
import { both, same, withScreen } from '../screen.mjs';

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

export function accept(result) {
  const plain = (text) => text.replaceAll(' / ', '/');
  const words = (text) => plain(text).split(' ').sort();
  result.accept(
    'editorLooks',
    'A paragraph in a cell of a table has no space below it, so the text stands in the middle of the cell.',
    both((angular, react, step) => {
      const cell = (line) => /^t[hd] /.test(line);
      const without = (line) => line.split(' | ').slice(0, -1).join(' | ');
      return (
        step === 'blocks' &&
        angular.length === react.length &&
        angular.every(
          (line, index) =>
            line === react[index] ||
            (cell(line) && without(line) === without(react[index])) ||
            line.replace('0px 0px 10.5px', '0px') === react[index],
        )
      );
    }),
  );
  result.accept(
    'editorField',
    'The hint stands below the field, as in the other fields of React. In Angular it is hidden, for screen readers only. The number of letters stands at the end.',
    both(
      (angular, react) =>
        typeof angular === 'string' && same(words(react.replace(' Viết ngắn', '')), words(angular)),
    ),
  );
  result.accept(
    'editorToolbar',
    'A field that refuses says it at once to a screen reader. The name of the list of sizes holds the size that can be seen.',
    both(
      (angular, react, step) =>
        /refuses|read only|disabled/.test(step) &&
        same(
          react
            .filter((line) => line !== 'alert')
            .map((line) => line.replace('button Cỡ chữ: 20px', 'button Cỡ chữ')),
          angular,
        ),
    ),
  );
  result.accept(
    'editorPictures',
    'Pictures that are chosen together stand one after the other. In Angular only the last is left.',
    both((angular, react) => {
      const names = (value) => new Set(JSON.stringify(value).match(/[abc]\.png/g));
      return names(react).size === 3 && names(angular).has('c.png');
    }),
  );
}

/** The document as the browser shows it. */
const shown = (page) =>
  page.evaluate(() => {
    const text = document.querySelector('#stage .tiptap');
    const view = document.querySelector('#stage .sd-editor-import-preview');
    const plain = (element) => {
      const copy = element.cloneNode(true);
      for (const node of copy.querySelectorAll('*'))
        for (const { name } of [...node.attributes])
          if (/^(data-pm|contenteditable|draggable|_ng)/.test(name)) node.removeAttribute(name);
      return copy.innerHTML.replace(/ class="[^"]*ProseMirror[^"]*"/g, '');
    };
    return {
      editable: text?.getAttribute('contenteditable'),
      text: text && plain(text),
      view: view && !view.hidden && view.checkVisibility() ? plain(view) : null,
    };
  });
/** The marks of the text: fonts, colors and sizes that the reader sees. */
const looks = (page, selector) =>
  page.locator('#stage .tiptap').evaluate(
    (text, selector) =>
      [...text.querySelectorAll(selector)].map((element) => {
        const { fontSize, fontWeight, color, textAlign, margin, padding, lineHeight, display } =
          getComputedStyle(element);
        const { width, height } = element.getBoundingClientRect();
        return [
          element.localName,
          fontSize,
          fontWeight,
          // The themes have their own color for a text.
          color === getComputedStyle(text).color ? 'text' : color,
          textAlign === 'left' ? 'start' : textAlign,
          margin,
          padding,
          lineHeight,
          Math.round(width),
          display === 'inline' ? '' : Math.round(height),
        ].join(' | ');
      }),
    selector,
  );
const ready = async (page) => {
  // A document that cannot be edited is shown beside the text field, which is hidden then.
  await page.locator('#stage .tiptap').first().waitFor({ state: 'attached', timeout: 15_000 });
  await page.waitForTimeout(150);
};
const settle = (page) => page.waitForTimeout(300);
const typed = async (page, text) => {
  const blocks = page.locator('#stage .tiptap').locator('p, h1, h2, h3, h4, h5, h6, pre');
  await ((await blocks.count()) ? blocks.last() : page.locator('#stage .tiptap')).click();
  await page.keyboard.press('End');
  await page.keyboard.type(text);
  await settle(page);
};
const popup = '.sd-editor-popup, .sd-editor-toolbar__form';
const tool = (page, name) => page.locator('.sd-editor-toolbar').getByRole('button', { name, exact: true });
const choose = async (page, menu, item) => {
  await tool(page, menu).click();
  await page.waitForTimeout(150);
  await page.getByRole('menuitem', { name: item, exact: true }).last().click();
  await settle(page);
};

const corpus = {
  paragraph: '<p>Xin chào <strong>đậm</strong> <em>nghiêng</em> <u>gạch</u> <s>bỏ</s> <code>mã</code></p>',
  marks: '<p><b>b</b><i>i</i><strike>s</strike><del>d</del>H<sub>2</sub>O x<sup>2</sup></p>',
  headings: '<h1>Một</h1><h2>Hai</h2><h3>Ba</h3><h4>Bốn</h4><h5>Năm</h5><h6>Sáu</h6>',
  lists:
    '<ul><li>a</li><li>b<ul><li>c</li></ul></li></ul><ol start="3"><li>x</li></ol><ol type="a"><li>y</li></ol>',
  quote: '<blockquote><p>Trích</p></blockquote><hr><pre><code class="language-ts">const a = 1;</code></pre>',
  link: '<p><a href="https://example.test/a?b=1&amp;c=2" target="_blank" rel="noopener">liên kết</a> <a href="/don/1">đơn</a></p>',
  styles:
    '<p style="text-align: center"><span style="color: #ff0000; font-size: 20px; font-family: Arial">đỏ</span></p>',
  table:
    '<table><tbody><tr><th>A</th><th colspan="2">B</th></tr><tr><td rowspan="2">1</td><td>2</td><td>3</td></tr><tr><td>4</td><td>5</td></tr></tbody></table>',
  figureTable: '<figure class="table"><table><tbody><tr><td>1</td></tr></tbody></table></figure>',
  image: '<p>a <img src="https://example.test/a.png" alt="Ảnh" width="40" height="30"> b</p>',
  figure:
    '<figure class="image image-style-side" style="width:50%;"><img src="https://example.test/a.png"><figcaption>Chú thích</figcaption></figure>',
  mention: '<p><span class="mention" data-mention="@An" data-id="u1" data-marker="@">@An</span> chào</p>',
  bare: 'chữ không có thẻ',
  breaks: '<p>một<br>hai</p><p></p><p>&nbsp;</p>',
  script: '<p>a</p><script>alert(1)</script>',
  handler: '<p onclick="alert(1)">a</p><img src="x" onerror="alert(1)">',
  url: '<p><a href="javascript:alert(1)">a</a></p>',
  form: '<p>a</p><form action="/x"><input name="a"></form>',
  iframe: '<iframe src="https://example.test"></iframe>',
  caption: '<table><caption>Tên</caption><tbody><tr><td>1</td></tr></tbody></table>',
  attribute: '<p id="a" class="b">a</p>',
  position: '<p style="position: fixed; color: red">a</p>',
  broken: '<p>a<b>b<i>c</b>d</i>',
  empty: '',
};

const steps = {
  async editorDocuments({ page, show, step, events, text }) {
    for (const [name, model] of Object.entries(corpus)) {
      await show('editor', { model });
      await ready(page);
      await step(name, shown(page));
      await step(name + ' told', events());
      await step(name + ' words', text());
    }
  },

  async editorChanges({ page, show, step, events }) {
    for (const [name, model] of Object.entries(corpus)) {
      await show('editor', { model });
      await ready(page);
      await events();
      if ((await page.locator('#stage .tiptap').getAttribute('contenteditable')) !== 'true') continue;
      await typed(page, '!');
      await step(name + ' after a letter', events());
    }
  },

  async editorLooks({ page, show, step }) {
    await show('editor', {
      model: [
        corpus.headings,
        corpus.paragraph,
        corpus.lists,
        corpus.quote,
        corpus.table,
        corpus.styles,
      ].join(''),
    });
    await ready(page);
    await page.addStyleTag({ content: '#stage .tiptap { font-family: Arial }' });
    await step('blocks', looks(page, 'h1, h2, h3, h4, h5, h6, p, li, ul, ol, blockquote, hr, pre, th, td'));
    await step('words', looks(page, 'strong, em, u, s, code, a, span'));
  },

  async editorToolbar({ page, show, patch, step, events, aria, focus }) {
    await show('editor', { model: '<p>Xin chào các bạn</p>', settings: { upload: 'yes' } });
    await ready(page);
    await step('tools', aria('.sd-editor-toolbar'));
    await page.locator('#stage .tiptap p').click();
    await page.keyboard.press('Control+a');
    await events();
    for (const name of [
      'Đậm',
      'Nghiêng',
      'Gạch chân',
      'Danh sách dấu đầu dòng',
      'Danh sách đánh số',
      'Danh sách đánh số',
    ]) {
      await tool(page, name).click();
      await settle(page);
      await step(name, events());
      await step(name + ' pressed', aria('.sd-editor-toolbar'));
    }
    await choose(page, 'Kiểu đoạn', 'Tiêu đề 2');
    await step('heading', events());
    await choose(page, 'Căn lề', 'Căn giữa');
    await step('centered', events());
    await choose(page, 'Cỡ chữ', '20px');
    await step('size', events());
    for (const [name, value] of [
      ['Màu chữ', '#ff0000'],
      ['Phông chữ', 'Georgia'],
      ['Liên kết', 'https://example.test'],
    ]) {
      await tool(page, name).click();
      await page.waitForTimeout(100);
      await step(name + ' asks', aria(popup));
      await step(name + ' focus', focus());
      await page.keyboard.type('javascript:alert(1)');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(100);
      await step(name + ' refuses', aria(popup));
      await page.locator(popup).locator('input').fill(value);
      await page.keyboard.press('Enter');
      await settle(page);
      await step(name, events());
      await step(name + ' gives the focus back', focus());
    }
    await step('document', shown(page));
    for (let i = 0; i < 3; i++) await page.keyboard.press('Control+z');
    await settle(page);
    await step('undone', (await events()).at(-1));
    await tool(page, 'Thêm').click();
    await page.waitForTimeout(150);
    await step(
      'more',
      page.getByRole('menuitem').evaluateAll((all) =>
        all.map((item) => {
          const copy = item.cloneNode(true);
          for (const icon of copy.querySelectorAll('mat-icon, .material-icons-outlined, svg')) icon.remove();
          const off =
            item.getAttribute('aria-disabled') === 'true' ||
            item.disabled ||
            !!item.querySelector('[aria-disabled=true]');
          return copy.textContent.trim() + (off ? ' (off)' : '');
        }),
      ),
    );
    await page.keyboard.press('Escape');
    await patch({ readonly: true });
    await page.waitForTimeout(100);
    await step('read only', aria('.sd-editor-toolbar'));
    await step('text when read only', shown(page));
    await patch({ readonly: false, disabled: true });
    await page.waitForTimeout(100);
    await step('disabled', aria('.sd-editor-toolbar'));
  },

  async editorKeys({ page, show, step, focus, events }) {
    await show('editor', { model: '<p>a</p>' });
    await ready(page);
    await page.locator('#stage .tiptap').focus();
    await page.keyboard.press('Shift+Tab');
    await step('toolbar', focus());
    for (const key of ['ArrowRight', 'ArrowRight', 'End', 'ArrowRight', 'ArrowLeft', 'Home']) {
      await page.keyboard.press(key);
      await step(key, focus());
    }
    await page.keyboard.press('Tab');
    await step('text', focus());
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Control+b');
    await page.keyboard.type('đậm');
    await page.keyboard.press('Control+b');
    await page.keyboard.press('Enter');
    await page.keyboard.type('- một');
    await page.keyboard.press('Enter');
    await page.keyboard.type('hai');
    await settle(page);
    await step('written', (await events()).at(-1));
  },

  async editorTables({ page, show, step, events }) {
    await show('editor', { model: '<p>a</p>' });
    await ready(page);
    await page.locator('#stage .tiptap').click();
    await choose(page, 'Bảng', 'Chèn bảng');
    await step('table', events());
    await page.keyboard.type('một');
    for (const name of [
      'Thêm hàng phía dưới',
      'Thêm cột phía sau',
      'Thêm hàng phía trên',
      'Xóa cột',
      'Xóa hàng',
    ]) {
      await choose(page, 'Bảng', name);
      await step(name, (await events()).at(-1));
    }
    await choose(page, 'Bảng', 'Xóa bảng');
    await step('gone', (await events()).at(-1));
  },

  async editorPaste({ page, show, step, events }) {
    const paste = (data) =>
      page.locator('#stage .tiptap').evaluate((text, data) => {
        const clipboard = new DataTransfer();
        for (const [type, value] of Object.entries(data)) clipboard.setData(type, value);
        text.focus();
        text.dispatchEvent(
          new ClipboardEvent('paste', { clipboardData: clipboard, bubbles: true, cancelable: true }),
        );
      }, data);
    for (const [name, data] of Object.entries({
      plain: { 'text/plain': 'một\nhai' },
      rich: {
        'text/html': '<p>một <strong>hai</strong></p><ul><li>ba</li></ul>',
        'text/plain': 'một hai ba',
      },
      unsafe: { 'text/html': '<p onclick="x()">một</p><script>x()</script>', 'text/plain': 'một' },
      foreign: { 'text/html': '<form><p>một</p></form>', 'text/plain': 'một' },
      office: {
        'text/html': '<p class="MsoNormal" style="mso-margin-top-alt:auto">một</p>',
        'text/plain': 'một',
      },
      table: { 'text/html': '<table><tr><td>1</td><td>2</td></tr></table>', 'text/plain': '1\t2' },
    })) {
      await show('editor', { model: '<p>a</p>' });
      await ready(page);
      await events();
      await paste(data);
      await settle(page);
      await step(name, events());
      await step(name + ' shown', shown(page));
    }
  },

  async editorField({ page, show, patch, step, events, text, aria }) {
    await show('editor', {
      required: true,
      maxlength: 10,
      helperText: 'Viết ngắn',
      placeholder: 'Viết ở đây',
    });
    await ready(page);
    await step('empty', text());
    await step('hint', page.locator('#stage .tiptap p').first().getAttribute('data-placeholder'));
    await page.locator('#stage .tiptap').focus();
    await page.keyboard.press('Tab');
    await page.evaluate(() => document.activeElement.blur());
    await settle(page);
    await step('left empty', text());
    await typed(page, 'mười hai ba bốn');
    await step('too long', text());
    await step('told', (await events()).at(-1));
    await patch({ model: '<p>ngắn</p>' });
    await settle(page);
    await step('from outside', text());
    await step('nothing told', events());
    await patch({ inlineError: 'Lỗi từ máy chủ' });
    await settle(page);
    await step('own error', text());
    await patch({ hideInlineError: true });
    await settle(page);
    await step('hidden error', text());
    await step('field', aria('.sd-editor-content-host, .sd-editor-surface__host'));
    await patch({ inlineError: undefined, disabled: true });
    await settle(page);
    await step('disabled', text());
  },

  async editorPictures({ page, show, step, events, call }) {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64',
    );
    const files = (...names) => names.map((name) => ({ name, mimeType: 'image/png', buffer: png }));
    const add = async (...names) => {
      await page.locator('#stage input[type=file]').setInputFiles(files(...names));
      await page.waitForTimeout(500);
    };
    const blobs = (value) => JSON.parse(JSON.stringify(value).replace(/blob:[^"\\]+/g, 'blob'));
    const upload = () =>
      page.evaluate(() =>
        window.sd
          .ref()
          .upload()
          .then(
            (html) => ['saved', html],
            () => ['failed'],
          ),
      );
    await page.route('https://example.test/**', (route) =>
      route.fulfill({ contentType: 'image/png', body: png }),
    );
    await show('editor', { model: '<p>a</p>', settings: { upload: 'yes' } });
    await ready(page);
    await add('a.png', 'b.png', 'c.png');
    await page.locator('#stage .tiptap img[alt="c.png"]').waitFor();
    await settle(page);
    await step('kept', blobs(await events()));
    await step('sent', blobs(await upload()));
    await settle(page);
    await step('told', blobs(await events()));
    await show('editor', {
      model: '<p>a</p>',
      settings: { upload: 'yes', imageConfig: { uploadMode: 'immediate' } },
    });
    await ready(page);
    await add('a.png');
    // The picture of the browser may be told before, or not, as fast as the computer is.
    await step('at once', blobs((await events()).at(-1)));
    await show('editor', { model: '<p>a</p>', settings: { upload: 'fail' } });
    await ready(page);
    await add('a.png');
    await events();
    await step('refused', blobs(await upload()));
    await settle(page);
    await step('still there', blobs((await shown(page)).text));
    await show('editor', {
      model: '<p>a</p>',
      settings: { upload: 'yes', imageConfig: { validation: { minWidth: 100 }, maxImagesPerSelection: 2 } },
    });
    await ready(page);
    const told = (words) =>
      page
        .getByText(words)
        .first()
        .waitFor({ timeout: 5000 })
        .then(
          () => true,
          () => false,
        );
    await add('a.png');
    await step('too small', told(/nhỏ hơn giới hạn tối thiểu 100px/));
    await add('a.png', 'b.png', 'c.png');
    await step('too many', told(/tối đa 2 ảnh/));
    await step('nothing added', blobs(await events()));
    await call('focusEditor');
    await step(
      'focus',
      page.evaluate(() => document.activeElement.classList.contains('tiptap')),
    );
  },

  async miniEditor({ page, show, patch, step, events, aria, text }) {
    await show('miniEditor', { value: '<p>Xin chào</p>', settings: { placeholder: 'Bình luận' } });
    await ready(page);
    await step('tools', aria('.sd-editor-toolbar'));
    await step('text', shown(page));
    await typed(page, '!');
    await page.waitForTimeout(600);
    await step('told', events());
    await patch({ value: '<p>Khác</p>' });
    await settle(page);
    await step('from outside', shown(page));
    await step('nothing told', events());
    await patch({ disabled: true });
    await settle(page);
    await step('disabled', aria());
    await patch({ disabled: false, value: '<form></form>' });
    await settle(page);
    await step('can not hold it', text());
    await step('told why', events());
  },

  async miniMarkdown({ page, show, patch, step, events, text }) {
    const texts = {
      plain: 'một **hai** *ba* `bốn`',
      list: '- a\n- b\n\n1. x\n2. y',
      heading: '# Một\n\n## Hai\n\n> trích\n\n---\n\n```ts\nconst a = 1;\n```',
      link: '[a](https://example.test) ![b](https://example.test/b.png)',
      table: '| a | b |\n| --- | --- |\n| 1 | 2 |',
      html: 'a <b>b</b> <script>x</script>',
      escaped: '1\\. a \\* b & < c',
    };
    for (const [name, value] of Object.entries(texts)) {
      await show('miniEditor', { value, settings: { format: 'markdown' } });
      await ready(page);
      await step(name, shown(page));
      await step(name + ' told', events());
      if ((await page.locator('#stage .tiptap').getAttribute('contenteditable')) !== 'true') continue;
      await typed(page, '!');
      await page.waitForTimeout(600);
      await step(name + ' after a letter', events());
    }
    await show('miniEditor', { value: '<p>a <strong>b</strong></p>' });
    await ready(page);
    await patch({ settings: { format: 'markdown' } });
    await page.waitForTimeout(700);
    await step('converted', events());
    await patch({ settings: { format: 'html' } });
    await page.waitForTimeout(700);
    await step('and back', events());
    await show('miniEditor', {
      value: '<p style="text-align: center"><span style="color: red">b</span></p>',
    });
    await ready(page);
    await patch({ settings: { format: 'markdown' } });
    await page.waitForTimeout(700);
    await step('can not be converted', events());
    await step('why', text());
  },

  async miniMentions({ page, show, step, events, call }) {
    const list = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('.sd-editor-mention-list [role=option]')]
          .filter((option) => option.checkVisibility())
          .map((option) => [option.textContent.trim(), option.getAttribute('aria-selected')]),
      );
    for (const remote of [false, true]) {
      const kind = remote ? ' from the backend' : '';
      await show('miniEditor', { value: '<p>a</p>', settings: { mention: true, remote } });
      await ready(page);
      await page.locator('#stage .tiptap').click();
      await page.keyboard.press('Control+End');
      await page.keyboard.insertText(' @');
      await settle(page);
      await step('list' + kind, list());
      await page.keyboard.press('ArrowDown');
      await step('second' + kind, list());
      await page.keyboard.type('b');
      await page.waitForTimeout(700);
      await step('found' + kind, list());
      await page.keyboard.press('Enter');
      await page.waitForTimeout(700);
      await step('chosen' + kind, events());
      await step('text' + kind, shown(page));
      await page.keyboard.type(' #');
      await settle(page);
      await step('too short' + kind, list());
      await page.keyboard.type('g');
      await settle(page);
      await step('second marker' + kind, list());
      await page.keyboard.press('Escape');
      await step('closed' + kind, list());
      await page.waitForTimeout(600);
      await events();
      await call('insertMention', { id: 'u9', name: 'Vũ' });
      await page.waitForTimeout(700);
      await step('put in' + kind, events());
      await step(
        'names' + kind,
        page.evaluate(() => window.sd.ref().getMentions()),
      );
      await step(
        'html' + kind,
        page.evaluate(() => window.sd.ref().getHtmlContent()),
      );
    }
  },
};
export const scenarios = withScreen(steps);
