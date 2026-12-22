import { test, expect, type Locator, type Page } from '@playwright/test';
import { rest, violations } from './accessibility';

async function inspect(page: Page) {
  await rest(page);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect((await violations(page)).map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
}
async function open(page: Page, address = '/#table') {
  await page.goto(address);
  const table = page.locator('[data-autoid="components-table-orders"]');
  await expect(table.getByRole('button', { name: 'Thiết lập' })).toBeVisible();
  return table;
}
const headers = (table: Locator) =>
  table
    .locator('th')
    .filter({ hasText: /\p{L}/u })
    .evaluateAll((all) => all.map((cell) => cell.textContent!.trim()));

test('users set up the columns of a table, and the choices stay', async ({ page }) => {
  const table = await open(page);
  const settings = table.getByRole('button', { name: 'Thiết lập' });
  await expect(table.getByRole('columnheader', { name: 'Thành phố' })).toHaveCount(0);

  await settings.click();
  const dialog = page.getByRole('dialog', { name: 'Thiết lập' });
  await expect(dialog).toBeVisible();
  await inspect(page);
  await dialog.getByRole('checkbox', { name: /Thành phố/ }).check();
  await dialog.getByRole('checkbox', { name: /Trạng thái/ }).uncheck();
  // Move a column with the keyboard. Escape puts it back and keeps the window open.
  const handle = dialog.getByRole('button', { name: 'Kéo để đổi thứ tự cột: Mã đơn' });
  await handle.focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  await expect(handle).toBeFocused();
  // Nothing changes on the table before Apply.
  await expect(table.getByRole('columnheader', { name: 'Trạng thái', includeHidden: true })).toHaveCount(1);
  await dialog.getByRole('button', { name: 'Áp dụng' }).click();
  await expect(dialog).toBeHidden();
  await expect(settings).toBeFocused();

  const chosen = await headers(table);
  expect(chosen.indexOf('Khách hàng')).toBeLessThan(chosen.indexOf('Mã đơn'));
  expect(chosen).toContain('Thành phố');
  expect(chosen).not.toContain('Trạng thái');
  await page.reload();
  await expect(table.getByText('DH-1001')).toBeVisible();
  expect(await headers(table)).toEqual(chosen);
  await inspect(page);

  await settings.click();
  await dialog.getByRole('button', { name: 'Khôi phục mặc định' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(2);
  await page.getByRole('button', { name: 'Đồng ý' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(() => headers(table)).not.toContain('Thành phố');
});

test('details, a command menu and a link of a table', async ({ page }) => {
  const table = await open(page);
  await table.locator('[data-autoid*="-expand-"]').first().click();
  await expect(table.getByText('Địa chỉ giao')).toBeVisible();
  await inspect(page);

  await table.getByRole('button', { name: 'Thao tác khác' }).nth(2).click();
  const menu = page.getByRole('menu');
  await expect(menu.getByRole('menuitem', { name: 'In phiếu' })).toBeEnabled();
  await expect(menu.getByRole('menuitem', { name: 'Huỷ đơn' })).toBeDisabled();
  await inspect(page);
  await menu.getByRole('menuitem', { name: 'In phiếu' }).click();
  await expect(page.getByText('In DH-1003', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'mở bảng xếp theo thành tiền' }).click();
  const rows = table.locator('tbody tr[data-row-key]');
  await expect(rows).toHaveCount(10);
  await table.getByRole('button', { name: 'Trang sau' }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get('table-orders')).toContain('"p":2');
  const first = await rows.first().textContent();
  await page.reload();
  await expect(rows.first()).toHaveText(first!);
});

test('columns that stay in place leave room for the data', async ({ page }) => {
  const table = await open(page);
  await rest(page);
  // Room between the columns fixed at the start and at the end.
  const room = await table.locator('.ant-table-container').evaluate((frame) => {
    const { left, right } = frame.getBoundingClientRect();
    const cells = [...frame.querySelector('tbody tr[data-row-key]')!.children].map((cell) => ({
      box: cell.getBoundingClientRect(),
      start: getComputedStyle(cell).insetInlineStart !== 'auto',
      sticky: getComputedStyle(cell).position === 'sticky',
    }));
    const from = Math.max(left, ...cells.filter((c) => c.sticky && c.start).map((c) => c.box.right));
    const to = Math.min(right, ...cells.filter((c) => c.sticky && !c.start).map((c) => c.box.left));
    return to - from;
  });
  expect(room).toBeGreaterThan(120);
});

test('a dragged column keeps its width and leaves the others alone', async ({ page, isMobile }) => {
  test.skip(!!isMobile, 'Dragging needs a mouse.');
  const table = await open(page);
  const cell = (name: string) => table.locator('th').filter({ hasText: name }).first();
  const width = async (name: string) => Math.round((await cell(name).boundingBox())!.width);
  await cell('Khách hàng').scrollIntoViewIfNeeded();
  const before = await width('Trạng thái');
  const box = (await cell('Khách hàng').boundingBox())!;
  await page.mouse.move(box.x + box.width - 3, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width + 37, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => width('Khách hàng')).toBe(Math.round(box.width) + 40);
  expect(await width('Trạng thái')).toBe(before);
  await page.reload();
  await expect.poll(() => width('Khách hàng')).toBe(Math.round(box.width) + 40);
});
