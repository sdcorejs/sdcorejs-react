// Barcodes and print sheets.
import { both, same, withScreen } from '../screen.mjs';

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

export function accept(result) {
  for (const name of ['printLabels', 'printDocument'])
    result.accept(
      name,
      'The sign of a required field is a text. Angular draws it with a style.',
      both(
        (angular, react) => typeof react === 'string' && react.replace('Khổ giấy *', 'Khổ giấy') === angular,
      ),
    );
  result.accept(
    'printDocument',
    'A button that waits says that it cannot be used.',
    both((angular, react) =>
      same(
        angular.map((line) => (line === 'button In' ? line + ' [disabled]' : line)),
        react,
      ),
    ),
  );
}

/** Everything that a printer would get of a code. */
const drawing = (page, root = '#stage') =>
  page.locator(root).evaluate((root) =>
    [...root.querySelectorAll('.sd-barcode')].map((code) => {
      const svg = code.querySelector('svg');
      if (!svg) return code.textContent.trim();
      const { width, height } = svg.getBoundingClientRect();
      return {
        name: svg.getAttribute('aria-label'),
        size: [svg.getAttribute('width'), svg.getAttribute('height'), svg.getAttribute('viewBox')],
        shown: [Math.round(width), Math.round(height)],
        bars: svg.querySelector('path').getAttribute('d'),
        texts: [...svg.querySelectorAll('text')].map((text) => [
          text.textContent,
          ...['x', 'y', 'text-anchor', 'font-size'].map((name) => text.getAttribute(name)),
        ]),
      };
    }),
  );
/** Pages, labels and their places in millimetres of the paper. */
const sheet = (page) =>
  page.locator('.sd-print-sheet').evaluate((root) => {
    const pages = root.querySelector('.sd-print-sheet__pages');
    if (!pages) return null;
    return [...pages.querySelectorAll('.sd-print-sheet__page')].map((page) => {
      const paper = page.getBoundingClientRect();
      return {
        paper: [Math.round(paper.width), Math.round(paper.height)],
        dropped: page.dataset.dropped === 'true',
        labels: [...page.querySelectorAll('.sd-print-sheet__label')].map((label) => {
          const box = label.getBoundingClientRect();
          return [
            label.dataset.index ?? 'blank',
            label.dataset.copy ?? '',
            label.dataset.failed ?? '',
            Math.round(box.left - paper.left),
            Math.round(box.top - paper.top),
          ].join(' ');
        }),
        breaks: page.querySelectorAll('.sd-print-sheet__break').length,
      };
    });
  });
/** What is left on paper. */
async function printed(page, look) {
  await page.emulateMedia({ media: 'print' });
  const result = await look();
  await page.emulateMedia({ media: null });
  return result;
}
const rules = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('style')]
      .map((style) => /@page\s*\{[^}]*\}/.exec(style.textContent)?.[0].replace(/\s+/g, ' '))
      .filter(Boolean),
  );

export const scenarios = withScreen({
  async barcode({ page, show, step, events }) {
    const codes = {
      code_128: [
        'ABC-123',
        '0123456789',
        '12345',
        'a',
        ' x ',
        'A1234567B',
        '~!@#$%^&*()',
        'Hà Nội',
        'a\tb',
        '',
      ],
      ean_13: ['893850527012', '8938505270127', '8938505270120', '123', '59012341234a7', '0000000000000'],
      qr_code: ['https://sdcorejs.com', 'fail', 'empty', 'Hà Nội'],
    };
    for (const [format, values] of Object.entries(codes))
      for (const value of values) {
        await show('barcode', { value, format });
        await step(`${format} ${value}`, drawing(page));
        await step(`${format} ${value} told`, events());
      }
    for (const props of [
      { height: 20 },
      { height: 0 },
      { height: 'x' },
      { moduleWidth: 0.5 },
      { moduleWidth: -1 },
      { showText: false },
      { ariaLabel: 'Mã kiện hàng' },
      { width: 60 },
      { format: 'ean_13', value: '893850527012', height: 30, moduleWidth: 0.264 },
      { format: 'ean_13', value: '893850527012', showText: false },
      { format: 'qr_code', moduleWidth: 1, errorCorrection: 'H' },
      { format: 'qr_code', showText: false },
      { value: 'A'.repeat(60) },
      { value: '1'.repeat(60) },
    ]) {
      await show('barcode', { value: 'SO-1042', ...props });
      await step(JSON.stringify(props), drawing(page));
    }
  },

  async printLabels({ page, show, patch, step, aria, text, events }) {
    await show('printSheet', { labels: true, paper: 'a4-3x8', papers: ['a4-3x8', 'label-100x150', 'A5'] });
    await page.waitForTimeout(200);
    await step('labels', sheet(page));
    await step('controls', aria('.sd-print-sheet__toolbar'));
    await step('words', text('.sd-print-sheet__toolbar'));
    await step('rules', rules(page));
    await patch({ copies: 3, startAt: 2 });
    await step('copies', sheet(page));
    await step('words for copies', text('.sd-print-sheet__toolbar'));
    await patch({ copies: 9, startAt: 0 });
    await step('two pages', sheet(page));
    await patch({ copies: 1, paper: 'label-100x150' });
    await page.waitForTimeout(100);
    await step('one label a page', sheet(page));
    await step('rules for one label', rules(page));
    await patch({ broken: 1 });
    await page.waitForTimeout(100);
    await step('a broken label', sheet(page));
    await step('told', events());
    await step('its words', text());
    await patch({ paper: 'a4-3x8' });
    await page.waitForTimeout(100);
    await step('a broken label on a sheet', sheet(page));
    await patch({
      paper: {
        ...{ id: 'own', label: 'Riêng', width: 100, height: 60, unit: 'mm', margin: '5mm' },
        grid: { cols: 2, rows: 1, gapX: 4 },
      },
      broken: undefined,
      copies: 2,
    });
    await page.waitForTimeout(100);
    await step('an own paper', sheet(page));
    await step('its rules', rules(page));
    await step('its controls', text('.sd-print-sheet__toolbar'));
  },

  async printDocument({ page, show, patch, step, aria, text, events }) {
    await show('printSheet', { paper: 'A5', papers: ['A5', 'A4'] });
    await page.waitForTimeout(200);
    await step('document', sheet(page));
    await step('controls', aria());
    await step('rules', rules(page));
    await patch({ orientation: 'landscape' });
    await page.waitForTimeout(100);
    await step('turned', sheet(page));
    await step('rules when turned', rules(page));
    await patch({ orientation: 'portrait', margin: '5mm 12mm' });
    await step('own margin', rules(page));
    await patch({ margin: 'x' });
    await step('wrong margin', rules(page));
    await patch({ margin: undefined, long: 500 });
    await page.waitForTimeout(200);
    await step('longer than a page', sheet(page));
    await step('words', text('.sd-print-sheet__caption'));
    await patch({ preview: 'actual' });
    await page.waitForTimeout(100);
    await step('real size', sheet(page));
    await patch({ preview: false });
    await step('no preview', page.locator('.sd-print-sheet__preview').isVisible());
    await patch({ preview: 'fit', hideToolbar: true });
    await step('without a toolbar', aria());
    await patch({ hideToolbar: false, ready: false, progress: { done: 3, total: 10 } });
    await step('prepares', text());
    await step('its button', aria('.sd-print-sheet__toolbar'));
    await patch({ ready: false, progress: undefined });
    await step('prepares without a number', text('.sd-print-sheet__status'));
    await step('nothing told', events());
  },

  async printing({ page, show, step, events, focus }) {
    await show('printSheet', { labels: true, paper: 'a4-3x8' });
    await page.waitForTimeout(200);
    await page.getByRole('button', { name: /in/i }).last().click();
    await page.waitForTimeout(100);
    await step('asked', events());
    await page.evaluate(() => window.printer.close());
    await page.waitForTimeout(100);
    await step('done', events());
    await step('focus', focus());
    await step('said', page.locator('.sd-print-sheet__live').textContent());
    const visible = () =>
      page.evaluate(() =>
        [
          '.sd-print-sheet__toolbar',
          '.sd-print-sheet__caption',
          '.sd-print-sheet__page',
          '.sd-barcode svg',
        ].map((name) => document.querySelector(name)?.checkVisibility({ visibilityProperty: true }) ?? null),
      );
    await step('on the screen', visible());
    await step('on paper', printed(page, visible));
    await step(
      'labels on paper',
      printed(page, () =>
        page.locator('.sd-print-sheet__label').evaluateAll((all) =>
          all.map((label) => {
            const { left, top, width, height } = label.getBoundingClientRect();
            return [left, top + scrollY, width, height].map(Math.round);
          }),
        ),
      ),
    );
    const parallel = page.evaluate(() => {
      const sheet = window.sd.ref();
      return Promise.all([sheet.print(), sheet.print()]).then((all) => all.length);
    });
    await page.waitForTimeout(100);
    await step('one dialog for two calls', events());
    await page.evaluate(() => window.printer.close());
    await step('both end', parallel);
  },
});
