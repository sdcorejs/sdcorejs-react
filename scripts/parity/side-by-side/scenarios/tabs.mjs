// The tab router: which tabs a navigation opens, how they close, and how the bar looks and moves.

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

const BAR = '.sd-tab-router__bar, .tab-router__nav';
const PANE = '.sd-tab-router__pane, .tab-router__pane';

export function accept(result) {
  const own = ([url, bar, pages, events]) =>
    JSON.stringify([url, bar, pages.map(([name, ...rest]) => [name.slice(0, 7), ...rest]), events]);
  result.accept(
    'tabPages',
    'a page in the background keeps its own address in React; the Angular router tells every page the query of the open one',
    (_, a, r) => own(JSON.parse(a)) === own(JSON.parse(r)),
  );
  result.accept(
    'tabOrder',
    'the tab that was dragged keeps the focus in React',
    (label, a, r) =>
      label === 'to the right' &&
      a
        .replace('["Tab a","false",-1]', '["Tab a","false",0]')
        .replace('["Tab d","true",0]', '["Tab d","true",-1]') === r,
  );
  // The digits of the count are a little narrower in React, which moves a full bar by a pixel.
  const close = (a, r) =>
    typeof a === 'number'
      ? Math.abs(a - r) <= 1
      : a && typeof a === 'object'
        ? Object.keys(a).every((key) => close(a[key], r[key])) &&
          Object.keys(a).length === Object.keys(r).length
        : a === r || /^(rgba?|color)\(/.test(a);
  result.accept('tabLook', 'the neutral colours of the bar come from the tokens of React', (_, a, r) =>
    close(JSON.parse(a), JSON.parse(r)),
  );
}

/** What both pages show, by role and place and not by class. */
const helpers = ({ page, wait, events }) => {
  // Angular writes the names of its icons as text.
  const name = `(node) => {
    const copy = node.cloneNode(true);
    for (const icon of copy.querySelectorAll('mat-icon, .mat-icon, .material-symbols-outlined')) icon.remove();
    return copy.textContent.replace(/ *Chưa lưu/, ' *').replace(/\\s+/g, ' ').trim();
  }`;
  const focus = () => page.evaluate(`(${name})(document.activeElement)`);
  const bar = () =>
    page.locator(BAR).evaluate((bar, name) => {
      const plain = eval(name);
      const tabs = [...bar.querySelectorAll('[role=tab]')];
      return {
        shown: getComputedStyle(bar).visibility,
        tabs: tabs.map((tab) => [plain(tab), tab.getAttribute('aria-selected'), tab.tabIndex]),
        named: tabs.every((tab) => document.getElementById(tab.getAttribute('aria-controls'))),
      };
    }, name);
  const pages = () =>
    page
      .locator(PANE)
      .evaluateAll((panes) =>
        panes
          .map((pane) => [
            pane.textContent.replace(/\s+/g, ' ').trim(),
            pane.checkVisibility(),
            pane.getAttribute('role'),
          ])
          .sort(),
      );
  const go = async (url, state) => {
    await page.evaluate(([url, state]) => window.tabs.go(url, state), [url, state]);
    await wait(60);
  };
  /** Where the router is, the tabs, the pages, and what the pages told since the last time. */
  const state = async () => {
    const url = await page.evaluate(() => [window.tabs.url(), window.tabs.current()]);
    const told = await events();
    // Several pages can go at once, in any order.
    told.sort(([a, x], [b, y]) => (a === b && a === 'destroyed' ? String(x).localeCompare(y) : 0));
    return [url, await bar(), await pages(), told];
  };
  const tab = (name) => page.getByRole('tab', { name: new RegExp('^Tab ' + name) });
  return { bar, focus, go, state, tab };
};

export const scenarios = {
  async tabPages({ page, step, show, patch, events, wait }) {
    const { go, state, tab } = helpers({ page, wait, events });
    await show('tabRouter', {});
    const steps = [
      ['/tab/a'],
      ['/tab/b?q=1'],
      ['/tab/b?q=2#x'],
      ['/tab/c'],
      ['/tab/a?q=3'],
      ['/tab/d', { replaceTab: true }],
      ['/tab/b', { replaceTab: true }],
      ['/tab/c', { forceReload: true }],
      ['/tab/c', { forceReload: true }],
      ['/tab/e'],
      ['/tab/c', { forceReload: true, replaceTab: true }],
    ];
    for (const [url, options] of steps) {
      await go(url, options);
      await step(url + ' ' + (options ? JSON.stringify(options) : ''), await state());
    }
    await page.getByLabel('Chữ c').fill('giữ lại');
    await tab('b').click();
    await wait(60);
    await step('back to a tab', await state());
    await tab('c').click();
    await step('its text', page.getByLabel('Chữ c').inputValue());
    await patch({ disabled: true });
    await wait(60);
    await step('disabled', page.locator(BAR).count());
  },

  async tabClose({ page, step, show, events, wait }) {
    const { focus, go, state, tab } = helpers({ page, wait, events });
    const open = async (...names) => {
      for (const name of names) await go('/tab/' + name);
      await events();
    };
    const done = async (name) => {
      await wait(80);
      await step(name, await state());
    };
    await show('tabRouter', {});
    await open('a', 'b', 'c', 'd', 'e');
    await tab('b').click();
    await tab('b').click({ button: 'middle' });
    await done('middle button on the open tab');
    await tab('a').click({ button: 'middle' });
    await done('middle button on another tab');
    await tab('e').click();
    await page.keyboard.press('Delete');
    await done('Delete on the last tab');
    await step('focus', focus());
    await page.evaluate(() => window.tabs.refuse(['c']));
    await tab('c').click();
    await page.keyboard.press('Delete');
    await done('refused');
    await open('f', 'g');
    await page.evaluate(() => window.tabs.closeOthers());
    await done('close others');
    await page.evaluate(() => window.tabs.refuse([]));
    await tab('c').click({ button: 'middle' });
    await done('one left');
    await page.evaluate(() => window.tabs.closeOthers());
    await done('nothing to close');
  },

  async tabKeys({ page, step, show, events, wait }) {
    const { bar, focus, go, tab } = helpers({ page, wait, events });
    await show('tabRouter', {});
    for (const name of ['a', 'b', 'dirty', 'c']) await go('/tab/' + name);
    await events();
    await step('bar', bar());
    await tab('c').focus();
    for (const key of [
      'ArrowRight',
      'ArrowRight',
      'ArrowLeft',
      'ArrowLeft',
      'End',
      'Home',
      'ArrowRight',
      'Enter',
      'End',
      'Space',
    ]) {
      await page.keyboard.press(key);
      await wait(60);
      await step('key ' + key, [await focus(), (await bar()).tabs]);
    }
    const menu = () =>
      page.getByRole('menu').evaluate((menu) => {
        const { width } = menu.getBoundingClientRect();
        const items = [...menu.querySelectorAll('[role=menuitem]')];
        return [
          Math.round(width),
          items.map((item) => item.innerText.trim().split('\n').at(-1)),
          items.map((item) => item.getBoundingClientRect().height),
          items.indexOf(document.activeElement),
        ];
      });
    await tab('b').click({ button: 'right', position: { x: 50, y: 10 } });
    await page.mouse.move(600, 280);
    await wait(700);
    await step('menu', menu());
    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'Home', 'End']) {
      await page.keyboard.press(key);
      await step('menu ' + key, menu());
    }
    await page.keyboard.press('Escape');
    await wait(60);
    await step('menu closed', [await page.getByRole('menu').count(), await focus()]);
    await page.keyboard.press('Shift+F10');
    await wait(60);
    await step('menu from the keyboard', menu());
    const [under, item] = await Promise.all([page.getByRole('menu').boundingBox(), tab('b').boundingBox()]);
    await step('under the tab', [under.x - item.x, Math.round(under.y - item.y - item.height)]);
    await page.getByRole('menuitem').nth(1).click();
    await wait(80);
    await step('others closed', [(await bar()).tabs, (await events()).map(String).sort()]);
  },

  async tabLook({ page, step, show, wait }) {
    const { go, tab } = helpers({ page, wait });
    await page.setViewportSize({ width: 1000, height: 700 });
    await page.evaluate(() => (document.body.style.margin = '0'));
    await show('tabRouter', {});
    const look = () =>
      page.locator(BAR).evaluate((bar) => {
        const box = (el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return [x, y, width, height].map((value) => Math.round(value * 10) / 10);
        };
        const tabs = [...bar.querySelectorAll('.sd-tab-router__item, .tab-router__item')];
        const list = bar.querySelector('.sd-tab-router__scroller, .tab-router__scroller');
        return {
          bar: [box(bar), getComputedStyle(bar).backgroundColor],
          tabs: tabs.map((tab) => {
            const { backgroundColor, color, borderRadius } = getComputedStyle(tab);
            const name = tab.querySelector('.sd-tab-router__name, .tab-router__name');
            const close = [...tab.querySelectorAll('button')].at(-1);
            const { fontSize, fontWeight, lineHeight } = getComputedStyle(name);
            return {
              box: box(tab),
              name: box(name).filter((_, index) => index !== 1 && index !== 3),
              text: [fontSize, fontWeight, lineHeight],
              close: [box(close), getComputedStyle(close).opacity],
              colors: [backgroundColor, color, borderRadius],
            };
          }),
          scroll: [list.scrollLeft, list.scrollWidth - list.clientWidth],
          fades: bar.querySelectorAll('.sd-tab-router__fade, .tab-router__fade').length,
        };
      });
    await go('/tab/a');
    await wait(300);
    await step(
      'one tab',
      page.locator(BAR).evaluate((bar) => bar.getBoundingClientRect().height),
    );
    for (const name of ['b', 'dirty']) await go('/tab/' + name);
    await page.mouse.move(500, 600);
    await wait(300);
    await step('three tabs', look());
    await tab('a').hover();
    await step('pointer over a tab', look());
    for (let index = 0; index < 8; index++) await go('/tab/n' + index);
    await page.mouse.move(500, 600);
    await wait(200);
    await step('too many for the bar', look());
    const list = page.getByRole('button', { name: /Danh sách tab/ });
    await list.click();
    const rows = () =>
      page.getByRole('dialog').evaluate((dialog) => ({
        width: dialog.getBoundingClientRect().width,
        name: dialog.getAttribute('aria-label'),
        rows: [...dialog.querySelectorAll('[role=listitem], .tab-router__menu-row')].map((row) => [
          row.innerText.replace(/^home\s+|\s+close$/g, '').trim(),
          row.getBoundingClientRect().height,
          row.querySelector('button').getAttribute('aria-current'),
        ]),
      }));
    await step('list', rows());
    await page.keyboard.press('Escape');
    await wait(60);
    await step('list closed', [
      await page.getByRole('dialog').count(),
      await list.evaluate((el) => el === document.activeElement),
    ]);
    await list.click();
    await page.getByRole('dialog').getByText('Tab a').click();
    await wait(200);
    await step('picked from the list', [await page.getByRole('dialog').count(), await look()]);
    await tab('a').hover();
    await page.mouse.wheel(0, 100);
    await wait(100);
    await step('wheel', look());
  },

  async tabOrder({ page, step, show, events, wait }) {
    const { bar, go, tab } = helpers({ page, wait });
    await show('tabRouter', {});
    for (const name of ['a', 'b', 'c', 'd']) await go('/tab/' + name);
    await events();
    const drag = async (from, to, offset) => {
      const [a, b] = await Promise.all([tab(from).boundingBox(), tab(to).boundingBox()]);
      await page.mouse.move(a.x + 60, a.y + 15);
      await page.mouse.down();
      await page.mouse.move(a.x + 75, a.y + 15, { steps: 3 });
      await page.mouse.move(b.x + b.width / 2 + offset, b.y + 40, { steps: 12 });
      await wait(100);
      await page.mouse.up();
      await wait(400);
    };
    await drag('a', 'c', 40);
    await step('to the right', [(await bar()).tabs, await events()]);
    await drag('d', 'b', -40);
    await step('to the left', [(await bar()).tabs, await events()]);
    await tab('c').click({ button: 'middle' });
    await wait(80);
    await step('close after a move', [(await bar()).tabs, await events()]);
  },

  async tabTitle({ page, step, show, patch, wait }) {
    const { go } = helpers({ page, wait });
    await page.evaluate(() => (document.title = 'Portal'));
    await show('tabRouter', { title: true });
    const title = async () => (await wait(60), page.title());
    await step('no tab', title());
    for (const name of ['a', 'dirty', 'b']) {
      await go('/tab/' + name);
      await step(name, title());
    }
    await patch({ title: false });
    await step('off', title());
    await patch({ title: true });
    await step('on again', title());
    await patch({ disabled: true });
    await step('disabled', title());
  },
};
