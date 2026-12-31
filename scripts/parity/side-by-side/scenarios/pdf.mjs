// The viewer of PDF files, with the ten pages of the showcase.
import { samplePdf } from '../../../../showcase/src/sample-pdf.ts';
import { both, same, withScreen } from '../screen.mjs';

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

/** What the viewers told, without the zoom, which Angular tells for every page that it draws. */
const told = (events) => events.filter(([name]) => name !== 'zoomChange');
const inOrder = (events) => events.map((event) => JSON.stringify(event)).sort();
/** The first page is no change of the page in React. */
const news = (events) =>
  events.some(([name]) => name === 'loaded')
    ? events.filter((_, at) => events[at][0] !== 'pageChange')
    : events;

export function accept(result) {
  const zoom =
    'React has other space around the pages and tells a zoom once. Angular tells the first page as a change, and shows the zoom of the page that it drew last. A wide page has another one.';
  for (const name of ['pdf', 'pdfPanel', 'pdfSearch', 'pdfSettings']) {
    result.accept(
      name,
      zoom,
      both((angular, react, step) => {
        if (step === 'loaded') return same(news(told(angular)), told(react));
        if (!Array.isArray(angular[2])) return false;
        const [at, , events] = angular;
        const [page, , own] = react;
        // A page is told again when a chapter is chosen before the first events were read.
        const last = (all) => all.filter(([name]) => name === 'pageChange').at(-1)?.[1];
        const calm = (all) => inOrder(news(told(all)));
        const shown = [
          parseInt(angular[1]),
          ...events.filter(([name]) => name === 'zoomChange').map(([, value]) => value * 100),
        ];
        return (
          at === page &&
          shown.some((value) => Math.abs(value - parseInt(react[1])) <= 12) &&
          same(calm(events), calm(own)) &&
          (last(events) === last(own) || !last(own))
        );
      }),
    );
    result.accept(
      name,
      'An entry of the contents says its page.',
      both(
        (angular, react, step) =>
          step === 'outline' &&
          same(
            angular,
            react.map((entry) => entry.replace(/ \d+$/, '')),
          ),
      ),
    );
  }
  result.accept(
    'pdfSearch',
    'A new search starts at the page in view. Angular starts at the first page.',
    both(
      (angular, react, step) =>
        ['nothing found', 'cleared'].includes(step) &&
        angular[0] === '1' &&
        react[0] === '10' &&
        same(
          told(angular[2])
            .filter(([name]) => name === 'searchChange')
            .map(([, found]) => [found.term, found.total]),
          told(react[2]).map(([, found]) => [found.term, found.total]),
        ),
    ),
  );
}

const file = Buffer.from(samplePdf()).toString('base64');
const tell = ['loaded', 'pageChange', 'zoomChange', 'download', 'loadError', 'searchChange'];
const style = `#stage :is(sd-preview-pdf, .sd-preview-pdf) { width: 1200px; height: 640px; }`;

/** A viewer with the sample, or with other bytes. */
async function open({ page, show, wait }, props = {}, data = file) {
  await page.addStyleTag({ content: style });
  await show(
    'piece',
    ({ props, data, tell }) => ({
      is: 'SdPreviewPdf',
      held: true,
      source: data && { data: Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0)) },
      title: 'So-tay-kho.pdf',
      tell,
      ...props,
    }),
    { props, data, tell },
  );
  await page
    .locator('#stage canvas')
    .first()
    .waitFor({ timeout: 15_000 })
    .catch(() => {});
  await wait(700);
}
const kit = ({ page, step, events, call, wait }) => {
  const stage = page.locator('#stage');
  const own = {
    stage,
    number: () => stage.getByRole('toolbar').locator('input').first(),
    /** The page in the field, the zoom in the bar, and what the viewer told. */
    async state(label) {
      await wait(450);
      const bar = await stage.getByRole('toolbar').innerText();
      await step(label, [await own.number().inputValue(), /\d+ ?%/.exec(bar)?.[0] ?? null, await events()]);
    },
    async run(method, ...args) {
      await call(method, ...args);
      await own.state([method, ...args].join(' '));
    },
    names: (role, scope = stage) =>
      scope
        .getByRole(role)
        .evaluateAll((all) =>
          all.map((one) => one.getAttribute('aria-label') ?? one.innerText.replace(/\s+/g, ' ').trim()),
        ),
  };
  return own;
};

export const scenarios = withScreen({
  async pdf(tools) {
    const { page, step, events } = tools;
    const own = kit(tools);
    await open(tools);
    await step('loaded', await events());
    await step('buttons', await own.names('button', own.stage.getByRole('toolbar').first()));
    await own.state('first');
    await own.run('nextPage');
    await own.run('goToPage', 5);
    await own.run('prevPage');
    await own.run('goToPage', 99);
    await own.run('goToPage', 1);
    await own.number().fill('7');
    await own.number().press('Enter');
    await own.state('typed');
    await own.number().fill('x');
    await own.number().press('Enter');
    await own.state('typed letters');
    for (const zoom of ['page-actual', 'page-fit', 'page-width', 1.5]) await own.run('setZoom', zoom);
    await own.run('zoomIn');
    await own.run('zoomOut');
    await own.run('zoomOut');
    await own.run('rotate', 'right');
    await own.run('setZoom', 'page-fit');
    await own.run('setScrollMode', 'page');
    await own.run('nextPage');
    await page.keyboard.press('Escape');
  },
  async pdfPanel(tools) {
    const { step, wait } = tools;
    const own = kit(tools);
    await open(tools);
    await step('tabs', await own.names('tab'));
    await step(
      'small pages',
      (await own.names('button')).filter((name) => /^Trang \d+/.test(name)).slice(0, 3),
    );
    await own.stage.getByRole('tab').nth(1).click();
    await wait(300);
    await step('outline', await own.names('treeitem'));
    const entry = (name) => own.stage.getByRole('treeitem', { name }).first();
    await entry(/Picking/).click();
    await own.state('a chapter');
    await entry(/Delivery/).focus();
    await entry(/Delivery/).press('Enter');
    await own.state('with the keyboard');
    await own.stage.getByRole('tab').nth(2).click();
    await wait(300);
    await step('search panel', await tools.text('#stage [role=tabpanel]'));
  },
  async pdfSearch(tools) {
    const { page, step, call, events, wait } = tools;
    const own = kit(tools);
    await open(tools);
    await events();
    await step('found', await call('search', 'pallet'));
    await own.state('searched');
    await call('searchNext');
    await own.state('next');
    await call('searchPrev');
    await call('searchPrev');
    await own.state('before the first');
    await step('whole words', await call('search', 'label', { wholeWord: true }));
    await step('capitals', await call('search', 'record', { caseSensitive: true }));
    await step('nothing', await call('search', 'không có'));
    await own.state('nothing found');
    await call('clearSearch');
    await own.state('cleared');
    // React leaves the field open after a search from outside, so a click would close it.
    await open(tools);
    await events();
    await own.stage.getByRole('button', { name: /^Tìm/ }).first().click();
    await wait(300);
    await page.keyboard.type('scanner');
    await wait(900);
    await own.state('typed');
    await page.keyboard.press('Enter');
    await own.state('Enter');
    await page.keyboard.press('Escape');
    await own.state('closed');
  },
  async pdfFails(tools) {
    const { step, events, text, wait } = tools;
    await open(tools, {}, null);
    await step('nothing', [await text(), await events()]);
    await open(tools, {}, Buffer.from('không phải PDF').toString('base64'));
    await wait(1200);
    await step('broken', [await text(), (await events()).map(([name, value]) => [name, value?.reason])]);
    await open(tools, { source: '/none.pdf' }, null);
    await wait(6000);
    await step('not there', [await text(), (await events()).map(([name, value]) => [name, value?.reason])]);
  },
  /** The settings that hide parts, and where it starts. */
  async pdfSettings(tools) {
    const { step } = tools;
    const own = kit(tools);
    await open(tools, { startPage: 4, initialZoom: 1, sidebar: 'none', downloadable: false });
    await own.state('starts');
    await step('buttons', await own.names('button', own.stage.getByRole('toolbar').first()));
    await step('tabs', await own.names('tab'));
    await open(tools, { showToolbar: false, sidebar: 'outline', scrollMode: 'page' });
    await step('few buttons', await own.names('button', own.stage.getByRole('toolbar').first()));
    await step('outline', await own.names('treeitem'));
  },
});
