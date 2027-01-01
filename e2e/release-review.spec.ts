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

test.describe('smaller faults', () => {
  /** The distance from the middle of the last icon to the edge of its field. */
  const inset = (field: Locator) =>
    field.evaluate((node) => {
      const icon = [...node.querySelectorAll('svg')].at(-1)!.getBoundingClientRect();
      return node.getBoundingClientRect().right - (icon.left + icon.right) / 2;
    });

  test('the last icon of a field stands at one place', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Buttons are wider on a touch screen.');
    const frames: Record<string, string> = {
      select: '.ant-select',
      'tree-select': '.sd-input__control',
      date: '.sd-input__control',
      datetime: '.sd-input__control',
      time: '.sd-input__control',
      'date-range': '.sd-date-range__frame',
    };
    for (const [route, frame] of Object.entries(frames)) {
      await page.goto('/#' + route);
      const field = main(page).locator(frame).first();
      await expect(field.locator('svg').last()).toBeVisible();
      expect(await inset(field), route).toBeCloseTo(18, 0);
    }
  });

  test('a counter takes no line under the field', async ({ page }) => {
    await page.goto('/#textarea');
    const field = main(page).locator('.sd-input:has(.sd-input__counter)').first();
    await expect(field).toBeVisible();
    const [all, control] = [await box(field), await box(field.locator('.sd-input__control').first())];
    expect(all.bottom - control.bottom).toBeLessThan(4);
  });

  test('the arrow of a range is in the middle, and one ring shows the focus', async ({ page }) => {
    await page.goto('/#date-range');
    const range = main(page).locator('.sd-date-range').first();
    const [start, end] = [range.locator('input').first(), range.locator('input').last()];
    await start.focus();
    expect(await start.evaluate((node) => getComputedStyle(node).outlineStyle)).toBe('none');
    const text = (input: Locator) =>
      input.evaluate((node: HTMLInputElement) => {
        const pen = document.createElement('canvas').getContext('2d')!;
        const style = getComputedStyle(node);
        pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        return pen.measureText(node.value || node.placeholder).width;
      });
    const arrow = await box(range.locator('.sd-date-range__arrow'));
    const before = arrow.x - ((await box(start)).x + (await text(start)));
    const after = (await box(end)).x - arrow.right;
    expect(Math.abs(before - after)).toBeLessThanOrEqual(3);
  });

  test('chips stand in the middle of a taller touch field', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Only for a coarse pointer.');
    await page.goto('/#select');
    const field = main(page).locator('.ant-select-multiple:has(.ant-select-selection-item)').first();
    const chips = field.locator('.ant-select-selection-item');
    // The field first measures how many chips fit.
    await expect
      .poll(async () => {
        const [frame, chip] = [await box(field), await box(chips.first())];
        return Math.abs(chip.y - frame.y - (frame.bottom - chip.bottom));
      })
      .toBeLessThanOrEqual(1);
  });

  test('high contrast mode shows the choice of a radio and of a switch', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    const look = (target: Locator) =>
      target.evaluate((node) => {
        const [own, dot] = [getComputedStyle(node), getComputedStyle(node, '::after')];
        return [own.backgroundColor, dot.backgroundColor];
      });
    await page.goto('/#radio');
    const radios = main(page).locator('.sd-radio').first().locator('.ant-radio');
    const [on, off] = [await look(radios.nth(0)), await look(radios.nth(1))];
    expect(on[0]).not.toBe(off[0]);
    expect(on[0]).not.toBe(on[1]);
    await page.goto('/#switch');
    const button = main(page).getByRole('switch').first();
    const first = (await look(button))[0];
    await button.click();
    await expect.poll(async () => (await look(button))[0]).not.toBe(first);
  });

  test('rows have whole pixels, so that no line of a pinned column is lost', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Cards have no rows.');
    await page.goto('/#table');
    const rows = main(page).locator('.ant-table-row');
    await expect(rows.first()).toBeVisible();
    // Another font shows until the one of the page is there.
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const parts = () =>
      rows.evaluateAll((all) =>
        all
          .map((row) => row.getBoundingClientRect().height)
          .filter((height) => Math.abs(height - Math.round(height)) > 0.02),
      );
    await expect.poll(parts).toEqual([]);
  });

  test('the rows of the files stay flat when their columns get narrow', async ({ page, isMobile }) => {
    test.skip(isMobile, 'A phone has the narrow layout.');
    for (const width of [1280, 1240, 1200, 1160]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/#file-explorer');
      const rows = main(page).locator('.sd-file-explorer__row');
      await expect(rows.nth(1)).toBeVisible();
      // Below 800 px the explorer takes its narrow layout, one step after the window has its new size.
      const explorer = main(page).locator('.sd-file-explorer').first();
      await expect
        .poll(() =>
          explorer.evaluate(
            (node) => node.hasAttribute('data-compact') === node.getBoundingClientRect().width < 800,
          ),
        )
        .toBe(true);
      const heights = await rows.evaluateAll((all) => all.map((row) => row.getBoundingClientRect().height));
      expect(Math.max(...heights), String(width)).toBeLessThanOrEqual(53);
    }
  });
  test('the first tick does not move the files', async ({ page }) => {
    await page.goto('/#file-explorer');
    const boxes = main(page).locator('.sd-file-explorer__scroller input[type=checkbox]');
    await expect(boxes.nth(1)).toBeVisible();
    await boxes.last().scrollIntoViewIfNeeded();
    const before = (await box(boxes.last())).y;
    await boxes.last().click();
    await expect(main(page).locator('.sd-file-explorer__selection')).toBeVisible();
    expect((await box(boxes.last())).y).toBeCloseTo(before, 0);
  });

  test('every level of a long trail can be read on a phone', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Only a narrow screen shows it.');
    await page.goto('/#breadcrumb');
    await main(page).getByText('Hiện đủ các cấp').click();
    const names = main(page).locator('.sd-breadcrumb').first().locator('.sd-breadcrumb__text');
    await expect(names).toHaveCount(6);
    const cut = await names.evaluateAll((all) =>
      all.filter((name) => name.clientWidth < Math.min(40, name.scrollWidth)).map((name) => name.textContent),
    );
    expect(cut).toEqual([]);
  });

  test('many messages scroll and the oldest one can be reached', async ({ page, isMobile }) => {
    test.skip(isMobile, 'The height is set here.');
    await page.setViewportSize({ width: 1024, height: 240 });
    await page.goto('/#notify');
    const show = main(page).getByRole('button', { name: 'Nhiều lỗi cùng lúc' });
    const list = page.locator('.sd-notify');
    for (let count = 1; count < 5; count++) {
      await show.click();
      await expect(page.locator('.sd-toast')).toHaveCount(count);
      // A button ignores a second click within 300 ms.
      await page.waitForTimeout(350);
    }
    // In one step, as the messages also go on their own.
    const [all, bottom] = await list.evaluate((node) => {
      node.scrollTop = node.scrollHeight;
      const toasts = node.querySelectorAll('.sd-toast');
      return [toasts.length, [...toasts].at(-1)!.getBoundingClientRect().bottom];
    });
    expect(all).toBeGreaterThan(2);
    expect(bottom).toBeLessThanOrEqual(240);
  });

  test('a form does not lose the focus and the list when the first drawer loads', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'A phone shows one of them.');
    await page.goto('/#samples/pattern/order');
    const table = page.locator('.sd-table').first();
    const link = table.locator('tbody a').first();
    await expect(link).toBeVisible();
    await table.evaluate((node) => node.setAttribute('data-kept', ''));
    await link.click();
    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible();
    await expect(page.locator('.sd-table[data-kept]')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(drawer).toHaveCount(0);
    await expect(link).toBeFocused();
  });

  test('a record that is not there has a way back', async ({ page }) => {
    await page.goto('/#samples/pattern/product/nothing/detail');
    await page.getByRole('button', { name: 'Về danh sách' }).click();
    await expect(page).toHaveURL(/#samples\/pattern\/product$/);
  });
});
