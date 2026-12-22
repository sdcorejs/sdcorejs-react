// The table: links, the setup window, stored choices, grouped columns, details and commands.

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
};

/** Differences on purpose. */
export function accept(result) {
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
    'stored',
    'Angular forgets a stored setup when the columns of the option change, even a title. React keeps the choices.',
    (input, angular, react) =>
      input === 'another option' && angular.includes('Tên mới') && !react.includes('Tên mới'),
  );
}
