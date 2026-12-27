// The builder of a form.

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

export function accept(result) {
  result.accept(
    'load',
    'Angular shows nothing of a page with an entry that is no element, and fails on the next change.',
    (step, angular, react) => step.startsWith('broken entries') && angular !== react,
  );
}

const half = { span: { desktop: 6, tablet: 6, mobile: 12 } };
const seed = (rest = {}) => ({
  pages: [
    {
      id: 'p1',
      elements: [
        {
          ...{ id: 'g', type: 'group', label: 'Người mua', icon: 'person' },
          elements: [
            {
              ...{ id: 'name', type: 'textfield', key: 'name', label: 'Họ tên' },
              ...{ layout: half, validation: { required: true } },
            },
            { id: 'mail', type: 'textfield', subtype: 'email', key: 'mail', label: 'Email', layout: half },
          ],
        },
        {
          ...{ id: 'amount', type: 'number', key: 'amount', label: 'Số tiền' },
          ...{ layout: half, validation: { min: 0 } },
        },
        { id: 'day', type: 'datetime', key: 'day', label: 'Ngày', layout: half },
        {
          ...{ id: 'note', type: 'textarea', key: 'note', label: 'Ghi chú' },
          rules: { visible: { field: 'name', operator: 'NOT_NULL' } },
        },
      ],
    },
  ],
  variables: [{ key: 'user', label: 'Người dùng' }],
  ...rest,
});

/** The parts that both pages mark in the same way. */
async function builder({ page, step, show }) {
  await page.setViewportSize({ width: 1600, height: 950 });
  const item = (id) => page.locator(`[data-fb-item="${id}"]`);
  const field = (name, role = 'textbox') => page.getByRole(role, { name: new RegExp('^' + name) }).first();
  const pause = (ms = 100) => page.waitForTimeout(ms);
  /** The last schema. Ids and the random end of a key differ between two runs. */
  const schema = async () => {
    const value = await page.evaluate(
      () => window.sd.events.filter((event) => event?.[0] === 'schema').at(-1)?.[1],
    );
    const ids = new Map();
    const short = (id) => ids.get(id) ?? (ids.set(id, '#' + ids.size), ids.get(id));
    return JSON.parse(
      JSON.stringify(value ?? null)
        .replace(/"id":"([^"]+)"/g, (_, id) => `"id":"${short(id)}"`)
        .replace(/_[a-z0-9]{6}"/g, '_random"'),
    );
  };
  /** Rows and elements of the page, with the width of each in columns of 24. */
  const canvas = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('[data-fb-row]')].map((row) =>
        [...row.querySelectorAll(':scope > [data-fb-item]')].map((node) => {
          const card = node.querySelector('[data-fb-card]');
          const width = node.getBoundingClientRect().width / row.getBoundingClientRect().width;
          return [
            card.getAttribute('aria-label'),
            Math.round(width * 24),
            card.getAttribute('aria-pressed') === 'true' ? 'selected' : '',
          ].join('|');
        }),
      ),
    );
  const changes = () =>
    page.evaluate(() => window.sd.events.filter((event) => event?.[0] === 'schema').length);
  return {
    ...{ item, field, pause, schema, canvas },
    card: (id) => item(id).locator('[data-fb-card]').first(),
    start: (value = seed()) => show('formBuilder', { schema: value }),
    look: async (what) => {
      await step(what + ': schema', await schema());
      await step(what + ': canvas', await canvas());
      await step(what + ': changes', await changes());
    },
    add: async (id) => {
      await page.locator(`[data-palette-id="${id}"]`).click();
      await pause();
    },
    key: async (key) => {
      await page.keyboard.press(key);
      await pause();
    },
    tab: async (name) => {
      await page.getByRole('tab', { name, exact: true }).last().click();
      await pause(200);
    },
    type: async (name, value) => {
      await field(name).fill(value);
      await page.keyboard.press('Tab');
      await pause();
    },
    flip: async (name) => {
      await page.getByRole('switch', { name, exact: true }).first().click();
      await pause();
    },
    choose: async (name, option) => {
      await field(name, 'combobox').click();
      const all = page.locator('mat-option, .ant-select-item-option').locator('visible=true');
      await all.filter({ hasText: option }).first().click();
      await pause(350);
    },
    /** Answers the question that is open. */
    answer: async (name) => {
      await page.getByRole('dialog').last().getByRole('button', { name, exact: true }).click();
      await pause(450);
    },
    question: async () => {
      await pause(400);
      const words = await page.getByRole('dialog').last().innerText();
      // Angular draws the icon of a question with the name of the icon.
      return words.replace(/^(delete|check_circle)\s|\s+/g, ' ').trim();
    },
    async drag(from, to, [x, y]) {
      const start = await from.boundingBox();
      const box = await to.boundingBox();
      const at = [start.x + start.width / 2, start.y + start.height / 2];
      await page.mouse.move(...at);
      await page.mouse.down();
      await page.mouse.move(at[0] + 12, at[1] + 12, { steps: 3 });
      await page.mouse.move(box.x + box.width * x, box.y + box.height * y, { steps: 8 });
      await pause(60);
      await page.mouse.up();
      await pause(150);
    },
  };
}

export const scenarios = {
  /** Everything of the palette, by a click. */
  async palette(tools) {
    const { page, step } = tools;
    const { start, add, look, pause } = await builder(tools);
    await start({ pages: [] });
    const entries = page.locator('[data-palette-id]');
    const ids = await entries.evaluateAll((all) => all.map((node) => node.getAttribute('data-palette-id')));
    await step('entries', ids);
    for (const id of ids) {
      await start({ pages: [] });
      await add(id);
      await look('add ' + id);
    }
    await start();
    for (const term of ['ngay', 'EMAIL', 'json', 'zzz', '']) {
      await page.getByRole('searchbox').or(page.getByPlaceholder(/^Tìm/)).first().fill(term);
      await pause(200);
      await step(
        'search ' + term,
        await entries.evaluateAll((all) =>
          all
            .filter((node) => node.getClientRects().length)
            .map((node) => node.getAttribute('data-palette-id')),
        ),
      );
    }
  },

  /** The keys of a card, undo and redo, and the question before something goes. */
  async keys(tools) {
    const { step } = tools;
    const { start, card, key, look, add, answer, question } = await builder(tools);
    await start();
    await look('start');
    await card('amount').focus();
    for (const name of [
      ...['Enter', 'Alt+ArrowUp', 'Alt+ArrowUp', 'Alt+ArrowDown', 'Alt+ArrowDown', 'Control+d'],
      ...['Control+z', 'Control+z', 'Control+Shift+z', 'Control+y', 'Control+z'],
    ]) {
      await key(name);
      await look(name);
    }
    await card('mail').click();
    await key('Delete');
    await look('delete a field nobody uses');
    await key('Control+z');
    await look('back');
    await card('name').click();
    await key('Delete');
    await step('question', await question());
    await answer('Hủy');
    await look('kept');
    await card('name').click();
    await key('Delete');
    await question();
    await answer('Xóa');
    await look('gone');
    await card('g').click();
    await add('email');
    await look('added into the group');
    await card('g').click();
    await key('Escape');
    await add('email');
    await look('added without a selection');
  },

  /** With the pointer: from the palette, between rows, beside a field and into a group. */
  async pointer(tools) {
    const { page } = tools;
    const { start, card, item, look, drag } = await builder(tools);
    const entry = page.locator('[data-palette-id=email]');
    for (const [what, target, at] of [
      ['above a row', 'amount', [0.5, 0.05]],
      ['left of a field', 'amount', [0.03, 0.5]],
      ['right of a field', 'amount', [0.97, 0.5]],
      ['below a row', 'note', [0.5, 0.95]],
      ['right in a group', 'mail', [0.97, 0.5]],
      ['left in a group', 'name', [0.03, 0.5]],
    ]) {
      await start();
      await drag(entry, item(target), at);
      await look('new ' + what);
      await start();
      await drag(card('day'), item(target), at);
      await look('move ' + what);
    }
    await start();
    await drag(card('note'), item('name'), [0.5, 0.05]);
    await look('a wide field into the group');
    await start();
    await drag(card('g'), item('note'), [0.5, 0.95]);
    await look('the group to the end');
  },

  /** The width of a field with its edge, on each device. */
  async width(tools) {
    const { page } = tools;
    const { start, card, item, look, pause } = await builder(tools);
    await start();
    for (const device of ['Desktop', 'Tablet', 'Mobile']) {
      await page.getByRole('radio', { name: device }).first().click({ force: true });
      await pause(300);
      await card('note').click();
      const { width: row } = await item('note').boundingBox();
      for (const part of [0.5, 0.25, 0.9, 0.02]) {
        const { x, y, width, height } = await item('note').boundingBox();
        await page.mouse.move(x + width - 4, y + height / 2);
        await page.mouse.down();
        await page.mouse.move(x + row * part, y + height / 2, { steps: 8 });
        await page.mouse.up();
        await pause(150);
        await look(`${device} ${part}`);
      }
    }
  },

  /** Pages: more of them, their order, a copy, their settings and the navigation between them. */
  async pages(tools) {
    const { page, step } = tools;
    const { start, look, type, question, answer, pause, choose, flip } = await builder(tools);
    await start();
    const strip = page.getByRole('group', { name: 'Các trang biểu mẫu' });
    const open = async (name) => {
      await strip
        .getByRole('button', { name: new RegExp('^' + name) })
        .first()
        .click();
      await pause();
    };
    const act = async (name) => {
      // The menu of the page that is open is the only small button in the strip.
      await strip.locator('button:not([aria-pressed]):visible').first().click();
      await pause(300);
      await page.getByRole('menuitem', { name: new RegExp(name + '$') }).click();
      await pause(350);
    };
    const add = async () => {
      await strip.getByRole('button', { name: /Thêm trang$/ }).click();
      await pause();
    };
    await add();
    await look('second page');
    await type('Tiêu đề', 'Giao hàng');
    await type('Mô tả', 'Nơi nhận');
    await look('its texts');
    await add();
    await type('Tiêu đề', 'Cuối');
    await act('Chuyển sang trái');
    await look('to the left');
    await act('Chuyển sang phải');
    await look('to the right');
    await open('Trang 1');
    await look('back on the first page');
    await act('Nhân bản');
    await look('a copy');
    await act('Xóa');
    await step('question', await question());
    await answer('Xóa');
    await look('without the copy');
    await page.getByRole('button', { name: 'Thiết lập biểu mẫu' }).first().click();
    await pause();
    await choose('Điều hướng', 'Steps').catch(() =>
      page.getByRole('radio', { name: 'Steps' }).first().click({ force: true }),
    );
    await pause();
    await look('steps');
    await flip('Kiểm tra các bước trước');
    await look('in order');
  },

  /** Schemas that are damaged, or of another version: what is on the page, and what the first change writes. */
  async load(tools) {
    const { start, add, look, pause } = await builder(tools);
    const make = (elements, rest) => ({ pages: [{ id: 'p1', elements }], ...rest });
    const text = (id, rest) => ({ id, type: 'textfield', key: id, label: id, ...rest });
    for (const [name, value] of Object.entries({
      nothing: undefined,
      'no value': null,
      'an empty object': {},
      'no elements': { pages: [{ id: 'p1' }] },
      'no pages': { pages: [], variables: [{ key: 'a', label: 'A' }], other: 1 },
      'an unknown element': make([text('a'), { id: 'x', type: 'something', extra: { b: 1 } }, text('b')]),
      'an unknown property': make([text('a', { extra: 'kept' })], { version: 9 }),
      'the same id twice': make([text('a'), text('a')]),
      'the same key twice': make([text('a'), text('b', { key: 'a' })]),
      'no id': make([{ type: 'textfield', key: 'a', label: 'A' }]),
      'odd spans': make([
        text('a', { layout: { span: { desktop: 40 } } }),
        text('b', { layout: { span: { desktop: 2.6 } } }),
        text('c', { layout: { span: { desktop: 'x' }, newRow: true } }),
        text('d', { layout: null }),
      ]),
      'a group in a group': make([
        { id: 'g', type: 'group', elements: [{ id: 'h', type: 'group', elements: [text('a')] }] },
      ]),
      'broken entries': make([null, 'text', 5, text('a'), {}]),
      'rows of another device': make([
        text('a', { layout: { span: { desktop: 6, tablet: 12, mobile: 3 } } }),
        text('b', { layout: { span: { desktop: 6, tablet: 4, mobile: 3 } } }),
        text('c', { layout: { span: { desktop: 6, tablet: 4, mobile: 3 } } }),
      ]),
    })) {
      await start(value);
      await pause();
      await look(name);
      await add('email');
      await look(name + ', and a field');
    }
  },

  /** The settings of an element, by their names. */
  async settings(tools) {
    const { page, step } = tools;
    const { start, card, tab, type, flip, choose, look, question, answer, pause } = await builder(tools);
    await start();
    await card('name').click();
    await tab('Chung');
    await type('Nhãn hiển thị', 'Tên đầy đủ');
    await look('label');
    await flip('Bắt buộc');
    await look('not required');
    await type('Nhãn hiển thị', '');
    await look('no label');
    await tab('Dữ liệu');
    await type('Mã trường', 'fullName');
    await page.getByRole('button', { name: 'Đổi mã' }).first().click();
    await step('question of the key', await question());
    await answer('Có');
    await look('another key');
    await tab('Quy tắc');
    await flip('Vô hiệu');
    await look('disabled');
    await tab('Bố cục');
    await choose('Nhóm chứa', 'Không thuộc nhóm');
    await look('out of the group');
    await card('g').click();
    await tab('Chung');
    await type('Nhãn hiển thị', 'Bên mua');
    await page.getByRole('button', { name: 'success' }).click();
    await pause();
    await look('group');
  },
};
