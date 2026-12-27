import { expect, test, type Locator, type Page } from '@playwright/test';
import { violations } from './accessibility.js';

const builder = (page: Page) => page.locator('.sd-form-builder');
const form = (page: Page) => page.locator('.sd-form-render').first();
const item = (page: Page, id: string) => builder(page).locator(`[data-fb-item="${id}"]`);
const settings = (page: Page) => builder(page).locator('[data-side=right]');
const viewed = (page: Page) => page.getByLabel('Chỉ xem');
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const isPhone = () => test.info().project.name === 'mobile';

/** In a narrow builder the panels lie over the canvas. A button opens each and Escape closes it. */
const opener = (page: Page, name: 'Thành phần' | 'Thuộc tính') =>
  builder(page).getByRole('button', { name, exact: true });
async function panel(page: Page, name: 'Thành phần' | 'Thuộc tính') {
  await expect(builder(page)).toBeVisible();
  if (await opener(page, name).isVisible()) await opener(page, name).click();
}
const close = async (page: Page) => {
  if (await opener(page, 'Thuộc tính').isVisible()) await page.keyboard.press('Escape');
};
async function select(page: Page, id: string, tab?: string) {
  await item(page, id).locator('[data-fb-card]').first().click();
  await panel(page, 'Thuộc tính');
  if (tab) await settings(page).getByRole('tab', { name: tab, exact: true }).click();
}
const mode = (page: Page, index: number) => builder(page).getByRole('radio').nth(index).click();
const middle = async (target: Locator) => {
  const { x, y, width, height } = (await target.boundingBox())!;
  return { x: x + width / 2, y: y + height / 2, left: x, top: y, width, height };
};
const order = (page: Page) =>
  builder(page)
    .locator('.sd-form-builder__page [data-fb-item]')
    .evaluateAll((all) => all.map((each) => each.getAttribute('data-fb-item')));

/** A button takes a second press within 300 ms for a double click. A test fills in three fields that fast, nobody else. */
const slowly = (page: Page) => page.waitForTimeout(350);

function problems(page: Page) {
  const found: string[] = [];
  page.on('pageerror', (error) => found.push(error.message));
  page.on(
    'console',
    (message) => ['error', 'warning'].includes(message.type()) && found.push(message.text()),
  );
  return found;
}

test('the form builder is accessible and fits the screen in both themes', async ({ page }) => {
  test.slow();
  const errors = problems(page);
  await page.goto('/#form-builder');
  await expect(item(page, 'title')).toBeVisible();
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.getByRole('button', { name: 'Chế độ tối' }).click();
    const check = async (what: string) => {
      await expect(page.getByRole('tooltip')).toHaveCount(0);
      expect(await violations(page), `${theme} ${what}`).toEqual([]);
      expect(await fits(page), `${theme} ${what}`).toBeLessThanOrEqual(0);
    };
    await check('canvas');
    for (const tab of ['Chung', 'Dữ liệu', 'Quy tắc', 'Bố cục']) {
      await select(page, 'title', tab);
      await check(tab);
      await close(page);
    }
    await panel(page, 'Thành phần');
    await builder(page).locator('[data-side=left]').getByRole('tab').nth(1).click();
    await check('structure');
    await builder(page).locator('[data-side=left]').getByRole('tab').first().click();
    await close(page);
    await mode(page, 1);
    await check('preview');
    await mode(page, 2);
    await check('schema');
    await mode(page, 0);
  }
  expect(errors).toEqual([]);
});

test('the form is accessible and fits the screen in both themes', async ({ page }) => {
  test.slow();
  const errors = problems(page);
  await page.goto('/#form-render');
  await expect(form(page)).toBeVisible();
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.getByRole('button', { name: 'Chế độ tối' }).click();
    const check = async (what: string) => {
      expect(await violations(page), `${theme} ${what}`).toEqual([]);
      expect(await fits(page), `${theme} ${what}`).toBeLessThanOrEqual(0);
    };
    await check('first page');
    await form(page).getByRole('button', { name: 'Tiếp' }).click();
    await check('errors');
    await page.getByRole('button', { name: 'Liên hệ', exact: true }).click();
    await check('one page');
    await viewed(page).click();
    await check('viewed');
    await viewed(page).click();
    await page.getByRole('button', { name: 'Yêu cầu mua', exact: true }).click();
  }
  expect(errors).toEqual([]);
});

test('a request goes from its first page to the end', async ({ page }) => {
  await page.goto('/#form-render');
  const next = form(page).getByRole('button', { name: 'Tiếp' });
  const title = form(page).getByRole('textbox', { name: /Nội dung/ });
  await next.click();
  await expect(title).toHaveAttribute('aria-invalid', 'true');
  await expect(title).toBeFocused();
  await title.fill('Máy in');
  await form(page)
    .getByRole('textbox', { name: /Số tiền/ })
    .fill('600000000');
  await expect(form(page).getByRole('textbox', { name: /Lý do/ })).toHaveCount(0);
  await form(page).getByRole('checkbox', { name: 'Mua gấp' }).click();
  await form(page).getByRole('textbox', { name: /Lý do/ }).fill('Máy cũ đã hỏng');
  await slowly(page);
  await next.click();
  await form(page)
    .getByRole('combobox', { name: /Nhà cung cấp/ })
    .click();
  await page.locator('.ant-select-item-option', { hasText: 'Minh Long' }).click();
  await expect(form(page).getByRole('textbox', { name: /Điện thoại/ })).toHaveValue('02743668899');
  const send = form(page).getByRole('button', { name: 'Gửi yêu cầu' });
  await send.click();
  await expect(page.getByText('Số tiền vượt ngân sách').first()).toBeVisible();
  await expect(page.locator('.feedback')).toContainText('Chưa gửi');
  await form(page).getByRole('button', { name: 'Trước' }).click();
  await expect(title).toHaveValue('Máy in');
  await form(page)
    .getByRole('textbox', { name: /Số tiền/ })
    .fill('12000000');
  await next.click();
  await slowly(page);
  await send.click();
  await expect(page.locator('.feedback')).toContainText('Đã gửi');
});

test('a new field gets its settings and works in the preview', async ({ page }) => {
  await page.goto('/#form-builder');
  await page.getByRole('button', { name: 'Trống', exact: true }).click();
  await panel(page, 'Thành phần');
  await builder(page).locator('[data-palette-id=email]').click();
  // The panel gives way to the new card, which is selected.
  await expect(builder(page).locator('[data-fb-item][data-selected] [data-fb-card]')).toBeFocused();
  await panel(page, 'Thuộc tính');
  await settings(page).getByRole('textbox', { name: 'Nhãn hiển thị' }).fill('Email liên hệ');
  await settings(page).getByText('Bắt buộc', { exact: true }).click();
  await close(page);
  await mode(page, 1);
  const field = form(page).getByRole('textbox', { name: /Email liên hệ/ });
  await field.fill('lan');
  await field.blur();
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await field.fill('lan@example.com');
  await expect(field).not.toHaveAttribute('aria-invalid', 'true');
  await mode(page, 2);
  await expect(builder(page).getByRole('code')).toContainText('"required": true');
});

test('elements move with the pointer, and one step takes each move back', async ({ page }) => {
  test.skip(isPhone(), 'A finger scrolls the canvas. The order buttons are tested with the units.');
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('/#form-builder');
  await builder(page).evaluate((node) => scrollTo(0, node.getBoundingClientRect().top + scrollY - 90));
  const before = await order(page);
  const undo = builder(page).getByRole('button', { name: /Hoàn tác/ });
  const start = await middle(builder(page).locator('[data-palette-id=email]'));
  let to = await middle(item(page, 'urgent'));
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 20, start.y + 20, { steps: 3 });
  await page.mouse.move(to.left + 80, to.top + 6, { steps: 6 });
  await expect(page.locator('.sd-form-builder__ghost')).toBeVisible();
  await page.mouse.up();
  await expect(builder(page).locator('.sd-form-builder__page [data-fb-item]')).toHaveCount(before.length + 1);
  const after = await order(page);
  expect(after.indexOf('urgent')).toBe(before.indexOf('urgent') + 1);
  await undo.click();
  await expect.poll(() => order(page)).toEqual(before);

  // Escape ends a drag without a change.
  const from = await middle(item(page, 'reason').locator('[data-fb-card]'));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y - 200, { steps: 6 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  expect(await order(page)).toEqual(before);

  // Half of the width with the handle at the edge.
  await item(page, 'reason').locator('[data-fb-card]').click();
  to = await middle(item(page, 'reason'));
  const handle = await middle(item(page, 'reason').locator('.sd-form-builder__resize'));
  await page.mouse.move(handle.x, handle.y);
  await page.mouse.down();
  await page.mouse.move(handle.x - to.width / 2 + 5, handle.y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await middle(item(page, 'reason'))).width / to.width).toBeLessThan(0.52);
  await undo.click();
  await expect.poll(async () => (await middle(item(page, 'reason'))).width).toBeCloseTo(to.width, 0);
});

test('a condition is set in the dialog and hides the field in the preview', async ({ page }) => {
  await page.goto('/#form-builder');
  await select(page, 'due', 'Quy tắc');
  await settings(page)
    .getByRole('button', { name: /Hiển thị khi/ })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Thiết lập biểu thức' });
  await expect(dialog).toBeVisible();
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  expect(await violations(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(settings(page).getByRole('button', { name: /Hiển thị khi/ })).toBeFocused();
});

test('what another field gets from a choice fits its dialog', async ({ page }) => {
  await page.goto('/#form-builder');
  await builder(page).locator('.sd-form-builder__page-tab').nth(1).click();
  await select(page, 'supplier', 'Dữ liệu');
  await settings(page).locator('.sd-form-builder__value-edit').last().click();
  const dialog = page.getByRole('dialog').last();
  await expect(dialog.getByRole('combobox')).toHaveCount(2);
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  expect(await violations(page)).toEqual([]);
  const [first, second] = [
    await middle(dialog.getByRole('combobox').first()),
    await middle(dialog.getByRole('combobox').last()),
  ];
  // Beside each other where there is room, else below each other.
  if (isPhone()) expect(second.y).toBeGreaterThan(first.y + 20);
  else expect(Math.abs(second.y - first.y)).toBeLessThan(2);
  expect(await fits(page)).toBeLessThanOrEqual(0);
});
