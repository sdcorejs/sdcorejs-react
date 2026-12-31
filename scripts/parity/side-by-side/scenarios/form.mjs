// The form of a schema.

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

/** The same step without what is known to differ. */
const without = (value, ...parts) => parts.reduce((text, [from, to = '']) => text?.replace(from, to), value);

export function accept(result) {
  for (const [name, part] of [
    ['rules', /,"needed":""/],
    ['values', /,"(money|whole|hour)":null/],
  ])
    result.accept(
      name,
      'Angular writes an empty value for a field that nobody typed in, when it loses the focus or becomes required.',
      (_, angular, react) => without(angular, [part]) === react,
    );
  result.accept(
    'values',
    'The text field of a JSON element has no name in Angular.',
    (step, angular, react) =>
      step === 'nothing' && angular === without(react, ['"json||||"', '"||||"']) && angular !== react,
  );
  result.accept(
    'values',
    'The code editor of Angular says "READ ONLY" in every language and shows an icon by its name.',
    (step, angular, react) =>
      step === 'viewed' && without(angular, ['(READ ONLY) content_copy', 'chỉ xem']) === react,
  );
  result.accept(
    'catalogs',
    'A choice that is gone says so. Angular shows its bare value when the field is only viewed.',
    (step, angular, react) =>
      step === 'viewed' && angular.replace('"north gone"', '"north Không tìm thấy"') === react,
  );
  result.accept(
    'pages',
    'React tells the owner of a page once. Angular first asks for the old page, then for the new one.',
    (step, angular, react) =>
      step === 'steps in order: last page from outside' &&
      without(angular, ['["activePageId","one"],["activePageId","three"]']) === react,
  );
}

const half = { span: { desktop: 6, tablet: 6, mobile: 12 } };
const one = (elements, rest = {}) => ({ pages: [{ id: 'p1', elements }], ...rest });
const make = (id, type, rest = {}) => ({ id, type, key: id, label: id, ...rest });
const text = (id, rest) => make(id, 'textfield', rest);

/** What a form shows, in words that do not depend on the markup of its fields. */
const cells = (page) =>
  page.evaluate(() => {
    const seen = (node) => node.getClientRects().length > 0 && !node.closest('[hidden], [inert]');
    const words = (node) => (node?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const nameOf = (node) =>
      node.getAttribute('aria-label') ??
      (words(node.labels?.[0]) ||
        (node.getAttribute('aria-labelledby') ?? '')
          .split(' ')
          .map((id) => words(document.getElementById(id)))
          .join(' '));
    return [...document.querySelectorAll('[data-element-id]')].filter(seen).map((cell) => {
      const inner = [...cell.querySelectorAll('input, textarea, [role=combobox], [role=switch]')].filter(
        (node) => node.closest('[data-element-id]') === cell && node.type !== 'file',
      );
      const { gridColumnStart, gridColumnEnd, gridRowStart } = getComputedStyle(cell);
      return [
        cell.dataset.elementId,
        [gridRowStart, gridColumnStart, gridColumnEnd].join(' '),
        ...new Set(
          inner.map((node) =>
            [
              nameOf(node)
                .replace(/\s*\*$/, '')
                .trim(),
              ['checkbox', 'radio'].includes(node.type)
                ? node.checked
                : node.value || words(node.closest('.ant-select') ?? node),
              node.disabled || node.getAttribute('aria-disabled') === 'true' ? 'disabled' : '',
              node.required || node.getAttribute('aria-required') === 'true' ? 'required' : '',
              node.getAttribute('aria-invalid') === 'true' ? 'invalid' : '',
            ].join('|'),
          ),
        ),
      ];
    });
  });
const plan = async (page) => (await cells(page)).map(([id, at]) => id + ' ' + at);
const last = (page, name) =>
  page.evaluate((name) => window.sd.events.filter((event) => event?.[0] === name).at(-1)?.[1], name);
const field = (page, name, role = 'textbox') =>
  page.getByRole(role, { name: new RegExp('^' + name) }).first();
const messages = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('mat-error, [class*=__error], [role=alert]')]
      .filter((node) => node.getClientRects().length && !node.closest('[hidden], [inert]'))
      .map((node) => node.innerText.replace(/report_gmailerrorred|\s+/g, ' ').trim())
      .filter((text, index, all) => text && all.indexOf(text) === index),
  );
const options = (page) => page.locator('mat-option, .ant-select-item-option').locator('visible=true');
async function choose(page, name, option) {
  await field(page, name, 'combobox').click();
  await options(page).filter({ hasText: option }).first().click();
  await page.waitForTimeout(350);
}
async function press(page, name) {
  const button = page.getByRole('button', { name, exact: true }).locator('visible=true').first();
  if ((await button.count()) && (await button.isEnabled())) await button.click();
  await page.waitForTimeout(400);
}

export const scenarios = {
  /** The grid: spans of each width, a new row, groups, and what an unknown value gives. */
  async layout({ page, step, show, patch }) {
    const at = (id, span, rest) => text(id, { layout: { span, ...rest } });
    const schema = one([
      at('a', { desktop: 6 }),
      at('b', { desktop: 3, tablet: 6, mobile: 6 }),
      at('c', { desktop: 3 }),
      at('d', { desktop: 4 }),
      at('e', { desktop: 4 }, { newRow: true }),
      text('f'),
      at('g', { desktop: 5.4, tablet: 99, mobile: -1 }),
      at('h', 4),
      at('i', { desktop: 'x' }),
      {
        ...{ id: 'box', type: 'group', label: 'Nhóm', layout: { span: { desktop: 6 } } },
        elements: [at('j', half.span), at('k', half.span), at('l', { desktop: 8 })],
      },
      { id: 'empty', type: 'group', label: 'Rỗng', elements: [] },
      { id: 'line', type: 'divider' },
      at('m', half.span),
    ]);
    for (const breakpoint of ['desktop', 'tablet', 'mobile']) {
      await show('formRender', { schema, breakpoint });
      await step(breakpoint, await plan(page));
    }
    for (const width of ['1100px', '700px', '400px']) {
      await patch({ breakpoint: null, width });
      await page.waitForTimeout(200);
      await step('width ' + width, await plan(page));
    }
    await patch({ keys: ['c', 'j', 'm'] });
    await step('some keys', await plan(page));
  },

  /** What appears, locks and is required while the user fills in. */
  async rules({ page, step, show, patch }) {
    const has = (field, data) => ({ field, operator: 'EQUAL', data });
    await show('formRender', {
      variables: { role: 'admin' },
      schema: one(
        [
          text('kind'),
          text('shown', { rules: { visible: has('kind', 'x') }, defaultValue: 'start' }),
          text('gone', { rules: { hidden: { field: 'kind', operator: 'NOT_NULL' } } }),
          text('locked', { rules: { disabled: has('kind', 'x') } }),
          text('needed', { rules: { required: has('kind', 'x') } }),
          text('admin', { rules: { visible: has('role', 'admin') } }),
          text('guest', { rules: { visible: has('role', 'guest') } }),
          text('both', {
            rules: {
              visible: { operator: 'OR', data: [has('kind', 'x'), has('shown', 'open')] },
              hidden: has('kind', 'z'),
            },
          }),
          text('fixed', { readonly: true, defaultValue: 'r' }),
          text('off', { disabled: true, defaultValue: 'o' }),
          text('never', { hidden: true, defaultValue: 'h' }),
          {
            ...{ id: 'box', type: 'group', label: 'Nhóm', rules: { visible: has('kind', 'x') } },
            elements: [text('inside', { validation: { required: true } })],
          },
          {
            id: 'send',
            type: 'button',
            label: 'Gửi',
            action: 'submit',
            rules: { disabled: has('kind', 'y') },
          },
        ],
        { variables: [{ key: 'role', label: 'Vai trò' }] },
      ),
    });
    const look = async (what) => step(what, [await cells(page), await last(page, 'value')]);
    await look('start');
    for (const kind of ['x', 'y', '', 'z', 'x']) {
      await field(page, 'kind').fill(kind);
      await field(page, 'kind').blur();
      await page.waitForTimeout(100);
      await look('kind ' + kind);
    }
    await field(page, 'shown').fill('open');
    await field(page, 'inside').fill('i');
    await field(page, 'kind').fill('q');
    await field(page, 'kind').blur();
    await page.waitForTimeout(100);
    await look('kept open by another field');
    await patch({ variables: { role: 'guest' } });
    await look('another role');
    await patch({ value: { kind: 'y', needed: 'n', extra: 1 } });
    await look('another value');
  },

  /** Every kind of field: what it shows for a value, and what it gives back. */
  async values({ page, step, show, patch }) {
    const list = {
      options: {
        source: 'static',
        items: [
          { value: 'x', label: 'Ích' },
          { value: 'y', label: 'Y dài' },
        ],
      },
    };
    const schema = one([
      text('text', { validation: { maxLength: 5 } }),
      text('mail', { subtype: 'email' }),
      text('phone', { subtype: 'phone' }),
      text('secret', { subtype: 'password' }),
      make('area', 'textarea', { rows: 2 }),
      make('count', 'number'),
      make('money', 'number', { subtype: 'currency', currency: 'USD', precision: 2 }),
      make('part', 'number', { subtype: 'percent' }),
      make('day', 'datetime'),
      make('moment', 'datetime', { subtype: 'datetime' }),
      make('hour', 'time'),
      make('tick', 'checkbox'),
      make('pick', 'select', list),
      make('picks', 'select', { ...list, multiple: true }),
      make('dot', 'radio', list),
      text('site', { subtype: 'url' }),
      make('whole', 'number', { subtype: 'integer' }),
      make('files', 'upload', { accept: 'image' }),
      make('days', 'chip-calendar'),
      make('tags', 'chip-string'),
      make('json', 'json'),
    ]);
    await show('formRender', { schema });
    await step('nothing', await cells(page));
    const input = (name) => page.locator(`[data-element-id="${name}"]`).locator('input, textarea').first();
    for (const [name, value] of [
      ...[
        ['text', 'abcdefg'],
        ['text', ' ab '],
        ['mail', 'lan'],
        ['mail', 'lan@example.com'],
      ],
      ...[
        ['phone', '0912 345 678'],
        ['secret', 'p w'],
        ['area', 'a\nb'],
        ['count', '1234.5'],
        ['count', '-3'],
      ],
      ...[
        ['money', '1234.56'],
        ['part', '12.5'],
        ['text', ''],
        ['count', ''],
      ],
      ...[
        ['hour', '8:5'],
        ['hour', '25:00'],
        ['hour', '0830'],
        ['site', 'a.b'],
        ['site', 'https://a.vn/x?y=1'],
      ],
      ...[
        ['whole', '12.7'],
        ['whole', '12'],
        ['day', '31/02/2024'],
        ['day', '29/02/2024'],
        ['phone', '12'],
      ],
    ]) {
      await input(name).fill('');
      await input(name).pressSequentially(value);
      await page.keyboard.press('Tab');
      await page.waitForTimeout(80);
      const cell = (await cells(page)).find(([id]) => id === name);
      await step(`${name} ${value}`, [cell, await last(page, 'value')]);
    }
    await page.locator('[data-element-id=tick]').getByText('tick').click();
    await page.locator('[data-element-id=dot]').getByText('Y dài').click();
    await page.waitForTimeout(100);
    await step('clicked', await last(page, 'value'));
    await choose(page, 'pick', 'Ích');
    await step('picked', await last(page, 'value'));
    await patch({
      value: {
        ...{ text: 'abc', mail: 'a@b.c', phone: '1', secret: 's', area: 'x\ny', count: 1234.5, money: 0.5 },
        ...{ part: 7, day: '2024-02-29', moment: '2024-02-29T10:05:00', hour: '08:30', tick: true },
        ...{ site: 'https://a.vn', whole: 12, files: [], days: ['2024-02-29', '2024-03-01'] },
        ...{ pick: 'y', picks: ['x', 'y'], dot: 'x', tags: ['one', 'two'], json: { a: [1] } },
      },
    });
    await page.waitForTimeout(200);
    const other = ['json', 'picks', 'tags', 'days', 'files'];
    await step(
      'all',
      (await cells(page)).filter(([id]) => !other.includes(id)),
    );
    await patch({ viewed: true });
    await page.waitForTimeout(200);
    await step(
      'viewed',
      await page
        .locator('[data-element-id]')
        .evaluateAll((all) => all.map((cell) => cell.innerText.replace(/\s+/g, ' ').trim())),
    );
  },

  /** Errors, what a button gives, and checks over the whole form. */
  async validation({ page, step, show, call, events }) {
    await show('formRender', {
      schema: one(
        [
          text('name', { validation: { required: true, minLength: 3, maxLength: 10 } }),
          text('code', { validation: { pattern: { value: '[A-Z]{2}', message: 'Hai chữ hoa' } } }),
          make('amount', 'number', { validation: { min: 5, max: 200 } }),
          text('mail', { subtype: 'email' }),
          make('day', 'datetime', { validation: { min: '2024-01-10', max: '2024-01-20' } }),
          make('yes', 'checkbox', { validation: { required: true } }),
          { id: 'send', type: 'button', label: 'Gửi', action: 'submit' },
          { id: 'clear', type: 'button', label: 'Đặt lại', action: 'reset' },
          { id: 'draft', type: 'button', label: 'Lưu nháp', action: 'custom', name: 'draft' },
          { id: 'check', type: 'button', label: 'Kiểm tra', action: 'custom', name: 'check', validate: true },
        ],
        {
          validations: [
            { type: 'function', validator: 'total', alert: 'error' },
            { type: 'function', validator: 'later', alert: 'error' },
            { type: 'function', validator: 'elsewhere', alert: 'error' },
            {
              ...{ type: 'filter', alert: 'warning', message: 'Nên ghi mã' },
              filter: { field: 'code', operator: 'NULL' },
            },
          ],
        },
      ),
    });
    const look = async (what) => {
      const actions = (await events()).filter(([name]) => name === 'action');
      await step(what + ': fields', await cells(page));
      await step(what + ': messages', await messages(page));
      await step(what + ': actions', actions);
    };
    const fill = async (values) => {
      for (const [name, value] of Object.entries(values)) {
        await field(page, name).fill(value);
        await page.keyboard.press('Tab');
      }
      await page.waitForTimeout(100);
    };
    for (const name of ['Lưu nháp', 'Kiểm tra', 'Gửi']) {
      await press(page, name);
      await look(name + ' while empty');
    }
    await fill({ name: 'ab', code: 'a', amount: '1', mail: 'x', day: '01/01/2024' });
    await press(page, 'Gửi');
    await look('wrong');
    await fill({ name: 'abcd', code: 'AB', amount: '150', mail: 'x@y.vn', day: '15/01/2024' });
    await page.locator('[data-element-id=yes]').getByText('yes').click();
    await press(page, 'Gửi');
    await look('over the total');
    await fill({ name: 'cũ cũ', amount: '50', code: '' });
    await press(page, 'Gửi');
    await look('sent with a warning');
    await call('reset');
    await page.waitForTimeout(100);
    await look('reset');
  },

  /** Several pages as steps and as tabs. */
  async pages({ page, step, show, patch, events }) {
    const need = { validation: { required: true } };
    const schema = (navigation) => ({
      navigation,
      pages: [
        { id: 'one', label: 'Một', description: 'Trang đầu', elements: [text('a', need)] },
        {
          ...{ id: 'two', label: 'Hai', elements: [text('b')] },
          rules: { visible: { field: 'a', operator: 'NOT_EQUAL', data: 'bỏ' } },
        },
        {
          id: 'three',
          elements: [text('c', need), { id: 'send', type: 'button', label: 'Gửi', action: 'submit' }],
        },
      ],
    });
    const look = async (what) => {
      await page.waitForTimeout(250);
      await step(what, [
        await plan(page),
        (await page.getByRole('status').allInnerTexts()).filter((text) => /Bước|\d\/\d/.test(text)),
        (await events()).filter(([name]) => name !== 'value'),
        await messages(page),
      ]);
    };
    for (const navigation of [
      { type: 'steps', linear: true },
      { type: 'steps' },
      { type: 'tabs' },
      undefined,
    ]) {
      const name = navigation ? navigation.type + (navigation.linear ? ' in order' : '') : 'below each other';
      await show('formRender', { schema: schema(navigation) });
      await look(name);
      if (!navigation) continue;
      if (navigation.type === 'steps') {
        await press(page, 'Tiếp');
        await look(name + ': next while empty');
        if (navigation.linear) {
          await field(page, 'a').fill('x');
          await press(page, 'Tiếp');
          await look(name + ': next');
        }
        await press(page, 'Tiếp');
        await look(name + ': last');
        await press(page, 'Gửi');
        await look(name + ': sent');
        await press(page, 'Trước');
        await look(name + ': back');
      }
      await patch({ activePageId: 'one' });
      await look(name + ': first page from outside');
      await patch({ value: { a: 'bỏ' } });
      await look(name + ': without the second page');
      await patch({ activePageId: 'three' });
      await look(name + ': last page from outside');
      await patch({ activePageId: 'nowhere' });
      await look(name + ': a page that does not exist');
    }
  },

  /** Lists of the application: their parameters, what a choice fills in, and what fails. */
  async catalogs({ page, step, show, patch, events }) {
    const list = (id, catalog, rest = {}) =>
      make(id, 'select', { options: { source: 'catalog', catalog, ...rest } });
    await show('formRender', {
      variables: { region: 'Nam' },
      schema: one([
        list('city', 'cities', {
          fill: [
            { field: 'zip', from: 'zip' },
            { field: 'area', from: 'region.name' },
            { field: 'size', from: 'size' },
          ],
        }),
        list('street', 'streets', { params: [{ name: 'city', value: { field: 'city' } }] }),
        list('south', 'cities', { params: [{ name: 'region', value: { variable: 'region' } }] }),
        list('north', 'cities', { params: [{ name: 'region', value: { value: 'Bắc' } }] }),
        list('lost', 'elsewhere'),
        list('failing', 'broken'),
        text('zip'),
        text('area'),
        make('size', 'number'),
      ]),
    });
    await page.waitForTimeout(300);
    const open = async (name) => {
      await field(page, name, 'combobox').click();
      await page.waitForTimeout(300);
      const found = await options(page).allInnerTexts();
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      return found.map((text) => text.trim());
    };
    await step(
      'loads',
      (await events()).filter(([name]) => name === 'load' || name === 'streets'),
    );
    for (const name of ['city', 'south', 'north', 'street']) await step('list ' + name, await open(name));
    await choose(page, 'city', 'Đà Nẵng');
    await step('chosen', [await last(page, 'value'), (await cells(page)).slice(-3)]);
    await step('streets', await open('street'));
    await choose(page, 'street', 'Đường 2');
    await step('street', await last(page, 'value'));
    await choose(page, 'city', 'Hà Nội');
    await step('another city', await last(page, 'value'));
    await step('its streets', await open('street'));
    await patch({ variables: { region: 'Bắc' } });
    await page.waitForTimeout(200);
    await step('another region', await open('south'));
    await patch({ value: { city: 'hcm', street: 'hcm-3', north: 'gone' }, viewed: true });
    await page.waitForTimeout(400);
    await step(
      'viewed',
      await page
        .locator('[data-element-id]')
        .evaluateAll((all) => all.slice(0, 4).map((cell) => cell.innerText.replace(/\s+/g, ' ').trim())),
    );
  },

  /** Elements without a value, and content of the application. */
  async elements({ page, step, show, patch, events }) {
    await show('formRender', {
      variables: { code: 'V1' },
      schema: one([
        { id: 'h', type: 'heading', text: 'Tiêu đề', level: 3 },
        { id: 'p', type: 'paragraph', text: 'Dòng 1\nDòng 2 <b>x</b>' },
        { id: 'n', type: 'notice', title: 'Lưu ý', text: 'Dòng 1\nDòng 2', color: 'warning' },
        { id: 'n2', type: 'notice', text: 'Tin', color: 'lạ' },
        { id: 'h5', type: 'heading', text: 'Mức lạ', level: 5 },
        { id: 'none', type: 'heading', text: '' },
        { id: 'c', type: 'quote', text: 'Lời trích', cite: 'Ai đó' },
        { id: 'd', type: 'divider' },
        { id: 'bt', type: 'button', label: 'In', action: 'custom', name: 'print', align: 'stretch' },
        { id: 'b2', type: 'button', label: 'Thiếu tên', action: 'custom' },
        { id: 'l', type: 'link', text: 'Tài liệu', href: 'https://example.com/a', newTab: true },
        { id: 'l2', type: 'link', text: 'Xấu', href: 'javascript:alert(1)' },
        { id: 'l3', type: 'link', text: 'Trong trang', href: '/x' },
        { id: 'l4', type: 'link', text: 'Nơi khác', href: '//other.vn' },
        { id: 'l5', type: 'link', text: 'Thư', href: 'mailto:a@b.vn' },
        {
          id: 'i',
          type: 'image',
          src: 'data:image/png;base64,iVBORw0KGgo=',
          alt: 'Ảnh',
          width: 40,
          caption: 'Chú thích',
        },
        { id: 'i2', type: 'image', src: 'javascript:alert(1)', alt: 'Xấu' },
        { id: 't', type: 'html', definition: 'terms', variables: { name: 'Lan' } },
        {
          ...{ id: 'q', type: 'html', definition: 'summary' },
          query: [{ name: 'code', value: { variable: 'code' } }],
        },
        { id: 'fill', type: 'html', content: 'Chào ${name}, ${gone}', variables: { name: '<b>Lan</b>' } },
        { id: 'own', type: 'html', content: '<p>Tự viết <i>a</i><img src=x onerror=alert(1)></p>' },
        { id: 'lost', type: 'html', definition: 'elsewhere' },
        { id: 'odd', type: 'something', label: 'Lạ' },
        null,
        'text',
      ]),
    });
    await page.waitForTimeout(400);
    const look = () =>
      page.locator('[data-element-id]').evaluateAll((all) =>
        all.map((cell) => [
          cell.dataset.elementId,
          // Angular draws the icon of a notice with the name of the icon.
          cell.innerText.replace(/^(warning_amber|info)\s|\s+/g, ' ').trim(),
          Math.round(cell.getBoundingClientRect().height / 40) > 0,
          ...[...cell.querySelectorAll('[role=note], [role=alert], [role=status], blockquote, hr, cite')].map(
            (node) => node.getAttribute('role') ?? node.localName,
          ),
          ...[...cell.querySelectorAll('a')].map((a) =>
            ['href', 'target', 'rel'].map((name) => a.getAttribute(name)).join('|'),
          ),
          ...[...cell.querySelectorAll('img')].map((img) => img.getAttribute('alt')),
          ...[...cell.querySelectorAll('[role=heading], h1, h2, h3, h4, h5, h6')].map(
            (node) => 'h' + (node.getAttribute('aria-level') ?? node.localName.slice(1)),
          ),
          cell.querySelector('b, i:not([class])')?.localName ?? '',
        ]),
      );
    for (const each of await look()) await step('element ' + each[0], each);
    await step('loads', await events());
    await patch({ variables: { code: 'V2' } });
    await page.waitForTimeout(300);
    await step('another code', [(await look()).find(([id]) => id === 'q'), await events()]);
  },
};
