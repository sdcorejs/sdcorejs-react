// The table: links, the setup window, stored choices, grouped columns, details and commands.

import { readFileSync } from 'node:fs';
import Excel from 'exceljs';

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

const titles = [
  'Mã đơn',
  'Khách hàng',
  'Nhóm tiền',
  'Đơn giá',
  'Số lượng',
  'Trạng thái',
  'Ghi chú',
  'Tên mới',
];
const filter = (own = {}) => ({
  hideInlineFilter: true,
  search: {
    containFields: ['code'],
    filters: [
      { field: 'zone', title: 'Khu vực', type: 'string' },
      { field: 'shop', title: 'Cửa hàng', type: 'string', default: 'A' },
      { field: 'day', title: 'Ngày hẹn', type: 'string', invisible: true },
    ],
  },
  ...own,
});

/** What the scenarios read from a table. */
function tools({ page, step, events, wait }) {
  // Angular waits up to half a second before it reads again after a change.
  const settled = () => wait(800);
  const table = {
    settled,
    /** The parameter of the table in the address. */
    address: async () => {
      const value = new URL(page.url()).searchParams.get('table-demo');
      return value && JSON.parse(value);
    },
    headers: () =>
      page.evaluate(
        (titles) =>
          [...document.querySelectorAll('#stage th, #stage [role=columnheader]')]
            .filter((node) => node.getBoundingClientRect().height > 0)
            .map((node) => titles.find((title) => node.textContent.includes(title)))
            .filter(Boolean),
        titles,
      ),
    /** The text of the rows, without the buttons. */
    rows: () =>
      page.evaluate(() =>
        [...document.querySelectorAll('#stage tbody tr')]
          .filter((row) => /DH-\d/.test(row.textContent) && row.getBoundingClientRect().height > 0)
          .map((row) =>
            [...row.querySelectorAll('td')]
              .filter((cell) => !cell.querySelector('button'))
              .map((cell) => cell.textContent.replace(/\s+/g, ' ').trim())
              .filter(Boolean)
              .join(' | '),
          ),
      ),
    /**
     * Every line of the table: rows, group headings, subtotals and the total, without buttons and icons. Angular
     * writes numbers in English on this page and React in Vietnamese, so numbers lose their separators.
     */
    lines: () =>
      page.evaluate(() =>
        [...document.querySelectorAll('#stage tbody tr, #stage tfoot tr')]
          .filter((row) => row.getBoundingClientRect().height > 0)
          .map((row) =>
            [...row.querySelectorAll('td')]
              .map((cell) => {
                const copy = cell.cloneNode(true);
                for (const node of copy.querySelectorAll('button, mat-icon, sd-icon, svg, input'))
                  node.remove();
                return copy.textContent
                  .replace(/\s+/g, ' ')
                  .replace(/(\d)[.,](?=\d)/g, '$1')
                  .trim();
              })
              .filter(Boolean)
              .join(' | '),
          )
          .filter(Boolean),
      ),
    /** The checkboxes of the lines: true, false, or "mixed". */
    checks: () =>
      page
        .locator('#stage tbody input[type=checkbox]')
        .evaluateAll((all) => all.map((box) => (box.indeterminate ? 'mixed' : box.checked))),
    /** Requests and address after a change. */
    after: async (label) => {
      await settled();
      await step(label + ': requests', events());
      await step(label + ': address', table.address());
    },
    /** Load the page again, with a link when there is one, and show the table. */
    visit: async (show, props, state) => {
      const url = new URL(page.url());
      url.search = state ? '?' + new URLSearchParams({ 'table-demo': state }) : '';
      await page.goto(url.href);
      await page.locator('html[data-ready=true]').waitFor({ state: 'attached', timeout: 20_000 });
      await show('table', props);
      await settled();
    },
    open: async () => {
      await page.getByRole('button', { name: /Thiết lập/ }).click();
      await page.getByRole('dialog').waitFor();
      await settled();
    },
    list: () =>
      page
        .getByRole('dialog')
        .getByRole('checkbox')
        .evaluateAll((boxes) =>
          boxes.map((box) => {
            const name =
              box.getAttribute('aria-label') ??
              (box.labels?.[0]?.textContent ||
                document.getElementById(box.getAttribute('aria-labelledby'))?.textContent);
            return [name?.replace(/\s+/g, ' ').trim(), box.checked];
          }),
        ),
    press: async (name) => {
      await page.getByRole('dialog').first().getByRole('button', { name, exact: true }).click();
      await settled();
    },
    field: (name) => page.getByLabel(name, { exact: true }).and(page.locator('input')).first(),
    fill: async (name, value, key = 'Enter') => {
      await table.field(name).fill(value);
      await table.field(name).press(key);
    },
  };
  return table;
}

export const scenarios = {
  async links(all) {
    const { step, show, events } = all;
    const { visit, headers, rows, address } = tools(all);
    const props = { sync: true, option: { filter: filter() } };
    const links = {
      none: undefined,
      everything:
        '{"q":{"t":"DH","f":{"zone":"Bắc"}},"c":{"price":20,"state":["new"]},"s":["price","desc"],"p":2,"z":10}',
      'a cleared default': '{"q":{"f":{"shop":null}}}',
      'unknown parts': '{"q":{"f":{"nope":1}},"c":{"nope":1,"money":2},"s":["note","asc"],"p":0,"z":7,"x":1}',
      'the defaults': '{"q":{"f":{"shop":"A"}},"z":5}',
      'not JSON': '{oops',
      'a list': '[1,2]',
      'an operator nobody offers': '{"c":{"code":"x"},"o":{"code":"EQUAL"}}',
    };
    for (const [name, state] of Object.entries(links)) {
      await visit(show, props, state);
      await step(name + ': requests', events());
      await step(name + ': address', address());
      await step(name + ': table', [await headers(), await rows()]);
    }
  },

  async writes(all) {
    const { page, step, show } = all;
    const { visit, after, fill, settled } = tools(all);
    await visit(show, { sync: true, option: { filter: filter() } });
    await after('start');
    await fill('Khu vực', 'Nam');
    await after('a filter');
    await fill('Cửa hàng', '');
    await after('a cleared default');
    await page.locator('#stage').getByText('Đơn giá').first().click();
    await after('sort');
    await page.locator('#stage').getByText('Đơn giá').first().click();
    await after('sort down');
    await page.getByRole('button', { name: /Trang sau|Trang tiếp|Trang kế/ }).click();
    await after('the next page');
    await page.evaluate(() => window.sd.events.splice(0));
    await page.goBack().catch(() => {});
    await settled();
    await step('back leaves the page', page.url().includes('table-demo'));
  },

  async setup(all) {
    const { page, step, show, events } = all;
    const { visit, open, list, press, headers, rows, field, settled } = tools(all);
    await visit(show, { option: { config: { visible: true }, filter: { hideInlineFilter: true } } });
    await step('start', [await headers(), await rows(), await events()]);
    await open();
    await step('the columns', list());
    await step('the count', page.getByText(/Hiện \d\/\d/).innerText());
    await page.getByRole('checkbox', { name: /Khách hàng/ }).click();
    await page.getByRole('checkbox', { name: /Ghi chú/ }).click();
    await step('after two choices', [await list(), await page.getByText(/Hiện \d\/\d/).innerText()]);
    await press('Bỏ qua');
    await step('skipped', [await headers(), await events()]);
    await open();
    await step('starts again', list());
    await page.getByRole('checkbox', { name: /Khách hàng/ }).click();
    await page.getByRole('checkbox', { name: /Ghi chú/ }).click();
    await press('Áp dụng');
    await step('applied', [await headers(), await rows(), await events()]);
    await step('customized', page.getByText('Đang dùng thiết lập riêng').count());
    await open();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /^Mã đơn/ })
      .click();
    await settled();
    await step('details', [
      await field('Tiêu đề cột').inputValue(),
      await field('Rộng').inputValue(),
      await page
        .getByRole('switch')
        .evaluateAll((all) => all.map((item) => item.getAttribute('aria-checked') === 'true')),
    ]);
    await field('Tiêu đề cột').fill('Tên mới');
    await step('the original title', page.getByText(/Gốc/).innerText());
    for (const width of ['200', '-5', '0', '', '12.6']) {
      await field('Rộng').fill(width);
      await field('Tiêu đề cột').focus();
      await step('width ' + width, field('Rộng').inputValue());
    }
    await field('Rộng').fill('210');
    await press('Áp dụng');
    await step('renamed', headers());
    await step(
      'the width',
      page.evaluate(() =>
        Math.round(
          [...document.querySelectorAll('#stage th')]
            .find((node) => node.textContent.includes('Tên mới') && node.getBoundingClientRect().height > 0)
            .getBoundingClientRect().width,
        ),
      ),
    );
    await events();
    await open();
    await press('Khôi phục mặc định');
    await step('asks first', page.getByRole('dialog').count());
    await page.getByRole('dialog').last().getByRole('button').last().click();
    await settled();
    await step('restored', [
      await headers(),
      (await events()).length,
      await page.getByText('Đang dùng thiết lập riêng').count(),
    ]);
  },

  async order(all) {
    const { page, step, show, focus } = all;
    const { visit, open, list, press, headers } = tools(all);
    await visit(show, { option: { config: { visible: true }, filter: { hideInlineFilter: true } } });
    await open();
    const live = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('[role=dialog] [aria-live], .cdk-overlay-container [aria-live]')]
          .map((node) => node.textContent.trim())
          .filter(Boolean),
      );
    const handle = page.getByRole('button', { name: /Kéo để đổi thứ tự cột: Mã đơn/ });
    await handle.focus();
    for (const key of [
      'ArrowDown',
      'Space',
      'ArrowUp',
      'ArrowDown',
      'ArrowDown',
      'Escape',
      'Enter',
      'ArrowDown',
    ]) {
      await page.keyboard.press(key);
      await step(key, [await live(), await list(), await focus()]);
    }
    await page.keyboard.press('Enter');
    await step('dropped', [await live(), await focus()]);
    await press('Áp dụng');
    await step('applied', headers());
  },

  async filterSetup(all) {
    const { page, step, show, events } = all;
    const { visit, open, press, fill, settled, address } = tools(all);
    await visit(show, { sync: true, option: { config: { visible: true }, filter: filter() } });
    await fill('Khu vực', 'Nam');
    await settled();
    await events();
    await open();
    await page.getByRole('tab', { name: 'Bộ lọc' }).click();
    const state = async () => [
      await page
        .getByRole('radio')
        .evaluateAll((all) => all.map((item) => [item.value, item.checked, item.disabled])),
      await page
        .getByRole('switch')
        .evaluateAll((all) =>
          all.map((item) => [
            (
              item.getAttribute('aria-label') ??
              (item.labels?.[0]?.textContent ||
                document.getElementById(item.getAttribute('aria-labelledby'))?.textContent)
            )?.trim(),
            item.getAttribute('aria-checked') === 'true',
          ]),
        ),
    ];
    await step('the choices', state());
    await page.getByRole('switch', { name: 'Khu vực' }).click();
    await page.getByRole('switch', { name: 'Ngày hẹn' }).click();
    await press('Áp dụng');
    await step('a field that filters is turned off', [
      await events(),
      await address(),
      await page.getByRole('textbox', { name: 'Khu vực' }).count(),
      await page.getByRole('textbox', { name: 'Ngày hẹn' }).count(),
      await page.getByText('Đã bỏ').count(),
    ]);
    await open();
    await page.getByRole('tab', { name: 'Bộ lọc' }).click();
    await page.getByRole('radio', { name: /Thanh bộ lọc/ }).check({ force: true });
    await step('the filter bar', state());
    await press('Áp dụng');
    await step('on the table', [
      await events(),
      await page.locator('#stage').getByRole('combobox').first().isVisible(),
      await page.getByText('Đang dùng thiết lập riêng').count(),
    ]);
  },

  async stored(all) {
    const { page, step, show, events } = all;
    const { visit, open, press, fill, settled, headers, field, address } = tools(all);
    const option = {
      key: 'orders',
      config: { visible: true },
      filter: filter({ key: 'orders', cacheable: true }),
    };
    await visit(show, { sync: true, option });
    await open();
    await page.getByRole('checkbox', { name: /Khách hàng/ }).click();
    await press('Áp dụng');
    await fill('Khu vực', 'Nam');
    await settled();
    await fill('Cửa hàng', '');
    await settled();
    await events();
    await visit(show, { sync: true, option });
    await step('the next visit', [
      await headers(),
      await events(),
      await address(),
      await field('Khu vực').inputValue(),
      await field('Cửa hàng').inputValue(),
    ]);
    await visit(show, { sync: true, option }, '{"q":{"f":{"zone":"Bắc"}}}');
    await step('a link wins', [await headers(), await events(), await address()]);
    await visit(show, { sync: true, option });
    await step('and stays', [await events(), await address()]);
    await visit(show, {
      option: { ...option, columns: { customer: { title: 'Tên mới' }, state: { hidden: true } } },
    });
    await step('another option', headers());
  },

  async groups(all) {
    const { page, step, show, events } = all;
    const { visit, headers, rows, settled } = tools(all);
    for (const kind of ['local', 'server']) {
      await visit(show, {
        option: { kind, index: { enabled: true }, columns: { price: { filter: { default: 30 } } } },
      });
      await step(kind, [await headers(), await rows(), await events()]);
      const field = page.locator('[data-autoid$="-inline-price"]').first();
      await step(kind + ': the field', field.isVisible());
      await page.locator('#stage').getByText('Khách hàng').first().click();
      await settled();
      await step(kind + ': sorted', [await rows(), await events()]);
    }
  },

  async resize(all) {
    const { page, step, show, events } = all;
    const { visit, settled } = tools(all);
    const option = {
      key: 'sizes',
      config: { visible: true, resizable: true },
      filler: { enabled: true },
      filter: { hideInlineFilter: true },
      columns: { customer: { minWidth: '120px', maxWidth: '200px' } },
    };
    const width = (title) =>
      page.evaluate((title) => {
        const cell = [...document.querySelectorAll('#stage th')].find((node) =>
          node.textContent.includes(title),
        );
        return Math.round(cell.getBoundingClientRect().width);
      }, title);
    const drag = async (title, by) => {
      const box = await page.locator('#stage th').filter({ hasText: title }).first().boundingBox();
      await page.mouse.move(box.x + box.width - 3, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width - 3 + by / 2, box.y + box.height / 2);
      await page.mouse.move(box.x + box.width - 3 + by, box.y + box.height / 2);
      await page.mouse.up();
      await settled();
    };
    await visit(show, { option });
    await events();
    await step('start', [await width('Mã đơn'), await width('Khách hàng'), await width('Đơn giá')]);
    for (const [title, by] of [
      ['Mã đơn', 40],
      ['Khách hàng', 200],
      ['Khách hàng', -200],
      ['Đơn giá', 30],
    ]) {
      await drag(title, by);
      await step(title + ' by ' + by, [await width(title), await events()]);
    }
    await visit(show, { option });
    await step('the next visit', [await width('Mã đơn'), await width('Khách hàng')]);
    await step('a column of a group', width('Đơn giá'));
  },

  async commands(all) {
    const { page, step, show, events } = all;
    const { visit, settled } = tools(all);
    await visit(show, { option: { commands: { align: 'right' }, filter: { hideInlineFilter: true } } });
    await step('buttons', [
      await page.locator('#stage tbody').getByRole('button', { name: 'Sửa' }).count(),
      await page.locator('#stage tbody').getByRole('button', { name: 'Khác', exact: true }).count(),
      await page.locator('#stage tbody').getByRole('button', { name: 'Ẩn' }).count(),
    ]);
    await events();
    await page.getByRole('button', { name: 'Sửa' }).nth(3).click();
    await step('a command', events());
    for (const row of [0, 1]) {
      await page.locator('#stage tbody').getByRole('button', { name: 'Khác', exact: true }).nth(row).click();
      await settled();
      await step(
        'menu ' + row,
        page
          .getByRole('menuitem')
          .evaluateAll((all) =>
            all
              .filter((item) => item.getBoundingClientRect().height > 0)
              .map((item) => [
                ['In phiếu', 'Xoá'].find((title) => item.textContent.includes(title)),
                item.getAttribute('aria-disabled') === 'true' || item.disabled === true,
              ]),
          ),
      );
      if (row) await page.getByRole('menuitem', { name: /Xoá/ }).click();
      else await page.keyboard.press('Escape');
      await settled();
      await step('after menu ' + row, [await events(), await page.getByRole('menuitem').count()]);
    }
  },

  async tree(all) {
    const { page, step, show, events } = all;
    const { visit, settled, lines, fill, checks } = tools(all);
    const toggle = async (id) => {
      const button = page.locator(
        `[data-autoid$="-tree-toggle-${id}"], [data-autoid$="-tree-toggle-key:${id}"]`,
      );
      if (!(await button.count())) return 'no button';
      await button.first().click();
      await settled();
      return lines();
    };
    const columns = { price: { aggregate: 'SUM' }, customer: { filter: {} } };
    const base = { kind: 'tree', rowKey: 'id', columns, filter: { hideInlineFilter: true } };
    const deep = (tree) => ({ ...base, tree: { loadType: 'static', ...tree } });
    await visit(show, { option: { ...deep({}), index: { enabled: true }, selector: { visible: true } } });
    await step('closed', lines());
    for (const id of [1, 12, 2, 1, 1]) await step('press ' + id, toggle(id));
    await events();
    await page.locator('#stage tbody input[type=checkbox]').nth(1).click({ force: true });
    await step('a child is selected', [await checks(), await events()]);
    await page.locator('#stage tbody input[type=checkbox]').first().click({ force: true });
    await step('its parent too', [await checks(), await events()]);
    for (const tree of [
      { defaultExpanded: true },
      { defaultExpanded: 1 },
      { defaultExpanded: true, maxDepth: 1 },
    ]) {
      await visit(show, { option: deep(tree) });
      await step(JSON.stringify(tree), lines());
    }
    for (const items of ['roots', 'leaves', 'all']) {
      const aggregate = { tree: { items, subtotal: true } };
      await visit(show, { option: { ...deep({ defaultExpanded: true }), aggregate } });
      await step('totals of ' + items, lines());
    }
    await visit(show, { option: { ...deep({}), filter: filter({ search: { containFields: ['code'] } }) } });
    const word = page.locator('#stage input[type=text], #stage input:not([type])').first();
    await word.fill('DH-121');
    await word.press('Enter');
    await settled();
    await step('a filter finds a child', lines());
    await word.fill('');
    await word.press('Enter');
    await settled();
    await step('without the filter', lines());
    await visit(show, { option: { ...base, tree: { loadType: 'lazy' } } });
    await events();
    await step('lazy', lines());
    for (const id of [1, 1, 1, 2, 3, 11]) await step('lazy ' + id, [await toggle(id), await events()]);
    void fill;
  },

  async rowGroups(all) {
    const { page, step, show, events } = all;
    const { visit, settled, lines, checks } = tools(all);
    const columns = { price: { aggregate: 'SUM' }, quantity: { aggregate: 'AVERAGE' } };
    const base = {
      kind: 'flat',
      rowKey: 'id',
      columns,
      filter: { hideInlineFilter: true },
      paginate: { pageSize: 7 },
    };
    /** The two pages write a heading in another way: keep the rows and results. */
    const rest = async () =>
      (await lines()).map((line) =>
        /^DH-|^[\d,. |-]+$/.test(line.replace(/^\d+ \| /, '')) ? line : 'heading',
      );
    await visit(show, {
      option: { ...base, group: { fields: ['customer'], collapsible: true }, aggregate: { group: true } },
    });
    await step('open', rest());
    await step(
      'the headings',
      (await lines()).filter((line) => !/^DH-/.test(line)),
    );
    const toggle = (row) => page.locator('[data-autoid*="-group-toggle-"]').nth(row);
    await toggle(0).click();
    await settled();
    await step('the first closed', rest());
    await toggle(0).click();
    await settled();
    await step('open again', rest());
    await visit(show, {
      option: { ...base, group: { fields: ['customer', 'state'] }, selector: { visible: true } },
    });
    await step('two fields', rest());
    await events();
    for (const row of [0, 1, 0]) {
      await page.locator('#stage tbody input[type=checkbox]').nth(row).click({ force: true });
      await settled();
      await step('check ' + row, [await checks(), await events()]);
    }
    await visit(show, {
      option: { ...base, group: { fields: ['customer'], collapsible: true, defaultCollapsed: true } },
    });
    await step('closed at first', rest());
  },

  async totals(all) {
    const { page, step, show } = all;
    const { visit, settled, lines } = tools(all);
    const next = async () => {
      await page.getByRole('button', { name: /Trang sau|Trang tiếp|Trang kế/ }).click();
      await settled();
      return (await lines()).at(-1);
    };
    for (const operation of ['SUM', 'AVERAGE', 'COUNT', 'MIN', 'MAX'])
      for (const scope of ['page', 'filtered']) {
        const columns = { price: { aggregate: operation }, state: { aggregate: 'COUNT' } };
        const option = { kind: 'flat', columns, aggregate: { scope }, filter: { hideInlineFilter: true } };
        await visit(show, { option });
        await step(operation + ' ' + scope, [(await lines()).at(-1), await next()]);
      }
    await visit(show, { option: { columns: { price: { aggregate: 'SUM', hidden: true } } } });
    await step('the column is hidden', (await lines()).at(-1));
    // Both say in the console that a server table does not have every row.
    await page.addInitScript(() => {
      console.error = (...parts) => (window.said = /filtered/.test(parts.join(' ')));
    });
    await visit(show, {
      option: { columns: { price: { aggregate: 'SUM' } }, aggregate: { scope: 'filtered' } },
    });
    await step('filtered on a server table', [
      (await lines()).at(-1),
      await page.evaluate(() => window.said),
    ]);
  },

  async rowOrder(all) {
    const { page, step, show, events } = all;
    const { visit, settled, lines } = tools(all);
    const base = {
      kind: 'flat',
      rowKey: 'id',
      rowReorder: { enabled: true },
      filter: { hideInlineFilter: true },
    };
    const drag = async (code, to) => {
      const row = (name) => page.locator('#stage tbody tr').filter({ hasText: name });
      const from = await row(code).locator('.sd-reorder-cell sd-icon, .sd-table__handle').boundingBox();
      const target = await row(to).boundingBox();
      const down = target.y > from.y;
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
      await page.mouse.down();
      await page.mouse.move(from.x + 8, from.y + (down ? 12 : -12), { steps: 4 });
      await page.mouse.move(from.x + 8, target.y + target.height * (down ? 0.8 : 0.2), { steps: 12 });
      await settled();
      await page.mouse.up();
      await settled();
      return [await lines(), await events()];
    };
    await visit(show, { option: { ...base, paginate: { pageSize: 5, pages: [5] } } });
    await events();
    await step('down', drag('DH-1', 'DH-3'));
    await step('up', drag('DH-4', 'DH-2'));
    await step('to its own place', drag('DH-2', 'DH-2'));
    await step('a fixed row', drag('DH-5', 'DH-2'));
    await visit(show, { option: { ...base, paginate: { pageSize: 7 }, group: { fields: ['customer'] } } });
    await events();
    const inGroup = async (...args) => {
      const [all, seen] = await drag(...args);
      return [all.filter((line) => line.startsWith('DH-')), seen];
    };
    await step('inside a group', inGroup('DH-1', 'DH-4'));
    await step('into another group', inGroup('DH-2', 'DH-6'));
  },

  async content(all) {
    const { page, step, show, events } = all;
    const { visit, lines } = tools(all);
    await visit(show, { option: { kind: 'flat', content: true, columns: {}, paginate: { pageSize: 4 } } });
    await step('the text', lines());
    await step(
      'the badges',
      page.locator('#stage tbody .sd-badge, #stage tbody sd-badge').evaluateAll((all) =>
        all.map((badge) => {
          const names = [badge, ...badge.querySelectorAll('*')].map(
            (node) => node.dataset.color ?? node.className,
          );
          return names.join(' ').match(/primary|success|warning|error/)?.[0];
        }),
      ),
    );
    await step(
      'the HTML',
      page.locator('#stage tbody b').evaluateAll((all) => all.map((node) => node.outerHTML)),
    );
    await events();
    await page.locator('#stage tbody').getByRole('button', { name: 'Hai' }).click();
    await step('a click', events());
  },

  async details(all) {
    const { page, step, show, events } = all;
    const { visit, settled } = tools(all);
    for (const expand of [{}, { multiple: true }]) {
      const name = JSON.stringify(expand) + ' ';
      await visit(show, { option: { expand, filter: { hideInlineFilter: true } } });
      await events();
      const toggle = (row) => page.locator('[data-autoid*="-expand-"]').nth(row);
      const state = async () => [
        await page
          .locator('#stage')
          .getByText(/DH-\d+: /)
          .allInnerTexts(),
        await events(),
      ];
      await toggle(2).click({ force: true });
      await settled();
      await step(name + 'a row that cannot open', state());
      for (const row of [0, 1, 0, 1]) {
        await toggle(row).click();
        await settled();
        await step(name + 'press ' + row, state());
      }
    }
    await visit(show, { option: { expand: { always: true }, filter: { hideInlineFilter: true } } });
    await step('always', [
      (
        await page
          .locator('#stage')
          .getByText(/DH-\d+:/)
          .allInnerTexts()
      ).map((text) => text.trim()),
      await page.locator('[data-autoid*="-expand-"]').count(),
    ]);
  },

  async files(all) {
    const { page, step, show, events } = all;
    const { visit, settled } = tools(all);
    /** The text of a CSV file, or the cells of a workbook. */
    const save = async (press) => {
      const waiting = page.waitForEvent('download', { timeout: 6000 }).catch(() => null);
      await press();
      const file = await waiting;
      if (!file) return null;
      const path = await file.path();
      const name = file.suggestedFilename().replace(/[\d_-]{6,}/, '#');
      if (name.endsWith('.csv')) return [name, readFileSync(path, 'utf8')];
      const book = new Excel.Workbook();
      await book.xlsx.load(readFileSync(path));
      return [
        name,
        book.worksheets.map((sheet) => [
          sheet.name,
          sheet.getSheetValues().map((row) => row?.slice(1)),
          sheet.columns?.map((column) => Math.round(column.width ?? 0)),
        ]),
      ];
    };
    const tool = (name) => page.locator('#stage').getByRole('button', { name }).first();
    const pick = (name) => async () => {
      await tool(/Xuất/).click();
      await page
        .getByRole('menuitem', { name })
        .or(page.locator('.cdk-overlay-container').getByText(name))
        .first()
        .click();
    };
    const own = { filter: { hideInlineFilter: true }, columns: { quantity: { export: { disabled: true } } } };
    for (const kind of ['flat', 'tree', 'server']) {
      await visit(show, { option: { kind, export: { visible: 'ALL', fileName: 'Đơn' }, ...own } });
      await events();
      await step(kind + ': csv', save(pick(/CSV/i)));
      await step(kind + ': excel', save(pick(/excel/i)));
      await step(kind + ': requests', events());
    }
    await visit(show, {
      option: {
        export: { type: 'default', visible: 'CSV', maxItemsPerRequest: 10, batch: 2, mapped: true },
        ...own,
      },
    });
    await events();
    await step('batches', [await save(() => tool(/Xuất/).click()), await events()]);
    await visit(show, { option: { export: { visible: 'CSV', max: 24 }, ...own } });
    await events();
    await tool(/Xuất/).click();
    // The words before the text are the title of the message, or a label for screen readers.
    await step(
      'above the limit',
      page
        .getByText(/Không thể xuất/)
        .last()
        .innerText()
        .then((text) => text.replace(/^Cảnh báo:?\s*/, '')),
    );
    await step('no request', events());
    await visit(show, { option: { export: { type: 'custom' }, ...own } });
    await events();
    await tool(/Xuất/).click();
    await settled();
    await step('an export of the application', events());
  },

  async reading(all) {
    const { page, step, show, events, wait } = all;
    const { visit, rows, settled } = tools(all);
    const option = { slow: 900, reload: { visible: true }, style: { rows: true, maxHeight: '180px' } };
    await visit(show, { option });
    await settled();
    await step('the first rows', [await rows(), await events()]);
    const next = page.getByRole('button', { name: /Trang sau|Trang tiếp|Trang kế/ });
    await next.click();
    await wait(300);
    await step('the last rows stay', rows());
    await settled();
    await settled();
    await step('the next page', [await rows(), await events()]);
    await page.locator('#stage').getByRole('button', { name: 'Tải lại' }).click();
    await settled();
    await settled();
    await settled();
    await step('the same page again', [await rows(), await events()]);
    await step(
      'the rows',
      page.evaluate(() =>
        [...document.querySelectorAll('#stage tbody tr')]
          .filter((row) => /DH-\d/.test(row.textContent))
          .map((row) => getComputedStyle(row).color),
      ),
    );
    await step(
      'the height',
      page.evaluate(() =>
        [...document.querySelectorAll('#stage *')]
          .filter(
            (node) =>
              /auto|scroll/.test(getComputedStyle(node).overflowY) &&
              node.scrollHeight > node.clientHeight + 9,
          )
          .map((node) => node.getBoundingClientRect().height),
      ),
    );
  },

  async slots(all) {
    const { page, step, show, events, wait } = all;
    const { visit, rows, settled } = tools(all);
    const press = async (name) => {
      await page.locator('#stage').getByRole('button', { name, exact: true }).click();
      await settled();
    };
    const state = async () => [
      await page.locator('#own-state').allTextContents(),
      await page.locator('#stage [role=alert]').count(),
      await rows(),
      await events(),
    ];
    const option = {
      answers: ['fail', 'empty'],
      commands: [{ title: 'Sửa', icon: 'edit' }],
      filter: filter(),
      paginate: { pageSize: 5, pages: [5, 10] },
    };
    await visit(show, { option, slots: true });
    await wait(500);
    await step('a failed read', state());
    await press('Tạo đơn');
    await step('the action', state());
    await press('Đọc lại');
    await step('no rows', state());
    await press('Tạo đơn');
    await step('the action without rows', state());
    await press('Của tôi');
    await press('Thêm dòng');
    await step(
      'the content of the page',
      page.evaluate(() => [
        !!document.evaluate("//button[text()='Của tôi']/ancestor::*[@role='search']", document).iterateNext(),
        !!document.evaluate("//button[text()='Thêm dòng']/ancestor::th", document).iterateNext(),
      ]),
    );
    await visit(show, {
      option: { ...option, answers: [], filter: filter({ mode: 'query-bar' }) },
      slots: true,
    });
    await settled();
    await press('Của tôi');
    await step('the query bar', state());
  },

  async phone(all) {
    const { page, step, show, events } = all;
    const { visit, settled } = tools(all);
    await page.setViewportSize({ width: 390, height: 844 });
    const text = (locator) =>
      locator.evaluateAll((nodes) =>
        nodes
          .filter((node) => node.checkVisibility())
          .map((node) => {
            const copy = node.cloneNode(true);
            for (const icon of copy.querySelectorAll('mat-icon, sd-icon, svg, [aria-hidden=true]'))
              icon.remove();
            return copy.textContent.replace(/\s+/g, ' ').trim();
          }),
      );
    const cards = async () =>
      (await text(page.locator('#stage').getByRole('listitem').filter({ hasText: /DH-/ })))
        // The Angular page has a template for details, so its cards have the button too.
        .map((card) => card.replace(/ |Chi tiết$/g, '').replace(/(\d)[.,](?=\d)/g, '$1'));
    const sheet = page.getByRole('dialog').last();
    const press = async (name, where = page.locator('#stage')) => {
      await where.getByRole('button', { name }).first().click();
      await settled();
    };
    const gone = async () => (await text(page.getByRole('dialog'))).length === 0;
    const option = {
      kind: 'flat',
      mobile: { card: {} },
      commands: {},
      config: { visible: true },
      export: { visible: 'ALL' },
      filter: { search: { containFields: ['code'], placeholder: 'Tìm đơn' } },
    };
    await visit(show, { option });
    await step('the cards', cards());
    await press(/Sắp xếp/);
    await step('the sort sheet', [
      (await sheet.getByRole('radio').count()) > 0,
      await text(sheet.getByRole('heading')),
    ]);
    await sheet.getByText('Đơn giá', { exact: true }).click();
    await settled();
    await step('sorted', [await cards(), await gone()]);
    await press(/Bộ lọc/);
    await step('the filters', [
      await text(sheet.getByRole('heading')),
      (await text(sheet.getByRole('button'))).filter((name) => /Tất cả/.test(name)).length,
    ]);
    await press(/Trạng thái/, sheet);
    await sheet.getByText('Đã gửi', { exact: true }).click();
    await press(/Quay lại/, sheet);
    await step('nothing applies yet', [
      // React hides the page behind a sheet from screen readers.
      await page.locator('#stage').getByText(/^DH-/).count(),
      await page.getByText('1 đang lọc').count(),
    ]);
    await press(/Áp dụng/, sheet);
    await step('applied', [await cards(), await gone()]);
    await press(/Bộ lọc/);
    await page.goBack();
    await settled();
    await step('back closes the sheet', [await gone(), await cards()]);
    await events();
    await press(/^Thao tác.*DH-3/);
    await step('the commands of a card', [
      // The title is a heading only in React.
      await text(sheet.getByRole('heading').last()),
      (await text(sheet.getByRole('button'))).filter((name) => /Sửa|In phiếu|Xoá|Ẩn/.test(name)),
    ]);
    await press(/Sửa/, sheet);
    await step('a command', [await events(), await gone()]);
    await visit(show, {
      option: { ...option, commands: undefined, selector: { visible: true, actions: [] } },
    });
    await page.locator('#stage').getByRole('checkbox').first().click();
    await settled();
    await step('selected', [await events(), await page.getByText(/Đã chọn 1/).count()]);
    await visit(show, {
      option: { ...option, mobile: { card: { title: 'nope', highlight: undefined, maxFields: 1 } } },
    });
    await step('fields below a button', cards());

    // Operators are chips, also for a column that names none of its own.
    const conditions = {
      code: { filter: { operator: { enable: true, default: 'CONTAIN' } } },
      price: {
        filter: { operator: { enable: true, list: ['EQUAL', 'GREATER_THAN', 'NULL'], default: 'EQUAL' } },
      },
    };
    await visit(show, { option: { ...option, columns: conditions } });
    await press(/Bộ lọc/);
    await press(/Đơn giá/, sheet);
    const radios = sheet.getByRole('radio');
    const chips = async () => [
      await text(sheet.getByRole('heading').last()),
      await radios.evaluateAll((all) => all.map((one) => [one.value, one.checked])),
      (await text(sheet.getByRole('button'))).filter((name) => /^(Xóa|Quay lại|Áp dụng|Hủy)/.test(name)),
    ];
    await step('operators', await chips());
    await radios.nth(2).click({ force: true });
    await settled();
    await step('an operator without a value', [
      await chips(),
      await sheet.getByRole('textbox').or(sheet.getByRole('spinbutton')).count(),
    ]);
    await press(/Áp dụng/, sheet);
    await step('applied from the second step', [await cards(), await gone()]);

    await visit(show, { option: { ...option, paginate: { pageSize: 5, pages: [5] } } });
    await page.evaluate(() => (document.querySelector('#stage').style.marginBlockEnd = '1200px'));
    const next = page.locator('#stage').getByRole('button', { name: /Trang (sau|tiếp)/ });
    await next.scrollIntoViewIfNeeded();
    await next.click();
    await settled();
    await step('another page', [
      await cards(),
      // The top of the table is back at the top of the window.
      await page
        .locator('#stage sd-table, #stage .sd-table')
        .first()
        .evaluate((node) => Math.round(node.getBoundingClientRect().top)),
    ]);
  },
};

/** Differences on purpose. */
export function accept(result) {
  result.accept(
    'files',
    'The request for the rows of a file tells the shown columns in React too, as each other request does.',
    (input, angular, react) =>
      react.replaceAll('"columns":["code","customer","price","quantity","state"],', '') === angular,
  );
  result.accept(
    'reading',
    'Angular leaves `fromSource` out for the first read and for another page. React tells RELOAD and PAGING.',
    (input, angular, react) =>
      angular === react.replace(/\["reload",\[5,"(RELOAD|PAGING)"\]\]/, '["reload",[5,null]]'),
  );
  result.accept(
    'reading',
    'Angular never passes `index` to `rowCss`, although its type has one. React does.',
    (input, angular) => input === 'the rows' && angular.includes('rgb(1, 2, 3)'),
  );
  result.accept(
    'setup',
    'React clears a width that is not a positive number. Angular uses none and leaves the text in the field.',
    (input, angular, react) => input === 'width 0' && angular === '"0"' && react === '""',
  );
  result.accept(
    'setup',
    'Both stretch the columns when the table is wider than their widths. The browser divides the rest within 8 pixels.',
    (input, angular, react) => input === 'the width' && Math.abs(angular - react) <= 8,
  );
  const without = (value) => value.replaceAll('"price","quantity",', '');
  result.accept(
    'resize',
    'React also resizes and stores the columns of a group, and lists their widths.',
    (input, angular, react) =>
      without(react) === angular ||
      (input === 'Đơn giá by 30' && angular === '[110,[]]' && react.startsWith('[140,')) ||
      (input === 'a column of a group' && angular === '110' && react === '140'),
  );
  result.accept(
    'rowGroups',
    'A heading of React shows the values as their columns do, and the number of rows. Angular shows JSON.',
    (input, angular, react) =>
      input === 'the headings' &&
      angular.replace(/\{ \\"customer\\": \\"(.+?)\\" \}/g, '$1') === react.replace(/ \(\d\)/g, ''),
  );
  result.accept(
    'rowOrder',
    'Angular counts the headings of groups as rows, so another row than the dragged one moves, or none.',
    (input, angular, react) => {
      const [, [[, [, moved, from, to]]]] = JSON.parse(react);
      const place = { 'inside a group': [1, 0, 1], 'into another group': [2, 3, 4] }[input];
      return JSON.stringify([moved, from, to]) === JSON.stringify(place);
    },
  );
  result.accept(
    'stored',
    'Angular forgets a stored setup when the columns of the option change, even a title. React keeps the choices.',
    (input, angular, react) =>
      input === 'another option' && angular.includes('Tên mới') && !react.includes('Tên mới'),
  );
}
