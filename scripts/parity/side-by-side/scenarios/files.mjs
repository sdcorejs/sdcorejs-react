// Files, audit history and the entity picker, used with the mouse and the keyboard.
import ExcelJS from 'exceljs';

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

const flat = (text) => text.replace(/\s+/g, ' ').trim();
const file = (name, size = 10, mimeType = 'text/plain') => ({
  name,
  mimeType,
  buffer: Buffer.alloc(size, 'x'),
});
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAECAIAAAA8r+mnAAAAEklEQVR42mNk+M+AFTAxUAcAAIsAAQVQmNdCAAAAAElFTkSuQmCC',
  'base64',
);

export function accept(result) {
  result.accept(
    'uploadFile',
    'Angular also names the files at the start, after a refused file and twice after a removal. Here only changes count.',
    (input, angular, react) => {
      const [before, after] = [angular, react].map((text) => JSON.parse(text).flat());
      const changes = (events) => JSON.stringify(events.filter((event) => event?.[0] === 'model'));
      const files = (events) => JSON.stringify(events.filter((event) => event?.[0] === 'files').at(-1));
      return (
        changes(before) === changes(after) && (changes(after) === '[]' || files(before) === files(after))
      );
    },
  );
  result.accept(
    'entityPicker',
    'A pick that was cancelled is still checked when the dialog of Angular opens again, and Apply ignores it.',
    (input, angular, react) =>
      input === 'a pick that was cancelled' && angular === 'true' && react === 'false',
  );
}

export const scenarios = {
  async auditEngine({ page, step }) {
    const run = (before, after, options) =>
      page.evaluate(
        ([before, after, options]) =>
          window.sd
            .sdBuildAuditDiff(before, after, options ?? {})
            .map(({ kind, label, path, before, after }) => [
              kind,
              label,
              path,
              before ?? null,
              after ?? null,
            ]),
        [before, after, options],
      );
    const order = {
      code: 'A1',
      total: 5,
      paid: false,
      customer: { name: 'An', address: { city: 'Huế' } },
      tags: ['x', 'y'],
      lines: [
        { id: 1, name: 'Bút', amount: 2 },
        { id: 2, name: 'Vở', amount: 1 },
      ],
      note: null,
    };
    const next = {
      code: 'A1',
      total: 7,
      paid: true,
      customer: { name: 'An', address: { city: 'Vinh', street: 'Lê Lợi' } },
      tags: ['y', 'z', 'w'],
      lines: [
        { id: 2, name: 'Vở', amount: 4 },
        { id: 3, name: 'Kéo', amount: 1 },
      ],
      note: 'Gấp',
    };
    for (const [name, before, after, options] of [
      ['objects', order, next],
      ['all rows', order, next, { includeUnchanged: true }],
      ['backwards', next, order],
      ['the same', order, order],
      ['the same, all rows', order, order, { includeUnchanged: true }],
      ['created', null, order],
      ['removed', order, null],
      ['nothing', null, null],
      ['array keys', order, next, { arrayKeys: { lines: 'id' } }],
      ['array key for all', order, next, { arrayKey: 'id' }],
      ['ignored', order, next, { ignore: ['lines', 'customer.address.city'] }],
      [
        'fields',
        order,
        next,
        {
          fields: [
            { path: 'total', label: 'Tổng' },
            { path: 'customer.address.city', label: 'Tỉnh' },
          ],
        },
      ],
      ['values', 1, 2],
      ['other kinds', { a: 1, b: [1], c: { d: 1 }, e: '' }, { a: '1', b: { x: 1 }, c: 5, e: null }],
      ['empty values', { a: null, b: '', c: [], d: {} }, { a: undefined, b: null, c: null, d: null }],
      ['lists', [1, 2, 3], [3, 1]],
    ])
      await step(name, run(before, after, options));
  },

  async auditDiff({ page, step, show }) {
    const rows = () =>
      page
        .locator('[data-audit-row]')
        .evaluateAll((all) =>
          all.map((row) => [row.dataset.changeKind, row.innerText.replace(/\s+/g, ' ').trim()]),
        );
    const before = { name: 'An', age: 30, active: true, note: null, address: { city: 'Huế' } };
    const after = { name: 'Bình', age: 30, active: false, note: 'Mới', address: {} };
    for (const mode of ['table', 'detail-list']) {
      await show('auditDiff', { before, after, mode });
      await step(mode, rows());
      await show('auditDiff', { before, after, mode, options: { includeUnchanged: true } });
      await step(mode + ', all', rows());
      await show('auditDiff', { before, after: before, mode });
      await step(mode + ', nothing', page.locator('[data-audit-empty]').innerText());
    }
  },

  async importExcel({ page, step, show, call, events, wait }) {
    const book = async (rows) => {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Data');
      for (const row of rows) sheet.addRow(row);
      return Buffer.from(await workbook.xlsx.writeBuffer());
    };
    const open = async (option) => {
      await show(
        'importExcel',
        (data) => ({
          option: {
            ...data,
            accept: (items, { file }) => {
              window.sd.events.push(['accept', items, file.name]);
              return [];
            },
          },
        }),
        option,
      );
      await call('open');
      await page.getByRole('dialog').waitFor();
      await wait(300);
    };
    const pick = async (rows, button = 'Chọn tệp Excel') => {
      const chooser = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: button }).click();
      const buffer = await book(rows);
      await (
        await chooser
      ).setFiles({
        name: 'khach.xlsx',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        buffer,
      });
      await wait(900);
    };
    const issues = () =>
      page.locator('details li').evaluateAll((all) =>
        all.map((item) =>
          item.textContent
            .replace(/\s+/g, ' ')
            .replace(/^([^:]+): ?/, '$1: ')
            .trim(),
        ),
      );
    const counts = async () => {
      const all = [];
      for (const name of ['Tất cả', 'Hợp lệ', 'Cảnh báo', 'Lỗi'])
        // The icon of Angular is a word in a font of its own.
        all.push(
          flat(
            await page.getByRole('button', { name: new RegExp('^([a-z_]+ )?' + name) }).innerText(),
          ).replace(/^[a-z_]+ /, ''),
        );
      return all.join(' | ');
    };
    const columns = [
      { type: 'string', field: 'code', title: 'Mã', required: true, maxlength: 4 },
      { type: 'number', field: 'amount', title: 'Số lượng', min: 1, max: 10 },
      { type: 'bool', field: 'active', title: 'Dùng', parseToBool: true },
      { type: 'date', field: 'day', title: 'Ngày', format: 'dd/MM/yyyy' },
    ];
    await open({ columns });
    await pick([
      ['code', 'amount', 'active', 'day'],
      ['Mã', 'Số lượng', 'Dùng', 'Ngày'],
      ['A1', 2, 'true', '01/02/2026'],
      ['A2', 3, 'false', '15/12/2026'],
    ]);
    await step('good rows', [await counts(), await issues()]);
    await page.getByRole('button', { name: /Lưu$/ }).click();
    await wait(400);
    await step('sent', events());
    await open({ columns });
    await pick([
      ['code', 'amount', 'active', 'day'],
      ['Mã', 'Số lượng', 'Dùng', 'Ngày'],
      [null, 2, 'true', '01/02/2026'],
      ['A2345', 30, 'maybe', 'x'],
      ['A3', 'abc', '0', null],
      ['A4', 4, 1, null],
    ]);
    await step('rows with errors', [await counts(), await issues()]);
    await step('cannot be saved', page.getByRole('button', { name: /Lưu$/ }).isDisabled());
    await pick(
      [
        ['code', 'amount', 'active', 'day'],
        ['Mã', 'Số lượng', 'Dùng', 'Ngày'],
        ['A9', 9, null, null],
      ],
      'Đổi tệp',
    );
    await step('another file', counts());
    await step('nothing was sent', events());
    await open({ columns, limit: 1 });
    await pick([
      ['code', 'amount', 'active', 'day'],
      ['Mã', 'Số lượng', 'Dùng', 'Ngày'],
      ['A1', 2, null, null],
      ['A2', 2, null, null],
    ]);
    await step('too many rows', page.getByRole('button', { name: 'Chọn tệp Excel' }).count());
  },

  async previewImage({ page, step, show, events, wait }) {
    const picture = (color) =>
      `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60"><rect width="80" height="60" fill="${color}"/></svg>`)}`;
    const items = [
      { url: picture('red'), name: 'do.svg' },
      { url: picture('green'), name: 'xanh.svg' },
      { url: picture('blue'), name: 'lam.svg' },
    ];
    const at = async () =>
      (await page.locator('#stage').innerText()).match(/\d+\s*\/\s*\d+/)?.[0].replace(/\s/g, '');
    const focus = () => page.locator('sd-preview-image, .sd-preview-image').first().focus();
    await show('previewImage', { items });
    await wait(300);
    await events();
    await step('start', at());
    await focus();
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft']) {
      await page.keyboard.press(key);
      await wait(120);
      await step('key ' + key, [await at(), await events()]);
    }
    await show('previewImage', { items, loop: false, startIndex: 2 });
    await wait(300);
    await events();
    await step('starts at the last', at());
    await focus();
    await page.keyboard.press('ArrowRight');
    await wait(120);
    await step('no loop', [await at(), await events()]);
    await show('previewImage', { items: [] });
    await step('no images', page.getByRole('img').count());
  },

  async uploadFile({ page, step, show, patch, call, events, wait }) {
    const calls = (data) => ({
      ...data,
      upload: async (files, args) => {
        window.sd.events.push(['upload', files.map(({ name }) => name), args ?? null]);
        return files.map(({ name }) => 'id-' + name);
      },
      details: async (ids) =>
        ids.map((id) => ({
          idOrKey: id,
          name: 'Tệp ' + id + '.txt',
          fileName: 'Tệp ' + id + '.txt',
          extension: 'txt',
          size: 1024,
          cdn: 'data:text/plain,' + id,
        })),
    });
    /** New files have a random key. */
    const seen = async () =>
      (await events()).map(([name, value, more]) =>
        name === 'model'
          ? [name, value.map((key) => (/^(id-|\d)/.test(key) ? key : 'new'))]
          : [name, value, more],
      );
    const add = async (...files) => {
      const chooser = page.waitForEvent('filechooser');
      await page
        .getByRole('button', { name: /^(Tải lên|Thêm ảnh)$/ })
        .first()
        .click();
      await (await chooser).setFiles(files);
      await wait(400);
    };
    const shown = (name) => page.getByText(name, { exact: true }).count();
    await show('uploadFile', calls, { model: ['1', '2'], args: { order: 5 }, max: 4 });
    await wait(300);
    await step('files of the server', [await shown('Tệp 1.txt'), await shown('Tệp 2.txt')]);
    await step('events before anything happened', seen());
    await add(file('a.txt'), file('b.txt'));
    await step('two more', [await shown('a.txt'), await shown('b.txt'), await seen()]);
    await page.getByText('b.txt', { exact: true }).hover();
    await page.getByRole('button', { name: 'Xóa b.txt' }).click();
    await wait(300);
    const yes = page.getByRole('button', { name: /^(Đồng ý|Xác nhận|Xóa)$/ });
    if (await yes.count()) await yes.last().click();
    await wait(400);
    await step('one removed', [await shown('b.txt'), await seen()]);
    await page.evaluate(async () => window.sd.ref().upload());
    await wait(200);
    await step('sent', seen());
    await show('uploadFile', calls, { model: [], maxSize: 0.001, extensions: ['txt'] });
    await add(file('big.txt', 2000), file('other.exe'), file('good.txt'));
    await step('checks', [await shown('good.txt'), await seen()]);
    await show('uploadFile', calls, { model: [], max: 1 });
    await add(file('one.txt'));
    await seen();
    await patch({ disabled: true });
    await step('locked', page.getByRole('button', { name: 'Xóa one.txt' }).count());
    await show('uploadFile', calls, { model: [], type: 'image', maxWidth: 4 });
    await add({ name: 'wide.png', mimeType: 'image/png', buffer: png });
    await step('an image that is too wide', seen());
    void call;
  },

  async entityPicker({ page, step, show, events, wait }) {
    const people = (data) => {
      const all = ['An', 'Bình', 'Chi', 'Dũng', 'Em'].map((name, index) => ({
        id: index + 1,
        name,
        team: index % 2 ? 'Nam' : 'Bắc',
      }));
      return {
        ...data,
        disabledEntity: data.locked ? ({ id }) => id === data.locked : undefined,
        columns: [
          { type: 'string', field: 'name', title: 'Tên', sortable: true },
          { type: 'string', field: 'team', title: 'Đội' },
        ],
        provider: {
          load: async ({ query, pageIndex, pageSize, orderBy, orderDirection }) => {
            window.sd.events.push([
              'load',
              {
                pageIndex,
                pageSize,
                orderBy,
                orderDirection,
                search: query.search,
                filters: query.filters.length,
              },
            ]);
            if (data.fails && !window.failed) {
              window.failed = true;
              throw new Error('offline');
            }
            const found = all.filter(({ name }) => name.toLowerCase().includes(query.search.toLowerCase()));
            if (orderBy) found.sort((a, b) => (orderDirection === 'DESC' ? b.id - a.id : a.id - b.id));
            const start = pageIndex * pageSize;
            return {
              items: found.slice(start, start + pageSize).map((item) => ({ ...item })),
              total: found.length,
            };
          },
          hydrate: async (keys) => {
            window.sd.events.push(['hydrate', [...keys]]);
            return all.filter(({ id }) => keys.includes(id));
          },
        },
      };
    };
    const trigger = page.locator('[data-entity-picker-trigger]');
    const field = async () => flat(await trigger.innerText());
    const button = (name) => page.getByRole('button', { name, exact: true });
    const row = (name) => page.getByRole('row', { name: new RegExp(name) });
    const pick = async (name) => {
      await row(name).locator('input').first().click();
      await wait(80);
    };
    const open = async () => {
      await trigger.click();
      await row('.').nth(1).waitFor();
      await wait(350);
    };
    const settle = () => wait(450);
    await show('entityPicker', people, { model: 5 });
    await settle();
    await step('a name for a key', field());
    await open();
    await step('requests before a pick', events());
    await pick('Bình');
    await button('Áp dụng').click();
    await settle();
    await step('apply', [await field(), (await events()).filter(([name]) => name !== 'hydrate')]);
    await page
      .getByRole('button', { name: /^Xo?[áóaà]/i })
      .first()
      .click();
    await settle();
    await step('clear', events());

    await show('entityPicker', people, { model: [5], multiple: true, locked: 1 });
    await settle();
    await open();
    await events();
    await step('locked rows', row('An').locator('input').first().isDisabled());
    await pick('Bình');
    await page
      .getByRole('button', { name: /trang (sau|tiếp|kế)/i })
      .first()
      .click();
    await settle();
    await step('next page', events());
    await page.locator('thead input[type=checkbox]').first().click();
    await wait(80);
    await pick('Chi');
    await button('Áp dụng').click();
    await settle();
    await step(
      'keys of several pages',
      (await events()).filter(([name]) => name !== 'hydrate'),
    );

    await open();
    await events();
    const bar = page.getByRole('dialog').getByRole('combobox').first();
    await bar.fill('i');
    await bar.press('Enter');
    await settle();
    // Angular waits for its Search button. Here Enter is enough.
    const search = page.getByRole('button', { name: 'Tìm kiếm', exact: true });
    await settle();
    if (await search.count()) await search.click();
    await settle();
    await step('search', [
      (await events()).filter(([name]) => name === 'load').at(-1),
      await row('Chi').count(),
      await row('Dũng').count(),
    ]);
    await button('Thêm mới').click();
    await step(
      'add',
      (await events()).filter((name) => name === 'add'),
    );

    await show('entityPicker', people, { model: 5 });
    await settle();
    await open();
    await events();
    await pick('Bình');
    await page.getByRole('button', { name: /^H[uủ][ỷy]$/ }).click();
    await settle();
    await step('cancel', [await field(), await events()]);
    await open();
    await step('a pick that was cancelled', row('Bình').locator('input').first().isChecked());

    await show('entityPicker', people, { fails: true });
    await trigger.click();
    await settle();
    await step('a failed page', events());
    await page.getByRole('button', { name: 'Thử lại' }).first().click();
    await settle();
    await step('once more', [await row('An').count(), await events()]);

    for (const props of [{ readonly: true }, { disabled: true }]) {
      await show('entityPicker', people, { model: 2, ...props });
      await settle();
      await trigger.click({ force: true });
      await wait(200);
      await step(Object.keys(props)[0], [await field(), await page.getByRole('dialog').count()]);
    }
    await show('entityPicker', people, { model: 2, viewed: true });
    await settle();
    await step('view', flat(await page.locator('#stage').innerText()));
  },
};
