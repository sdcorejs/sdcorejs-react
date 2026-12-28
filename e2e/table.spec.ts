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
  // The window grows while it opens, so an early click can miss the button.
  await expect(dialog).toBeVisible();
  await rest(page);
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
  await expect(menu.getByRole('menuitem', { name: 'Hủy đơn' })).toBeDisabled();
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

async function budget(page: Page, mode: string) {
  await page.goto('/#table');
  const table = page.locator('[data-autoid="components-table-budget"]');
  await page.getByRole('radio', { name: mode }).click();
  await expect(table.getByText('Tiệc trà').first()).toBeVisible();
  await table.scrollIntoViewIfNeeded();
  return table;
}

test('tree rows open, keep their totals and select on their own', async ({ page, isMobile }) => {
  const table = await budget(page, 'Dòng cây');
  await page.getByRole('switch', { name: 'Chọn dòng' }).click();
  await expect(table.getByText('Loa và bàn trộn')).toHaveCount(0);
  await table
    .getByRole('button', { name: /Mở rộng|Xem dòng con|Mở/ })
    .first()
    .click();
  await inspect(page);
  // The total counts the leaves, so opening a row does not change it.
  await expect(table.getByText(/134[.]300[.]000/).first()).toBeVisible();
  await table.getByRole('checkbox', { name: /Ấn phẩm in/ }).check();
  await expect(table.getByRole('checkbox', { name: /Truyền thông/ })).not.toBeChecked();
  if (!isMobile) await expect(table.getByRole('table')).toBeVisible();
});

test('a group selects its rows, closes and keeps its subtotal out of the way', async ({ page }) => {
  const table = await budget(page, 'Gom nhóm');
  await page.getByRole('switch', { name: 'Chọn dòng' }).click();
  await table
    .getByRole('checkbox', { name: /Nội dung/ })
    .first()
    .check();
  await expect(table.getByRole('checkbox', { name: /Quay phim/ })).toBeChecked();
  await expect(table.getByRole('checkbox', { name: /Tiệc trà/ })).not.toBeChecked();
  await inspect(page);
  await table
    .getByRole('button', { name: /Nội dung/ })
    .first()
    .click();
  await expect(table.getByText('Quay phim')).toHaveCount(0);
  await expect(table.getByText('Tiệc trà').first()).toBeVisible();
});

test('rows move with the pointer and with the keyboard', async ({ page }) => {
  const table = await budget(page, 'Đổi thứ tự');
  const handle = (name: string) => table.getByRole('button', { name: new RegExp('^Kéo.*: ' + name) });
  const keys = () =>
    table
      .locator('[data-reorder]')
      .evaluateAll((all) => all.map((row) => row.getAttribute('data-reorder')!.slice(4)));
  await expect.poll(keys).toEqual(['A1', 'A2.1', 'A2.2', 'B1', 'B2', 'C', 'D']);
  await handle('Khung và sàn').focus();
  for (const key of ['Space', 'ArrowDown', 'ArrowDown', 'Escape']) await page.keyboard.press(key);
  await expect.poll(keys).toEqual(['A1', 'A2.1', 'A2.2', 'B1', 'B2', 'C', 'D']);
  for (const key of ['Space', 'ArrowDown', 'Space']) await page.keyboard.press(key);
  await expect.poll(keys).toEqual(['A2.1', 'A1', 'A2.2', 'B1', 'B2', 'C', 'D']);
  await expect(handle('Khung và sàn')).toBeFocused();
  await expect(page.getByText('Khung và sàn: vị trí 1 → 2')).toBeVisible();

  const grip = handle('Đèn');
  await grip.scrollIntoViewIfNeeded();
  const from = (await grip.boundingBox())!;
  const to = (await handle('Khung và sàn').boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, to.y - 4, { steps: 8 });
  await expect(table.locator('[data-held]')).toHaveCount(1);
  await page.mouse.up();
  expect((await keys()).indexOf('A2.2')).toBeLessThan((await keys()).indexOf('A1'));
  await inspect(page);
});
