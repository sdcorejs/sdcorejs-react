import { test, expect, type Page } from '@playwright/test';
import { rest, violations } from './accessibility';

async function inspect(page: Page) {
  await rest(page);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect((await violations(page)).map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
}
async function open(page: Page) {
  await page.goto('/#table');
  const table = page.locator('[data-autoid="components-table-deliveries"]');
  await expect(table.getByText('GH-2401').first()).toBeVisible();
  await table.evaluate((node) => window.scrollTo(0, node.getBoundingClientRect().top + scrollY - 90));
  const toggle = (name: string) => page.getByText(name, { exact: true }).last().click();
  return { table, toggle };
}

test('a table saves its rows, reads again and keeps its header while it scrolls', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Phones show cards.');
  const { table, toggle } = await open(page);
  await inspect(page);
  const download = page.waitForEvent('download');
  await table.getByRole('button', { name: 'Xuất dữ liệu' }).click();
  await page.getByRole('menuitem', { name: 'Xuất CSV' }).click();
  expect((await download).suggestedFilename()).toMatch(/^Phiếu giao hàng.*\.csv$/);

  await toggle('Chiều cao cố định');
  await expect(table.getByText('GH-2401')).toBeVisible();
  const scroller = table.locator('.ant-table-content');
  const header = table.getByRole('columnheader', { name: /Mã phiếu/ });
  const top = (await header.boundingBox())!.y;
  await scroller.evaluate((node) => node.scrollTo(300, 120));
  expect(Math.abs((await header.boundingBox())!.y - top)).toBeLessThan(1);
  // The header is above the pinned cells, not below them.
  const box = (await header.boundingBox())!;
  expect(
    await header.evaluate(
      (node, [x, y]) => node.contains(document.elementFromPoint(x!, y!)),
      [box.x + 20, box.y + 12],
    ),
  ).toBe(true);
  await expect(table.getByText(/^Trang này:/)).toBeVisible();

  await toggle('Máy chủ chậm');
  await expect(table.locator('.sd-table__bone').first()).toBeVisible();
  await expect(table.getByText('GH-2401')).toBeVisible();
  await table.getByRole('button', { name: 'Trang sau' }).click();
  await expect(table).toHaveAttribute('data-refreshing', 'true');
  await expect(table.getByText('GH-2401')).toBeVisible();
  await inspect(page);
  await expect(table.getByText('GH-2411')).toBeVisible();
  await expect(table).not.toHaveAttribute('data-refreshing');
  await table.getByRole('button', { name: 'Tải lại' }).click();
  await expect(table).toHaveAttribute('aria-busy', 'true');
  await expect(table.getByText('GH-2411')).toBeVisible();
});

test('a phone filters, sorts and runs commands in sheets that Back closes', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Wide screens show a table.');
  const { table } = await open(page);
  await inspect(page);
  const sheet = page.getByRole('dialog');
  const cards = table.locator('.sd-table__card');
  await table.getByRole('button', { name: /^Bộ lọc/ }).click();
  await expect(sheet).toBeVisible();
  await inspect(page);
  await sheet.getByRole('button', { name: /Trạng thái/ }).click();
  await sheet.getByRole('checkbox', { name: 'Trễ hẹn' }).check();
  await inspect(page);
  await page.goBack();
  await expect(sheet.getByRole('heading', { name: 'Bộ lọc' })).toBeVisible();
  await sheet.getByRole('button', { name: 'Áp dụng' }).click();
  await expect(sheet).toBeHidden();
  await expect(cards.filter({ hasText: 'Chờ lấy' })).toHaveCount(0);
  await expect(table.getByRole('button', { name: 'Trạng thái: Trễ hẹn' })).toBeVisible();

  await table.getByRole('button', { name: 'Sắp xếp' }).click();
  await inspect(page);
  await sheet.getByRole('radio', { name: 'Phí giao' }).check();
  await expect(sheet).toBeHidden();
  await expect(cards.first()).toContainText('GH-2462');

  await cards.first().getByText('Phí giao').click();
  await expect(sheet.getByRole('heading', { name: 'Thao tác dòng: GH-2462' })).toBeVisible();
  await inspect(page);
  const address = page.url();
  await page.goBack();
  await expect(sheet).toBeHidden();
  expect(page.url()).toBe(address);
  await cards.first().getByText('Phí giao').click();
  await sheet.getByRole('button', { name: 'Gọi tài xế' }).click();
  await expect(page.getByText('Gọi Trần Sơn', { exact: true })).toBeVisible();
  await expect(sheet).toBeHidden();
});

test('a phone clears or picks an operator in a filter, and the title takes the focus', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Wide screens show a table.');
  const { table } = await open(page);
  const sheet = page.getByRole('dialog');
  const height = page.viewportSize()!.height;
  await table.getByRole('button', { name: /^Bộ lọc/ }).click();
  await sheet.getByRole('button', { name: /Trạng thái/ }).click();
  await expect(sheet.getByRole('heading', { name: 'Trạng thái' })).toBeFocused();
  // Nothing to clear yet. Back and Apply stand together at the thumb.
  await expect(sheet.getByRole('button', { name: 'Xóa', exact: true })).toHaveCount(0);
  const back = sheet.getByRole('button', { name: 'Quay lại' });
  const apply = sheet.getByRole('button', { name: 'Áp dụng' });
  const [left, right] = [(await back.boundingBox())!, (await apply.boundingBox())!];
  expect(Math.abs(left.y - right.y)).toBeLessThan(1);
  expect(left.x).toBeLessThan(right.x);
  expect(height - left.y - left.height).toBeLessThan(40);
  await sheet.getByRole('checkbox', { name: 'Trễ hẹn' }).check();
  await sheet.getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(sheet.getByRole('checkbox', { name: 'Trễ hẹn' })).not.toBeChecked();
  await expect(sheet.getByRole('heading', { name: 'Trạng thái' })).toBeFocused();
  await inspect(page);
  await sheet.getByRole('checkbox', { name: 'Trễ hẹn' }).check();
  // Apply takes the edits from this step too.
  await apply.click();
  await expect(sheet).toBeHidden();
  await expect(table.getByRole('button', { name: 'Trạng thái: Trễ hẹn' })).toBeVisible();
});

test('another page of cards starts at the top of the table', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A table of a wide screen keeps its place.');
  const { table } = await open(page);
  const top = () => table.evaluate((node) => node.getBoundingClientRect().top);
  const next = table.getByRole('button', { name: 'Trang sau' });
  await next.scrollIntoViewIfNeeded();
  expect(await top()).toBeLessThan(-200);
  await next.click();
  await expect(table.getByText('GH-2411')).toBeInViewport();
  const place = await top();
  const covered = await page.evaluate(
    () => parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0,
  );
  expect(Math.abs(place - covered)).toBeLessThan(2);
});

test('a phone keeps the selection in reach and has the tools of the table', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Wide screens show a table.');
  const { table, toggle } = await open(page);
  await table.getByRole('checkbox', { name: 'Chọn GH-2401' }).check();
  await table.locator('.sd-table__card').nth(1).getByText('Phí giao').click();
  const bar = table.getByRole('group', { name: 'Đã chọn 2' });
  await expect(bar).toBeInViewport({ ratio: 1 });
  await inspect(page);
  await bar.getByRole('button', { name: 'Xóa lựa chọn' }).click();
  await expect(bar).toHaveCount(0);

  await table.getByRole('button', { name: 'Công cụ' }).click();
  await inspect(page);
  const download = page.waitForEvent('download');
  await page.getByRole('dialog').getByRole('button', { name: /Excel/ }).click();
  expect((await download).suggestedFilename()).toMatch(/^Phiếu giao hàng.*\.xlsx$/);
  await expect(page.getByRole('dialog')).toBeHidden();
  await table.getByRole('button', { name: 'Công cụ' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Thiết lập bảng/ })
    .click();
  const setup = page.getByRole('dialog', { name: 'Thiết lập bảng' });
  await expect(setup).toBeVisible();
  await expect.poll(() => setup.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  await inspect(page);
  await page.keyboard.press('Escape');
  await expect(setup).toBeHidden();

  await toggle('Thẻ dựng từ cột');
  const card = table.locator('.sd-table__card').first();
  await expect(card.getByText('GH-2401')).toBeVisible();
  await card.getByRole('button', { name: /Thêm 1 trường/ }).click();
  await expect(card.getByText('Phí giao')).toBeVisible();
  await inspect(page);
});
