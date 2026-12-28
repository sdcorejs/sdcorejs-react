// Faults the review before 1.0.0 found in the layout. jsdom has no layout, so only a browser shows them.
import { expect, test, type Locator, type Page } from '@playwright/test';

async function box(target: Locator) {
  const rect = await target.boundingBox();
  if (!rect) throw new Error('Expected a visible element');
  return { ...rect, right: rect.x + rect.width, bottom: rect.y + rect.height };
}
const main = (page: Page) => page.locator('main');

test.describe('forms', () => {
  test('an error stands under the time field and not over its label', async ({ page }) => {
    await page.goto('/#time');
    const input = main(page).locator('.sd-time input').first();
    await input.fill('99');
    await input.blur();
    const field = main(page).locator('.sd-time').first();
    const [error, control, label] = [
      await box(field.getByRole('alert')),
      await box(field.locator('.sd-input__control')),
      await box(field.locator('label').first()),
    ];
    expect(error.y).toBeGreaterThanOrEqual(control.bottom);
    expect(error.y).toBeGreaterThan(label.bottom);
  });

  test('the time panel opens at the time of the field', async ({ page }) => {
    await page.goto('/#time');
    const input = main(page).locator('.sd-time input').first();
    await input.fill('17:45');
    await input.press('Alt+ArrowDown');
    const columns = page.locator('.sd-time-panel__column');
    await expect(columns).toHaveCount(2);
    for (const [index, text] of ['17', '45'].entries()) {
      const option = columns.nth(index).getByRole('option', { selected: true });
      await expect(option).toHaveText(text);
      await expect(option).toBeInViewport({ ratio: 1 });
    }
  });

  test('Tab leaves a list of several choices as it is', async ({ page, isMobile }) => {
    test.skip(isMobile, 'A phone has no Tab key.');
    await page.goto('/#select');
    const field = main(page).locator('.sd-selection:has(.ant-select-selection-item)').first();
    const input = field.getByRole('combobox');
    await input.scrollIntoViewIfNeeded();
    await input.click();
    await expect(input).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('ArrowDown');
    const chosen = () => field.locator('.ant-select-selection-item').allTextContents();
    const before = await chosen();
    expect(before).toContain('Đà Nẵng');
    await page.keyboard.press('Tab');
    await expect(input).toHaveAttribute('aria-expanded', 'false');
    await expect(input).not.toBeFocused();
    // The changed value arrives a moment after the key.
    await page.waitForTimeout(300);
    expect(await chosen()).toEqual(before);
  });

  test('a phone does not zoom into a field, as its text has 16 pixels', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Only for a coarse pointer.');
    const routes = [
      'input',
      'input-number',
      'date',
      'date-range',
      'time',
      'select',
      'textarea',
      'query-bar',
      'editor',
    ];
    for (const route of routes) {
      await page.goto('/#' + route);
      // The switches of the page itself are no fields of the library.
      const inputs = main(page).locator(
        '[class*="sd-"]:not(.sd-core) :is(input:not([type=checkbox], [type=radio], [type=file]), textarea, [contenteditable=true]):visible',
      );
      await expect(inputs.first()).toBeVisible();
      const sizes = await inputs.evaluateAll((all) =>
        all.map((node) => parseFloat(getComputedStyle(node).fontSize)),
      );
      expect(Math.min(...sizes), route).toBeGreaterThanOrEqual(16);
    }
  });

  test('marks above capital letters are drawn whole', async ({ page }) => {
    await page.goto('/#chip');
    const text = main(page).locator('.sd-chip-field__text').first();
    await expect(text).toBeVisible();
    expect(await text.evaluate((node) => getComputedStyle(node).overflowY)).toBe('visible');
    await page.goto('/#button');
    const label = main(page).locator('.sd-button__label').first();
    expect(await label.evaluate((node) => getComputedStyle(node).overflowY)).toBe('visible');
  });
});

test.describe('table', () => {
  test('the first tick does not move the rows', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Cards show their bar at the bottom of the screen.');
    await page.goto('/#table');
    const table = main(page).locator('.sd-table', { hasText: 'Mã phiếu' }).first();
    const second = table.locator('tbody input[type=checkbox]').nth(1);
    await second.scrollIntoViewIfNeeded();
    const before = await box(second);
    await table.locator('tbody input[type=checkbox]').first().click();
    const bar = table.locator('.sd-table__bulk');
    await expect(bar).toBeVisible();
    expect((await box(second)).y).toBeCloseTo(before.y, 0);
  });

  test('another page starts at its first row', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Cards scroll with the page.');
    await page.setViewportSize({ width: 1366, height: 640 });
    await page.goto('/#page-list');
    const rows = main(page).locator('.ant-table-content').first();
    await expect(rows.locator('tbody tr').nth(5)).toBeVisible();
    const scrolled = () => rows.evaluate((node) => node.scrollTop);
    await rows.evaluate((node) => (node.scrollTop = node.scrollHeight));
    expect(await scrolled()).toBeGreaterThan(0);
    await main(page).getByRole('button', { name: 'Trang sau' }).first().click();
    await expect.poll(scrolled).toBe(0);
  });

  test('a filter button stands under the title of its number column', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Cards have no header.');
    await page.goto('/#products');
    const headings = main(page).locator(
      '.sd-table__heading[data-align="right"]:has(> .sd-table__filter-trigger)',
    );
    await expect(headings.first()).toBeVisible();
    // Both ends in one look, as the columns still move while the page loads.
    const gaps = () =>
      headings.evaluateAll((all) =>
        all.map((heading) => {
          const icon = heading.querySelector('.sd-table__filter-trigger')!;
          return heading.getBoundingClientRect().right - icon.getBoundingClientRect().right;
        }),
      );
    await expect.poll(async () => Math.max(...(await gaps()))).toBeLessThan(4);
  });

  test('a filter for two dates shows both of them', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Cards open their filters in a sheet.');
    for (const route of ['table', 'generic']) {
      await page.goto('/#' + route);
      const inputs = main(page).locator('.sd-table .sd-date-range input:visible');
      await expect(inputs.first()).toBeVisible();
      // The whole of 28/12/2026 in the font of the field
      const cut = await inputs.evaluateAll((all) =>
        (all as HTMLInputElement[]).map((input) => {
          const css = getComputedStyle(input);
          const pen = document.createElement('canvas').getContext('2d')!;
          pen.font = css.font;
          const room = input.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
          return room - pen.measureText('28/12/2026').width;
        }),
      );
      expect(Math.min(...cut), route).toBeGreaterThanOrEqual(0);
    }
  });

  test('gives way inside a grid, so that the pager stays on the screen', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Only a narrow screen shows it.');
    await page.goto('/#view-tabs');
    const table = main(page).locator('.sd-table').first();
    await expect(table).toBeVisible();
    expect((await box(table)).right).toBeLessThanOrEqual(390);
  });
});

test('the black button is readable in the dark theme', async ({ page }) => {
  await page.goto('/#button');
  await page.getByRole('button', { name: 'Chế độ tối' }).click();
  const button = main(page).locator('.sd-button__trigger[data-type="outline"], .sd-button__trigger').first();
  const contrast = await button.evaluate((node) => {
    node.setAttribute('data-color', 'black');
    node.setAttribute('data-type', 'text');
    const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const light = (color: string) => {
      pen.fillStyle = color;
      pen.fillRect(0, 0, 1, 1);
      const [r, g, b] = [...pen.getImageData(0, 0, 1, 1).data].map((value) => {
        const part = value / 255;
        return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const css = getComputedStyle(node);
    const [ink, surface] = [
      light(css.getPropertyValue('--sd-black')),
      light(css.getPropertyValue('--sd-surface')),
    ];
    return (Math.max(ink, surface) + 0.05) / (Math.min(ink, surface) + 0.05);
  });
  expect(contrast).toBeGreaterThan(7);
});

test.describe('screens', () => {
  test('a page in the layout is printed whole', async ({ page, isMobile }) => {
    const area = page.locator('.sd-page__area:visible').first();
    const heights = () => area.evaluate((node) => [node.clientHeight, node.scrollHeight]);
    await page.goto('/#office/1/orders/DH-1055');
    await expect(area).toContainText('Hàng trong đơn');
    await page.emulateMedia({ media: 'print' });
    const [shown, whole] = await heights();
    expect(whole).toBeGreaterThan(200);
    expect(shown).toBeGreaterThanOrEqual(whole!);
    if (isMobile) return;
    // The list scrolls its rows inside the page.
    await page.emulateMedia({ media: 'screen' });
    await page.goto('/#office/1/orders');
    const rows = area.locator('tbody tr.ant-table-row');
    await expect(rows.nth(5)).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    const last = await box(rows.last());
    const sheet = await box(area);
    expect(sheet.bottom).toBeGreaterThanOrEqual(last.bottom);
    expect((await box(area.locator('.sd-table'))).bottom).toBeGreaterThanOrEqual(last.bottom);
  });

  test('the order form does not scroll sideways on a phone', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Only a narrow screen shows it.');
    await page.goto('/#samples/pattern/order/create');
    await expect(page.locator('.sd-pattern-lines')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  test('an approval on a tablet takes the place of the list', async ({ page, isMobile }) => {
    test.skip(isMobile, 'The width is set here.');
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/#samples/pattern/approval');
    const list = page.locator('.sd-pattern-approval__list');
    const detail = page.locator('.sd-pattern-approval__detail');
    await expect(list).toBeVisible();
    await expect(detail).toBeHidden();
    await list.locator('tbody a, tbody button').first().click();
    await expect(detail).toBeVisible();
    await expect(list).toBeHidden();
    expect((await box(detail)).width).toBeGreaterThan(600);
    await page.locator('.sd-pattern-approval__back').click();
    await expect(list).toBeVisible();
  });
});
