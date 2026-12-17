// The address of a page, names for automated tests, and the parts that only show with a mouse.
export const driven = true;

const search = (page) => page.evaluate(() => decodeURIComponent(location.search));
const selected = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[role=tab]')].findIndex(
      (node) => node.getAttribute('aria-selected') === 'true',
    ),
  );
/** Load the page again with another address. */
async function visit(page, query) {
  await page.goto(new URL('/' + query, page.url()).href);
  await page.waitForSelector('[data-ready=true]', { state: 'attached' });
}

export function accept(result) {
  const sorted = (text) =>
    JSON.stringify(
      JSON.parse(text).map((item) =>
        typeof item === 'string' ? item.slice(1).replaceAll('+', ' ').split('&').sort() : item,
      ),
    );
  result.accept(
    'tabAddress',
    'The same parameters in another order.',
    (input, angular, react) => input.includes('&') && sorted(angular) === sorted(react),
  );
  result.accept(
    'tabAddress',
    'A link to a disabled tab opens the first tab in React. Angular opens the disabled one.',
    (input, angular, react) =>
      input === 'open ?tab-don=2' && angular.startsWith('[2') && react.startsWith('[0'),
  );
  result.accept(
    'anchorAddress',
    'Angular writes the section above when it ends exactly at the top edge.',
    (input, angular, react) =>
      /anchor-ho-so=(bb|2)/.test(react) && (input.startsWith('click') || angular[1] === react[1]),
  );
}

export const scenarios = {
  async tabAddress({ page, step, show, events, wait }) {
    const tabs = [{ label: 'Một' }, { label: 'Hai' }, { label: 'Ba', disabled: true }];
    const props = { tabs, autoId: 'don', syncQueryParams: true };
    await show('tabs', props);
    await wait(200);
    await step('start', search(page));
    await page.getByRole('tab', { name: 'Hai' }).click();
    await wait(300);
    await step('second', [await search(page), await page.evaluate(() => history.length)]);
    await page.getByRole('tab', { name: 'Một' }).click();
    await wait(300);
    await step('back to the first', search(page));
    for (const query of [
      '?tab-don=1',
      '?tab-don=1&other=a%20b',
      '?tab-don=9',
      '?tab-don=x',
      '?tab-don=2',
      '?tab-don=-1',
      '?tab-don=',
      '?tab-khac=1',
    ]) {
      await visit(page, query);
      await show('tabs', props);
      await wait(400);
      await step('open ' + query, [await selected(page), await search(page), await events()]);
    }
    await visit(page, '?tab-don=1');
    await show('tabs', { tabs, syncQueryParams: true });
    await wait(300);
    await step('without autoId', [await selected(page), await search(page)]);
    await visit(page, '?tab-don=1');
    await show('tabs', { tabs, autoId: 'don' });
    await wait(300);
    await step('not asked for', [await selected(page), await search(page)]);
  },
  async anchorAddress({ page, step, show, wait }) {
    const items = [{ title: 'A' }, { title: 'B', key: 'bb' }, { title: 'C' }, { title: 'D', key: 'dd' }];
    const props = { items, autoId: 'ho-so', syncQueryParams: true };
    const top = () =>
      page.evaluate(() => {
        const part = [...document.querySelectorAll('#stage div')].find(
          (node) => node.textContent === 'Phần D',
        );
        return Math.round(part.getBoundingClientRect().top / 50);
      });
    await show('anchor', props);
    await wait(600);
    await step('start', search(page));
    for (const name of ['B', 'C', 'A']) {
      await page.locator('#stage').getByText(name, { exact: true }).click();
      await wait(1600);
      await step('click ' + name, search(page));
    }
    for (const query of [
      '?anchor-ho-so=bb',
      '?anchor-ho-so=2',
      '?anchor-ho-so=zz',
      '?anchor-ho-so=9',
      '?anchor-ho-so=1',
    ]) {
      await visit(page, query);
      await show('anchor', props);
      await wait(1200);
      await step('open ' + query, [await top(), await search(page)]);
    }
  },
  async resizable({ page, step, show, call, events, wait, focus }) {
    const dialog = page.getByRole('dialog');
    await show('resizable', { title: 'Đơn' });
    await call('open');
    await wait(500);
    const size = async () => {
      const { width } = await dialog.boundingBox();
      return Math.round(width / 20);
    };
    await step('open', [
      await dialog
        .getByRole('button')
        .evaluateAll((nodes) =>
          nodes.map((node) => node.getAttribute('aria-label') ?? node.textContent.trim()),
        ),
      await focus(),
    ]);
    await step('size', size());
    await dialog.getByRole('button', { name: 'Toàn màn hình' }).click();
    await wait(500);
    await step('full screen', size());
    await dialog.getByRole('button', { name: 'Thu nhỏ' }).click();
    await wait(500);
    await step('minimized', size());
    await dialog.getByRole('button', { name: 'Đóng' }).click();
    await wait(600);
    await step('closed', [await dialog.count(), await events()]);
  },
  async scroll({ page, step, show, wait }) {
    await show('scroll', {});
    const area = page.locator('#stage div').filter({ hasText: 'Dài' }).first();
    const state = () =>
      area.evaluate((node) => {
        const { overflowX, overflowY } = getComputedStyle(node);
        return [overflowX, overflowY, node.scrollTop];
      });
    await page.mouse.move(900, 700);
    await step('outside', state());
    await area.hover();
    await wait(50);
    await step('inside', state());
    await page.mouse.wheel(0, 300);
    await wait(400);
    await step('scrolled', state());
    await page.mouse.move(900, 700);
    await wait(50);
    await step('left', state());
  },
};
