import ExcelJS from 'exceljs';
import { expect, test, type Page } from '@playwright/test';
import { violations } from './accessibility.js';

const LIST = '/generic/shop/order';
const address = (page: Page) =>
  page.evaluate(() => location.hash.replace(/^#workshop\/(page|side-drawer)/, ''));
/** The sample in the whole window. */
const open = async (page: Page, path = LIST, { drawer = false, query = '' } = {}) => {
  await page.goto(`/${query}#workshop/${drawer ? 'side-drawer' : 'page'}${path}`);
};
const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
/** A button ignores a second click within 300 ms. */
const slowly = (page: Page) => page.waitForTimeout(350);
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const quiet = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on(
    'console',
    (message) => ['error', 'warning'].includes(message.type()) && errors.push(message.text()),
  );
  return errors;
};

test('every generic screen is accessible and fits the window in both themes', async ({ page }) => {
  test.slow();
  const errors = quiet(page);
  for (const theme of ['light', 'dark']) {
    const query = `?theme=${theme}`;
    const check = async (name: string) => {
      await expect(page.getByRole('tooltip')).toHaveCount(0);
      expect(await violations(page), `${theme} ${name}`).toEqual([]);
      expect(await fits(page), `${theme} ${name}`).toBeLessThanOrEqual(0);
    };
    await open(page, LIST, { query });
    await expect(page.getByText('DH-1062').first()).toBeVisible();
    await check('list');
    await open(page, LIST + '/22/detail', { query });
    await expect(heading(page, 'Đơn DH-1061')).toBeVisible();
    await check('detail');
    await open(page, LIST + '/22/update', { query });
    await expect(heading(page, 'Sửa đơn DH-1061')).toBeVisible();
    await check('update');
    await open(page, LIST + '/create', { query, drawer: true });
    await expect(page.getByRole('dialog').getByRole('textbox', { name: /Số đơn/ })).toBeVisible();
    await check('drawer');
    await open(page, LIST + '/configuration', { query });
    for (const tab of ['Thông tin chung', 'Danh sách', 'Form', 'Nhập Excel']) {
      await page.getByRole('tab', { name: tab }).click();
      await expect(page.getByRole('tabpanel', { name: tab })).toBeVisible();
      await check('configuration ' + tab);
    }
  }
  expect(errors).toEqual([]);
});

test('a record is changed on its page, and the list keeps its place', async ({ page }, { project }) => {
  await open(page);
  await button(page, 'DH-1062').click();
  await expect(heading(page, 'Đơn DH-1062')).toBeFocused();
  expect(await address(page)).toBe(LIST + '/23/detail');
  await expect(page.locator('.sd-generic-form')).toContainText('Quán cà phê Hiên Nhà');
  await button(page, 'Sửa').click();
  await expect(heading(page, 'Sửa đơn DH-1062')).toBeFocused();
  const total = page.getByRole('textbox', { name: /Tổng tiền/ });
  await total.fill('9900000');
  await page.getByRole('combobox', { name: /Khách hàng/ }).click();
  await page.getByRole('option', { name: 'Trần Thu Hà' }).click();
  await button(page, 'Lưu').click();
  await expect(heading(page, 'Đơn hàng')).toBeFocused();
  expect(await address(page)).toBe(LIST);
  const row = page.locator('tr, .sd-table-card', { hasText: 'DH-1062' }).first();
  await expect(row).toContainText('Trần Thu Hà');
  await expect(row).toContainText('9.900.000');
  if (project.name === 'mobile') return;
  // The second page of the table is still there after a record was opened.
  await button(page, 'Trang sau').click();
  await button(page, 'DH-1052').click();
  await expect(heading(page, 'Đơn DH-1052')).toBeVisible();
  await page.goBack();
  await expect(button(page, 'DH-1052')).toBeVisible();
  await expect(heading(page, 'Đơn hàng')).toBeFocused();
});

test('a drawer lies over the list and gives the focus back', async ({ page }) => {
  await open(page, LIST, { drawer: true });
  const link = button(page, 'DH-1062');
  await link.click();
  const drawer = page.getByRole('dialog', { name: 'Đơn DH-1062' });
  await expect(drawer).toContainText('Quán cà phê Hiên Nhà');
  await expect(heading(page, 'Đơn hàng')).toBeAttached();
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await expect.poll(() => address(page)).toBe(LIST);
  await expect(link).toBeFocused();
  await slowly(page);
  await link.click();
  await expect(drawer).toBeVisible();
  await page.goBack();
  await expect(drawer).toHaveCount(0);
  await expect(link).toBeVisible();
});

test('a new record needs its fields, and the backend can refuse it', async ({ page }) => {
  await open(page, LIST + '/create');
  const code = page.getByRole('textbox', { name: /Số đơn/ });
  await expect(page.getByRole('textbox', { name: /Mã số/ })).toHaveCount(0);
  await button(page, 'Lưu').click();
  await expect(code).toHaveAttribute('aria-invalid', 'true');
  await code.fill('DH-1050');
  await page.getByRole('combobox', { name: /Khách hàng/ }).click();
  await page.keyboard.type('xuan');
  await page.getByRole('option', { name: 'Khách sạn Bến Xuân' }).click();
  await slowly(page);
  await button(page, 'Lưu').click();
  await expect(page.getByText('Số đơn DH-1050 đã có.', { exact: true })).toBeVisible();
  await expect(code).toHaveValue('DH-1050');
  // On a phone the message lies over the button, and it stays as long as the mouse rests there.
  await button(page, 'Đóng thông báo').click();
  await code.fill('DH-2000');
  await slowly(page);
  await button(page, 'Lưu').click();
  await expect(button(page, 'DH-2000')).toBeVisible();
});

test('a row is deleted after a question', async ({ page }, { project }) => {
  test.skip(project.name === 'mobile', 'cards are selected in another way, which the table tests cover');
  await open(page);
  await page.locator('tr', { hasText: 'DH-1062' }).getByRole('checkbox').click();
  await button(page, 'Xóa').click();
  const question = page.getByRole('dialog');
  await expect(question).toContainText('Xóa bản ghi');
  await question.getByRole('button').last().click();
  await expect(button(page, 'DH-1062')).toHaveCount(0);
  await expect(button(page, 'DH-1061')).toBeVisible();
});

test('an administrator changes the list and its order', async ({ page }, { project }) => {
  test.slow();
  await open(page);
  await button(page, 'Cấu hình').click();
  await expect(heading(page, 'Cấu hình Đơn hàng')).toBeFocused();
  await page.getByRole('tab', { name: 'Danh sách' }).click();
  const area = page.getByRole('tabpanel', { name: 'Danh sách' });
  const order = () =>
    area.locator('[data-reorder]').evaluateAll((rows) => rows.map((row) => row.getAttribute('data-reorder')));
  await expect.poll(order).toEqual(['code', 'customer', 'status', 'total', 'due', 'paid', 'createdAt']);
  const grip = (name: string) =>
    area.getByRole('group', { name, exact: true }).locator('.sd-generic-config__grip');
  // All three rows away from the edges, where a drag scrolls the page.
  await grip('Trạng thái').evaluate((element) => element.scrollIntoView({ block: 'center' }));
  const from = (await grip('Tổng tiền').boundingBox())!;
  const to = (await grip('Khách hàng').boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, to.y + 60, { steps: 6 });
  await page.mouse.move(from.x + from.width / 2, to.y + 4, { steps: 6 });
  await page.mouse.up();
  await expect.poll(order).toEqual(['code', 'total', 'customer', 'status', 'due', 'paid', 'createdAt']);
  await grip('Số đơn').focus();
  for (const key of ['Space', 'ArrowDown', 'ArrowDown', 'Space']) await page.keyboard.press(key);
  await expect.poll(order).toEqual(['total', 'customer', 'code', 'status', 'due', 'paid', 'createdAt']);
  await expect(grip('Số đơn')).toBeFocused();
  await area.getByRole('textbox', { name: 'Tiêu đề' }).fill('Đơn của xưởng');
  await button(page, 'Lưu').click();
  await expect(heading(page, 'Đơn của xưởng')).toBeVisible();
  expect(await address(page)).toBe(LIST);
  if (project.name === 'desktop') {
    const titles = await page
      .locator('.sd-generic-list thead th')
      .evaluateAll((cells) => cells.map((cell) => cell.textContent?.trim()).filter(Boolean));
    expect(titles.slice(0, 3)).toEqual(['Tổng tiền', 'Khách hàng', 'Số đơn']);
  }
});

test('a user who may only look gets no buttons and no forms', async ({ page }) => {
  await open(page, LIST, { query: '?role=view' });
  await expect(button(page, 'DH-1062')).toBeVisible();
  for (const name of ['Tạo mới', 'Nhập Excel', 'Cấu hình']) await expect(button(page, name)).toHaveCount(0);
  await open(page, LIST + '/create', { query: '?role=view' });
  await expect(page.getByRole('textbox', { name: /Số đơn/ })).toHaveCount(0);
  await expect(page.locator('.sd-data-state')).toBeVisible();
});

test('an Excel file changes known orders, creates new ones and says what is wrong', async ({ page }) => {
  await open(page);
  await expect(button(page, 'DH-1062')).toBeVisible();
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Data');
  for (const row of [
    ['code', 'customer', 'status', 'total'],
    ['Số đơn', 'Khách hàng', 'Trạng thái', 'Tổng tiền'],
    ['', '', 'Mới nhận, Đang đóng', ''],
    ['DH-1062', 'Trần Thu Hà', 'Đã giao', 5000000],
    ['DH-3000', 'Lê Minh Quân', 'new', 7000000],
    ['DH-3001', 'Người lạ <b>', 'Mới nhận', 1000000],
  ])
    sheet.addRow(row);
  const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
  await button(page, 'Nhập Excel').click();
  const dialog = page.getByRole('dialog', { name: 'Nhập Excel Đơn hàng' });
  const chooser = page.waitForEvent('filechooser');
  await dialog.getByRole('button', { name: 'Chọn tệp Excel' }).click();
  await (await chooser).setFiles({ name: 'don.xlsx', mimeType: 'application/octet-stream', buffer });
  await dialog.getByRole('button', { name: 'Xác nhận & Lưu' }).click();
  await expect(dialog.getByText(/Người lạ <b>/).first()).toBeVisible();
  await expect(page.getByText('Đã tạo: 1 · Đã cập nhật: 1', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(button(page, 'DH-3000')).toBeVisible();
  await expect(button(page, 'DH-3001')).toHaveCount(0);
  await expect(page.locator('tr, .sd-table-card', { hasText: 'DH-1062' }).first()).toContainText(
    'Trần Thu Hà',
  );
});
