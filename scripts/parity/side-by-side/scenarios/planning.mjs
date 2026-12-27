// The timeline, org chart, map panel, calendar, scheduler, dispatch board and kanban.

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

export function accept(result) {
  const both = (check) => (step, angular, react) => {
    // A step that one side did not reach has no value.
    if (angular === undefined || react === undefined) return false;
    return check(JSON.parse(angular), JSON.parse(react), step);
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  result.accept(
    'timeline',
    'A number keeps its decimals. Angular rounds it, so a small change can show the same number twice. An icon stands for the arrow.',
    both((angular, react) => {
      const plain = (text) => text.replaceAll(' →', '').replaceAll('1.350.001', '1.350.000,5');
      return typeof angular === 'string' && plain(angular) === react;
    }),
  );
  result.accept(
    'calendar',
    'The name of a day in the month also reads what stands in it.',
    both(
      (angular, react, step) =>
        step === 'month for a reader' &&
        angular.length === react.length &&
        angular.every((name, index) => react[index] === name || react[index].startsWith(name + ' ')),
    ),
  );
  const isNear = (most) => (angular, react) =>
    Array.isArray(angular) &&
    angular.length === react.length &&
    angular.every(
      (box, index) =>
        box.length === 5 &&
        box.every((value, at) =>
          typeof value === 'number'
            ? Math.abs(value - react[index][at]) <= most[at - 1]
            : value === react[index][at],
        ),
    );
  for (const name of ['scheduler', 'schedulerDrag'])
    result.accept(name, 'The line under the hours takes a pixel of its own.', both(isNear([0, 1, 0, 0])));
  result.accept(
    'kanban',
    'The search is 28 pixels high, as every small field. The name of a folded column has more room.',
    both(isNear([1, 5, 0, 9])),
  );
  result.accept(
    'kanban',
    'The search is an ordinary text field, as everywhere in the library.',
    both((angular, react) =>
      same(
        angular,
        [react].flat().map((name) => String(name).replace(/^textbox /, 'searchbox ')),
      ),
    ),
  );
  result.accept(
    'kanbanMoves',
    'A drop where the card can not go is said aloud. Angular has the words for it, but keeps the old ones here.',
    both(
      (angular, react, step) =>
        step.startsWith('heard then') &&
        same(react, ['Không chuyển sang Lưu trữ được']) &&
        angular.length === 1,
    ),
  );
  for (const name of ['dispatchBoard', 'dispatchPages', 'dispatchReturn'])
    result.accept(
      name,
      'The label of the search is a hint inside the empty field.',
      both((angular, react) => typeof angular === 'string' && angular.replace(' Tìm việc ', ' ') === react),
    );
  result.accept(
    'dispatchBoard',
    'The job is on the scheduler at once, so the application hears of it before the scheduler loads again.',
    both((angular, react, step) => {
      const order = (events) => events.map((event) => JSON.stringify(event)).sort();
      return step === 'placed' && same(order(angular), order(react));
    }),
  );
  result.accept(
    'dispatchReturn',
    'The focus goes to the card of the job that came back. In Angular it stays on a block that is gone soon.',
    both((angular, react, step) => step === 'focus' && react === 'button Đơn 90'),
  );
}

/** The words that can be seen, without the names of icons, which Angular writes as text. */
const seen = (page, root = '#stage') =>
  page.locator(root).evaluate((root) => {
    const words = [];
    const icons = 'mat-icon, .material-icons, .material-icons-outlined, [class*=material-symbols]';
    function read(element) {
      const { display, visibility, clip, clipPath } = getComputedStyle(element);
      if (display === 'none' || element.matches(icons)) return;
      if (clipPath === 'inset(50%)' || clip === 'rect(0px, 0px, 0px, 0px)') return;
      for (const node of element.childNodes)
        if (node.nodeType === 1) read(node);
        else if (node.nodeType === 3 && visibility === 'visible') words.push(node.data);
    }
    read(root);
    return words.join(' ').replace(/\s+/g, ' ').trim();
  });
const NAMED =
  /^(button|link|heading|article|option|checkbox|searchbox|textbox|combobox|radio|tab|menuitem|gridcell|columnheader|rowheader|alert|grid|listbox|dialog|alertdialog)(?: "((?:[^"\\]|\\.)*)")?((?: \[[^\]]+\])*)/;
/** What a screen reader finds: role, name and state, without the lists and groups around it. */
const named = async (page, root = '#stage') =>
  (await page.locator(root).ariaSnapshot())
    .split('\n')
    .map((line) => NAMED.exec(line.trim().replace(/^- '?/, '')))
    .filter(Boolean)
    .map(([, role, name = '', state]) => (role + ' ' + name + state).trim());
const focused = async (page) => {
  const element = page.locator(':focus');
  return (await element.count()) ? (await named(page, ':focus'))[0] : null;
};
/** The same for two objects with their fields in another order. */
const sorted = (value) => {
  if (Array.isArray(value)) return value.map(sorted);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, sorted(value[key])]),
  );
};

/** Where the blocks are, in pixels from the corner of the component. */
const boxes = (page, root, selector, name) =>
  page.evaluate(
    ([root, selector, name]) => {
      const { left, top } = document.querySelector(root).getBoundingClientRect();
      return [...document.querySelectorAll(selector)].map((element) => {
        const box = element.getBoundingClientRect();
        const id = element.getAttribute(name) ?? element.dataset[name] ?? '';
        return [id, box.left - left, box.top - top, box.width, box.height].map((value) =>
          typeof value === 'number' ? Math.round(value) : value,
        );
      });
    },
    [root, selector, name],
  );
/** What the component said to a screen reader. */
const heard = (page, root) =>
  page.evaluate(
    (root) =>
      [
        ...document.querySelectorAll(
          `${root} [role=status], ${root} [aria-live], .cdk-live-announcer-element`,
        ),
      ]
        .map((element) => element.textContent.trim())
        .filter(Boolean),
    root,
  );
/** The names for a screen reader: a label in Angular, and hidden words in React. */
const titles = (page, selector) =>
  page.locator(selector).evaluateAll((all) =>
    all.map((element) => {
      const label = element.getAttribute('aria-label');
      if (label !== null) return label;
      const copy = element.cloneNode(true);
      for (const hidden of copy.querySelectorAll('[aria-hidden=true]')) hidden.remove();
      return copy.textContent.replace(/\s+/g, ' ').trim();
    }),
  );
/** Waits for the answer of the application, which takes 20 to 50 ms here. */
const settle = (page) => page.waitForTimeout(250);
/** Press, move in steps and let go. */
async function drag(page, from, to, { drop = true, offset = [0, 0] } = {}) {
  const start = await page.locator(from).first().boundingBox();
  const x = start.x + start.width / 2;
  const y = start.y + Math.min(start.height / 2, 12);
  const end = typeof to === 'string' ? await page.locator(to).first().boundingBox() : null;
  const [toX, toY] = end
    ? [end.x + end.width / 2 + offset[0], end.y + end.height / 2 + offset[1]]
    : [x + to[0], y + to[1]];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 4, y + 4);
  await page.mouse.move((x + toX) / 2, (y + toY) / 2, { steps: 4 });
  await page.mouse.move(toX, toY, { steps: 4 });
  await page.waitForTimeout(80);
  if (drop) await page.mouse.up();
}

const steps = {
  async timeline({ page, show, patch, step, aria, text, events, call }) {
    await show('timeline');
    await step('entries', aria());
    await step('texts', text());
    for (const button of await page.getByRole('button', { name: /hiện|xem|thêm/i }).all())
      await button.click().catch(() => {});
    await step('open', text());
    await patch({ groupBy: 'none' });
    await step('without days', text());
    await patch({ groupBy: 'day', size: 'sm' });
    await step('small', text());
    await patch({ size: 'md', headingLevel: 4 });
    await step('level', aria());
    await patch({ items: [] });
    await step('empty', text());
    await patch({ emptyText: 'Chưa có gì' });
    await step('own text', text());
    await patch({ settings: {} });
    await settle(page);
    await step('first page', text());
    await step('asked', events());
    await page
      .getByRole('button', { name: /thêm|cũ hơn/i })
      .last()
      .click();
    await settle(page);
    await step('second page', text());
    await step('asked again', events());
    await call('reload');
    await settle(page);
    await step('reloaded', text());
    await patch({ settings: { fail: true } });
    await settle(page);
    await step('failed', text());
    await step('told', events());
  },

  async orgChart({ page, show, patch, step, aria, text }) {
    await show('orgChart');
    await step('texts', text());
    // From left to right in each row. The cards have another size.
    await step(
      'rows',
      page.locator('.sd-org-chart__card').evaluateAll((all) => {
        const rows = new Map();
        for (const card of all) {
          const { top, left } = card.getBoundingClientRect();
          const title = card.querySelector('.sd-org-chart__title').textContent.trim();
          rows.set(top, [...(rows.get(top) ?? []), [left, title]]);
        }
        return [...rows.entries()]
          .sort(([a], [b]) => a - b)
          .map(([, row]) => row.sort(([a], [b]) => a - b).map(([, title]) => title));
      }),
    );
    await page.locator('#stage button').first().click();
    await step('closed', text());
    await page.locator('#stage button').first().click();
    await step('open again', text());
    await patch({ collapsible: false });
    await step('fixed', text());
    await step('without buttons', page.locator('#stage button').count());
    await patch({ items: [] });
    await step('nothing', aria());
  },

  async mapPanel({ page, show, patch, step, aria, text, events, call }) {
    const layers = [
      { id: 'busy', label: 'Đang giao', color: 'primary' },
      { id: 'free', label: 'Rảnh', color: 'success' },
    ];
    await show('mapPanel', { layers, staleAfter: 60000 });
    await settle(page);
    await step('panel', aria());
    await step('texts', text());
    await step('told the map', events());
    // The pointer alone already marks the place on the map.
    await page.getByRole('option').nth(1).hover();
    await settle(page);
    await page.getByRole('option').nth(1).click();
    await step('picked', aria());
    await step('told', events());
    await page.keyboard.press('ArrowUp');
    await step('after the arrow', aria());
    await step('told by the arrow', events());
    await page.keyboard.press('Enter');
    await step('told by Enter', events());
    await page.getByRole('button', { name: 'Trên bản đồ: Xe 02' }).click();
    await step('from the map', aria());
    await step('told by the map', events());
    await page.getByRole('option').nth(2).click();
    await step('without a place', text());
    await step('told without a place', events());
    await page.getByRole('checkbox', { name: /Rảnh/ }).click();
    await step('one layer', text());
    await step('told by the layer', events());
    await call('fitBounds');
    await step('all in view', events());
    await patch({ mapState: 'disabled' });
    await step('without a map', aria());
    await step('taken down', events());
    await patch({ mapState: 'auto', settings: { fail: true } });
    await settle(page);
    await step('broken', text());
    await step('told that it broke', events());
    await patch({ items: [] });
    await step('empty', text());
  },

  async calendar({ page, show, patch, step, aria, text, events }) {
    await show('calendar', { settings: { create: true, move: true } });
    await settle(page);
    await step('week', aria());
    await step('asked', events());
    await step('blocks', boxes(page, '.sd-calendar', '[data-event-id]', 'data-event-id'));
    await step('columns', boxes(page, '.sd-calendar', '[data-day-column]', 'data-date'));
    await step('names', titles(page, '[data-event-id]'));
    for (const view of ['month', 'day', 'agenda']) {
      await patch({ view });
      await settle(page);
      await step(view, text());
      await step(view + ' for a reader', aria());
      await step(view + ' blocks', boxes(page, '.sd-calendar', '[data-event-id]', 'data-event-id'));
      await step(view + ' asked', events());
    }
    await patch({
      view: 'week',
      hideWeekends: true,
      holidays: [{ date: '2026/11/11', label: 'Nghỉ lễ', type: 'off' }],
    });
    await settle(page);
    await step('without the weekend', text());
    await step('columns without the weekend', boxes(page, '.sd-calendar', '[data-day-column]', 'data-date'));
    await patch({ settings: { fail: true } });
    await settle(page);
    await step('failed', text());
    await step('told', events());
  },

  async calendarNavigation({ page, show, step, events, focus }) {
    await show('calendar', { settings: { create: true, move: true } });
    await settle(page);
    await events();
    const title = () => page.locator('[data-title], .sd-calendar__title').innerText();
    for (const action of ['next', 'next', 'prev']) {
      await page.locator(`[data-action=${action}]`).click();
      await settle(page);
      await step(action, title());
      await step('told by ' + action, events());
    }
    await page.locator('[data-view-option=month], [data-view-option="month"]').first().click();
    await settle(page);
    await step('month', title());
    await step('told by the month', events());
    const cell = page.locator('[role=gridcell][tabindex="0"]').first();
    await cell.focus();
    for (const key of [
      'ArrowRight',
      'ArrowDown',
      'Home',
      'End',
      'PageDown',
      'PageUp',
      'Shift+PageDown',
      'Shift+PageUp',
    ]) {
      await page.keyboard.press(key);
      await settle(page);
      await step(key, focus());
    }
    await page.keyboard.press('Enter');
    await settle(page);
    await step('opened', title());
    await step('told by Enter', events());
  },

  async calendarKeys({ page, show, step, events, focus }) {
    await show('calendar', { settings: { create: true, move: true } });
    await settle(page);
    await events();
    await page.locator('[data-region=time-grid]').focus();
    for (const key of ['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'End', 'Home', 'ArrowDown']) {
      await page.keyboard.press(key);
      await page.waitForTimeout(60);
      await step(key, heard(page, '.sd-calendar'));
    }
    await page.keyboard.press('Enter');
    await settle(page);
    await step('made', events());
    await step('told', heard(page, '.sd-calendar'));
    await page.locator('[data-event-id=standup]').focus();
    for (const key of [
      'Alt+ArrowDown',
      'Alt+ArrowRight',
      'Alt+Shift+ArrowDown',
      'Alt+ArrowUp',
      'Enter',
      'Escape',
    ]) {
      await page.keyboard.press(key);
      await settle(page);
      await step(key, events());
      await step('heard after ' + key, heard(page, '.sd-calendar'));
      await step('focus after ' + key, focus());
    }
    await page.locator('[data-event-id=budget]').focus();
    await page.keyboard.press('Alt+ArrowDown');
    await settle(page);
    await step('locked', events());
  },

  async calendarDrag({ page, show, patch, step, events, text }) {
    await show('calendar', { settings: { create: true, move: true } });
    await settle(page);
    await events();
    await drag(page, '[data-event-id=standup]', [165, 96]);
    await settle(page);
    await step('moved', events());
    await step('blocks', boxes(page, '.sd-calendar', '[data-event-id]', 'data-event-id'));
    await drag(page, '[data-event-id=client] [data-resize-handle]', [0, 48]);
    await settle(page);
    await step('longer', events());
    await drag(page, '[data-event-id=weekly]', [0, 48]);
    await page.waitForTimeout(100);
    await step('question', text('[role=alertdialog]'));
    await page.locator('[data-scope=following]').click();
    await settle(page);
    await step('one and the next', events());
    for (const answer of ['reject', 'cancel', 'error']) {
      await patch({ settings: { create: true, move: true, answer } });
      await settle(page);
      await events();
      await drag(page, '[data-event-id=client]', [0, 48]);
      await settle(page);
      await step(answer, events());
      await step('said for ' + answer, heard(page, '.sd-calendar'));
      await step('band for ' + answer, text('.sd-calendar'));
    }
    await patch({ settings: { create: true, move: true, key: 1 } });
    await settle(page);
    await events();
    // Draw over the hours of an empty day.
    const column = await page.locator('[data-day-column]').nth(2).boundingBox();
    const grid = await page.locator('[data-region=time-grid]').boundingBox();
    const hour = grid.height / 24;
    await page.mouse.move(column.x + 30, grid.y + hour * 11.2);
    await page.mouse.down();
    await page.mouse.move(column.x + 30, grid.y + hour * 12, { steps: 4 });
    await page.mouse.move(column.x + 30, grid.y + hour * 12.7, { steps: 4 });
    await page.mouse.up();
    await settle(page);
    await step('drawn', events());
    await page.mouse.click(column.x + 30, grid.y + hour * 9.2);
    await settle(page);
    await step('clicked', events());
    await show('calendar', { readonly: true, settings: { create: true, move: true } });
    await settle(page);
    await events();
    await drag(page, '[data-event-id=standup]', [0, 48]);
    await settle(page);
    await step('read only', events());
  },

  async calendarNarrow({ page, show, patch, step, aria, text }) {
    await show('calendar', { width: 390, settings: { create: true, move: true } });
    await settle(page);
    await step('week', text());
    await step('for a reader', aria());
    for (const view of ['month', 'agenda']) {
      await patch({ view });
      await settle(page);
      await step(view, text());
    }
  },

  async scheduler({ page, show, patch, step, aria, text, events }) {
    await show('scheduler', { settings: { create: true, move: true } });
    await settle(page);
    await step('day', aria());
    await step('asked', events());
    await step('blocks', boxes(page, '.sd-scheduler', '[data-event-id]', 'data-event-id'));
    await step('names', titles(page, '[data-event-id]'));
    for (const view of ['week', 'month']) {
      await patch({ view });
      await settle(page);
      await step(view, text());
      await step(view + ' for a reader', aria());
      await step(view + ' blocks', boxes(page, '.sd-scheduler', '[data-event-id]', 'data-event-id'));
      await step(view + ' asked', events());
    }
    await patch({ cells: true });
    await settle(page);
    await step('cells', text());
    await patch({ cells: false, view: 'week', hideWeekends: true, resourceLabel: 'Phòng họp' });
    await settle(page);
    await step('without the weekend', text());
    await patch({ resources: [] });
    await settle(page);
    await step('without rooms', text());
    await patch({ resources: undefined, settings: { fail: true } });
    await settle(page);
    await step('failed', text());
  },

  async schedulerKeys({ page, show, step, events, focus }) {
    await show('scheduler', { settings: { create: true, move: true } });
    await settle(page);
    await events();
    await page.locator('.sd-scheduler [role=grid]').focus();
    for (const key of [
      'ArrowRight',
      'ArrowLeft',
      'ArrowDown',
      'ArrowDown',
      'End',
      'Home',
      'Control+Home',
      'Alt+Enter',
      'ArrowDown',
      'Alt+Enter',
    ]) {
      await page.keyboard.press(key);
      await page.waitForTimeout(60);
      await step(key, heard(page, '.sd-scheduler'));
    }
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await settle(page);
    await step('made', events());
    // Two groups are closed now.
    await show('scheduler', { settings: { create: true, move: true } });
    await settle(page);
    await events();
    await page.locator('[data-event-id=e2]').focus();
    for (const key of [
      'Alt+ArrowRight',
      'Alt+ArrowDown',
      'Alt+ArrowDown',
      'Alt+Shift+ArrowRight',
      'Enter',
      'Escape',
    ]) {
      await page.keyboard.press(key);
      await settle(page);
      await step(key, events());
      await step('heard after ' + key, heard(page, '.sd-scheduler'));
      await step('focus after ' + key, focus());
    }
    await page.locator('[data-event-id=e1]').focus();
    await page.keyboard.press('Alt+ArrowDown');
    await settle(page);
    await step('past the refused room', events());
  },

  async schedulerDrag({ page, show, patch, step, events, text }) {
    await show('scheduler', { settings: { create: true, move: true } });
    await settle(page);
    await events();
    await drag(page, '[data-event-id=e2]', [80, 0]);
    await settle(page);
    await step('later', events());
    await drag(page, '[data-event-id=e3]', [-80, -60]);
    await settle(page);
    await step('another room', events());
    await step('blocks', boxes(page, '.sd-scheduler', '[data-event-id]', 'data-event-id'));
    await drag(page, '[data-event-id=e1]', [0, 60]);
    await settle(page);
    await step('refused', events());
    await step('said', heard(page, '.sd-scheduler'));
    await patch({ settings: { move: true, axis: 'resource' } });
    await settle(page);
    await events();
    await drag(page, '[data-event-id=e2]', [160, 60]);
    await settle(page);
    await step('only the room', events());
    await patch({ settings: { move: true, answer: 'reject' }, view: 'week' });
    await settle(page);
    await events();
    await drag(page, '[data-event-id=e3]', [140, 0]);
    await settle(page);
    await step('rejected', events());
    await step('texts', text());
  },

  async dispatchBoard({ page, show, patch, step, aria, text, events, focus }) {
    const card = (name) => page.locator('.sd-dispatch-board').getByRole('article', { name });
    await show('dispatchBoard', { settings: { suggest: true } });
    await settle(page);
    await step('board', text());
    await step('for a reader', aria());
    await events();
    await card('Đơn 101').getByRole('button').first().click();
    await page.waitForTimeout(100);
    await step('placing', text());
    await step('told', events());
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    await step('stopped', events());
    await step('focus', focus());
    for (const key of ['ArrowDown', 'End', 'Home']) {
      await page.keyboard.press(key);
      await step(key, focus());
    }
    await page.keyboard.press('Shift+F10');
    await settle(page);
    await step('proposals', page.locator('[role=menuitem]').allInnerTexts());
    await page.locator('[role=menuitem]').first().click();
    await settle(page);
    await step('placed', events());
    await step('board with it', text());
    await step('heard', heard(page, '.sd-dispatch-board'));
    await patch({ settings: { suggest: true, answer: 'reject' } });
    await settle(page);
    await events();
    await card('Đơn 102').getByRole('button').first().click();
    const row = await page.locator('.sd-dispatch-board [role=grid] [data-event-id=x2]').boundingBox();
    await page.mouse.click(row.x + 200, row.y + 10);
    await settle(page);
    await step('refused', events());
    await step('band', text());
    await patch({ readonly: true });
    await step('read only', text());
  },

  async dispatchReturn({ page, show, step, text, events, focus }) {
    await show('dispatchBoard', { settings: {} });
    await settle(page);
    await events();
    await page.locator('[data-event-id=x1]').focus();
    await page.keyboard.press('Delete');
    await settle(page);
    const dialog = page.getByRole('dialog').last();
    await step('question', dialog.locator('button').allInnerTexts());
    await dialog.getByRole('button').last().click();
    await page.waitForTimeout(500);
    await step('returned', events());
    await step('board', text());
    await step('focus', focus());
  },

  async dispatchPages({ page, show, patch, step, text, events }) {
    await show('dispatchBoard', { settings: { remote: true } });
    await settle(page);
    await step('first page', text());
    await step('asked', events());
    await page.locator('.sd-dispatch-board').getByRole('button', { name: /thêm/i }).click();
    await settle(page);
    await step('second page', text());
    await step('asked again', events());
    await patch({ width: 700 });
    await settle(page);
    await step('narrow', text());
  },

  async kanban({ page, show, patch, step, aria, text, events }) {
    await show('kanban', { settings: { move: true }, searchable: true });
    await step('board', aria());
    await step('texts', text());
    await step('cards', boxes(page, '.sd-kanban', '[data-card-id]', 'data-card-id'));
    await step('columns', boxes(page, '.sd-kanban', '[data-column-id]', 'data-column-id'));
    await page.locator('[data-card-id=c1] [data-kanban-card-main]').click();
    await step('selected', events());
    await step('heard', heard(page, '#stage'));
    await page.keyboard.press('Escape');
    await step('not selected', events());
    await patch({ keyword: ' LAN' });
    await step('found', text());
    await patch({ keyword: '', collapsedColumns: ['new'] });
    await step('folded', text());
    await step('folded columns', boxes(page, '.sd-kanban', '[data-column-id]', 'data-column-id'));
    await patch({ collapsedColumns: [], readonly: true });
    await step('read only', aria());
    await patch({ readonly: false, disabled: true });
    await step('disabled', aria());
    await patch({ disabled: false, items: [{ id: 'x', columnId: 'nowhere', title: 'X' }] });
    await step('invalid', text());
    await patch({ items: [], columns: [] });
    await step('nothing', text());
  },

  async kanbanMoves({ page, show, patch, step, events, focus }) {
    const board = () =>
      page
        .locator('[data-column-id]')
        .evaluateAll((all) =>
          all.map((column) =>
            [...column.querySelectorAll('[data-card-id]')].map((card) => card.dataset.cardId),
          ),
        );
    const main = (id) => page.locator(`[data-card-id="${id}"] [data-kanban-card-main]`);
    for (const reorder of [false, true]) {
      const kind = reorder ? ' with an order' : '';
      await show('kanban', { settings: { move: true, reorder } });
      await main('c1').focus();
      for (const key of [
        'Alt+ArrowDown',
        'Alt+ArrowRight',
        'Alt+ArrowRight',
        'Alt+ArrowRight',
        'Alt+ArrowUp',
        'Alt+ArrowLeft',
      ]) {
        await page.keyboard.press(key);
        await settle(page);
        await step(key + kind, events());
        await step(`board after ${key}${kind}`, board());
        await step(`heard after ${key}${kind}`, heard(page, '#stage'));
        await step(`focus after ${key}${kind}`, focus());
      }
      await main('c3').focus();
      await page.keyboard.press('Alt+ArrowRight');
      await settle(page);
      await step('past the refused column' + kind, events());
      await page.locator('[data-card-id=c2]').getByRole('button').nth(1).click();
      await settle(page);
      await step(
        'menu' + kind,
        page
          .locator('[role=menuitem]')
          .evaluateAll((all) =>
            all.map((item) => [
              item.innerText.trim(),
              item.getAttribute('aria-disabled') === 'true' || !!item.disabled,
            ]),
          ),
      );
      await page.locator('[role=menuitem]').filter({ hasText: 'Xong' }).click();
      await settle(page);
      await step('by the menu' + kind, events());
      await step('board by the menu' + kind, board());
      await step('focus by the menu' + kind, focus());
      await drag(page, '[data-card-id=c2]', '[data-column-id=new]');
      await settle(page);
      await step('dropped' + kind, events());
      await step('board after the drop' + kind, board());
      await drag(page, '[data-card-id=c2]', '[data-column-id=old]');
      await settle(page);
      await step('dropped where it can not be' + kind, events());
      await step('heard then' + kind, heard(page, '#stage'));
    }
    for (const answer of ['reject', 'cancel', 'error']) {
      await patch({ settings: { move: true, answer } });
      await events();
      await main('c2').focus();
      await page.keyboard.press('Alt+ArrowRight');
      await settle(page);
      await step(answer, events());
      await step('said for ' + answer, heard(page, '#stage'));
      await step('card for ' + answer, seen(page, '[data-card-id=c2]'));
    }
  },

  async kanbanPages({ page, show, patch, step, text, events, call }) {
    await show('kanban', { settings: { move: true, remote: true }, searchable: true });
    await settle(page);
    await step('first pages', text());
    await step('asked', events());
    await page.locator('[data-column-id=new]').getByRole('button', { name: /thêm/i }).click();
    await settle(page);
    await step('second page', text());
    await step('asked again', events());
    await page.locator('[data-card-id=new-1] [data-kanban-card-main]').focus();
    await page.keyboard.press('Alt+ArrowRight');
    await settle(page);
    await step('moved', text());
    await step('told', events());
    await patch({ keyword: 'Thẻ 1' });
    await page.waitForTimeout(600);
    await step('found', text());
    await step('asked for the text', events());
    await call('reload', 'new');
    await settle(page);
    await step('asked for one column', events());
    await patch({ keyword: '', settings: { remote: true, fail: true } });
    await page.waitForTimeout(600);
    await step('failed', text());
  },
};

export const scenarios = Object.fromEntries(
  Object.entries(steps).map(([name, run]) => [
    name,
    (tools) =>
      run({
        ...tools,
        text: (root) => seen(tools.page, root),
        aria: (root) => named(tools.page, root),
        focus: () => focused(tools.page),
        events: async () => sorted(await tools.events()),
      }),
  ]),
);
