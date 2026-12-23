// The tree: keys, selection, search, children that load later, navigation and menus.

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

function tools({ page, step, events, wait, show }) {
  const settled = () => wait(200);
  const tree = {
    settled,
    /** What a screen reader and the eye get from each row. */
    rows: () =>
      page.locator('#stage [role=treeitem]').evaluateAll((all) =>
        all.map((row) => {
          const copy = row.cloneNode(true);
          for (const node of copy.querySelectorAll(
            'button, sd-button, .sd-tree__commands, mat-icon, sd-icon, svg',
          ))
            node.remove();
          // React writes a space before the count, Angular only a gap.
          copy.querySelector('.sd-tree__count')?.prepend(' ');
          const state = ['expanded', 'selected', 'checked'].map((name) => row.getAttribute('aria-' + name));
          return [
            row.getAttribute('aria-level'),
            copy.textContent
              .replace(/\s+/g, ' ')
              .replace(/(\d)[.,](?=\d)/g, '$1')
              .trim(),
            ...state,
          ].join(' ');
        }),
      ),
    row: (id) => page.locator(`#stage [data-tree-node="${id}"]`).first(),
    focused: () => page.evaluate(() => document.activeElement?.closest('[data-tree-node]')?.dataset.treeNode),
    /** Everything after an action. */
    after: async (label) => {
      await settled();
      await step(label, [await tree.rows(), await tree.focused(), await events()]);
    },
    toggle: async (id) => {
      await tree.row(id).locator('.sd-tree__toggle').click();
      await settled();
    },
    open: async (option) => {
      await show('tree', { option });
      await settled();
      await events();
    },
    ask: async (method, ...args) => {
      const answer = await page.evaluate(
        async ([method, args]) => (await window.sd.ref()[method](...args)) ?? null,
        [method, args],
      );
      await settled();
      return answer;
    },
  };
  return tree;
}

export const scenarios = {
  async rows(all) {
    const { step, text } = all;
    const { open, rows, after, toggle, settled } = tools(all);
    for (const tree of [
      {},
      { defaultExpanded: true },
      { defaultExpanded: 1 },
      { defaultExpanded: true, maxDepth: 1 },
    ]) {
      await open({ tree });
      await step(JSON.stringify(tree), rows());
    }
    await open({});
    for (const id of ['hn', 'hn-1', 'hn', 'hn']) {
      await toggle(id);
      await after('press ' + id);
    }
    await open({ kind: 'empty' });
    await step('nothing', text());
    await open({ kind: 'fails' });
    await step('a failed read', text());
    await all.page.getByRole('button', { name: 'Thử lại' }).click();
    await settled();
    await step('again', rows());
  },

  async keys(all) {
    const { page } = all;
    const { open, after, row } = tools(all);
    await open({ selector: { visible: true } });
    await row('hn').focus();
    const keys =
      'ArrowRight ArrowRight ArrowRight ArrowRight ArrowDown ArrowDown ArrowDown ArrowLeft ArrowLeft ArrowLeft Space End ArrowDown Home ArrowUp Enter ArrowLeft x';
    for (const key of keys.split(' ')) {
      await page.keyboard.press(key);
      await after(key);
    }
  },

  async selection(all) {
    const { page, step } = all;
    const { open, after, row, ask } = tools(all);
    const box = (id) => row(id).locator('input').first();
    const lists = {
      independent: ['hn', 'hn-1', 'hn-2', 'hn'],
      descendants: ['hn-1-1', 'hn-1', 'hn', 'hn-1-2', 'hn'],
      single: ['hn', 'hue', 'hue'],
    };
    for (const [kind, ids] of Object.entries(lists)) {
      const own = kind === 'single' ? { single: true } : { cascade: kind };
      await open({ tree: { defaultExpanded: true }, selector: { visible: true, ...own } });
      for (const id of ids) {
        await box(id).click({ force: true });
        await after(kind + ' ' + id);
      }
      await ask('clearSelection');
      await after(kind + ' cleared');
    }
    await open({ selector: { visible: true }, actions: true });
    const bar = async () => [
      await page.getByText(/Đã chọn \d mục/).allInnerTexts(),
      await page.getByRole('button', { name: 'Chuyển' }).count(),
      await page.getByRole('button', { name: 'Ẩn' }).count(),
    ];
    await step('no bar', bar());
    await box('hn').click({ force: true });
    await box('hue').click({ force: true });
    await after('two');
    await step('the bar', bar());
    await box('sg').click({ force: true });
    await after('three');
    await step('a third action', bar());
    await page.getByRole('button', { name: 'Chuyển' }).click();
    await after('an action');
  },

  async search(all) {
    const { step, text } = all;
    const { open, after, ask, row } = tools(all);
    for (const kind of ['static', 'lazy']) {
      const option = { kind, tree: kind === 'lazy' ? { onSearch: true } : {}, selector: { visible: true } };
      await open(option);
      for (const word of ['Bán', ' bán lẻ ', 'ban', 'xyz', '']) {
        await ask('filter', word);
        // The tree waits for more letters before it asks the server.
        await all.wait(400);
        if (word === 'xyz') await step(kind + ' nothing', text());
        await after(`${kind} "${word}"`);
      }
      await ask('filter', 'Bán');
      await all.wait(400);
      await row('sg-2').locator('input').first().click({ force: true });
      await after(kind + ' select a match');
      await ask('filter', null);
      await after(kind + ' the end');
    }
  },

  async lazy(all) {
    const { step } = all;
    const { open, after, toggle, ask, row } = tools(all);
    await open({ kind: 'lazy' });
    await after('start');
    for (const id of ['hn', 'hn', 'hn', 'hn-1', 'sg']) {
      await toggle(id);
      await after('press ' + id);
    }
    await step(
      'the button of a failed row',
      row('sg').getByRole('button').first().getAttribute('aria-label'),
    );
    await toggle('sg');
    await after('try again');
    await open({ kind: 'lazy', navigation: true });
    for (const id of ['hn-1-2', 'sg-1', 'nope']) {
      await step('reveal ' + id, await ask('reveal', id));
      await after('after reveal ' + id);
    }
    await step('expand', [await ask('expand', 'hue'), await ask('expand', 'nope')]);
    await ask('collapse', 'hn');
    await after('collapse');
    await ask('reloadNode', 'hn');
    await after('reloadNode');
    await ask('reload');
    await after('reload');
  },

  async navigation(all) {
    const { page, step } = all;
    const { open, after, row, settled, focused } = tools(all);
    const labels = (id) => row(id).locator('.sd-tree__label').click();
    await open({ navigation: true, commands: true, tree: { defaultExpanded: true } });
    for (const id of ['hn-1', 'hn-1', 'hue']) {
      await labels(id);
      await after('open ' + id);
    }
    await page.keyboard.press('ArrowDown');
    await after('move');
    await page.keyboard.press('Enter');
    await after('Enter');
    const menu = () =>
      page
        .getByRole('menuitem')
        .evaluateAll((all) =>
          all
            .filter((item) => item.getBoundingClientRect().height > 0)
            .map((item) => [
              item.textContent.match(/Đổi tên|Xoá [\w-]+/)?.[0],
              item.getAttribute('aria-disabled') === 'true' || item.disabled === true,
            ]),
        );
    for (const id of ['hn', 'hue', 'sg-1']) {
      await row(id).focus();
      await page.keyboard.press('Shift+F10');
      await settled();
      await step('menu of ' + id, await menu());
      await page.keyboard.press('Escape');
      await settled();
      await step('focus after the menu of ' + id, [await focused(), await menu()]);
    }
    await row('sg-1').focus();
    await page.keyboard.press('Shift+F10');
    await settled();
    await page.getByRole('menuitem', { name: /Xoá/ }).click();
    await after('a command');
    await open({ navigation: true, selector: { visible: true } });
    await labels('hue');
    await after('open next to checkboxes');
    await page.keyboard.press('Space');
    await after('Space selects');
  },
};

/** Differences on purpose. */
export function accept(result) {
  const closed = (value) =>
    value.replace(/(\d [^"]*?) (true|false) (true|false) (true|false)"/g, '$1 $3 $4"');
  result.accept(
    'search',
    'A search in a static tree shows the children of a match. Angular still says that their parent is closed.',
    (input, angular, react) => input.startsWith('static') && closed(angular) === closed(react),
  );
  result.accept(
    'search',
    'React sends the text of a search without the spaces around it.',
    (input, angular, react) => input === 'lazy " bán lẻ "' && angular.replace(' bán lẻ ', 'bán lẻ') === react,
  );
}
