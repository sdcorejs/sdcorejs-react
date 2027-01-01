// The pattern screens in the whole window, on their mock API.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { violations } from './accessibility.js';

interface State {
  role?: 'admin' | 'staff' | 'viewer';
  latencyMs?: number;
  failure?: 'none' | '500' | 'timeout' | '404' | '403';
  /** Reads of the mock API that answer in another way, by resource path. */
  reads?: Record<string, { mode: string }>;
  theme?: 'light' | 'dark';
}
/** The state of the sample bar before the first load. What a test changes later stays, as in a real tab. */
async function open(page: Page, path: string, { role, latencyMs, failure, reads, theme }: State = {}) {
  await page.addInitScript(
    (state) => {
      if (sessionStorage.getItem('sd-pattern.e2e')) return;
      sessionStorage.setItem('sd-pattern.e2e', '1');
      sessionStorage.setItem('sd-pattern.role', JSON.stringify(state.role));
      sessionStorage.setItem('sd-pattern.mock-api', JSON.stringify(state.mock));
    },
    { role: role ?? 'admin', mock: { latencyMs: latencyMs ?? 0, failure: failure ?? 'none', reads } },
  );
  await page.goto(`/?theme=${theme ?? 'light'}#samples/pattern/${path}`);
  // The code of the screen loads on its own, which takes a while on a busy machine.
  const body = page.locator('.sd-pattern__body');
  await expect(seen(body.locator('> :not([data-state=loading])')).first()).toBeVisible({ timeout: 20_000 });
}
/** Types another address in the address bar. */
const goTo = (page: Page, path: string) =>
  page.evaluate((next) => {
    location.hash = '#samples/pattern/' + next;
  }, path);
const address = (page: Page) =>
  expect.poll(() => page.evaluate(() => decodeURIComponent(location.hash.replace('#samples/pattern', ''))));
const cfg = (value: Record<string, unknown>) => `cfg=${encodeURIComponent(JSON.stringify(value))}`;

const heading = (page: Page) => page.getByRole('heading', { level: 1 });
const button = (scope: Page | Locator, name: string) => scope.getByRole('button', { name, exact: true });
/** A command that opens another screen, which is a link that looks like a button. */
const link = (scope: Page | Locator, name: string) => scope.getByRole('link', { name, exact: true });
/** A list stays mounted, but hidden, behind the page of a record. */
const seen = (all: Locator) => all.filter({ visible: true });
const field = (scope: Page | Locator, name: string | RegExp) =>
  seen(scope.getByLabel(name).and(scope.locator('input, textarea, [role=combobox]'))).first();
const words = (scope: Page | Locator, text: string | RegExp) => seen(scope.getByText(text)).first();
const header = (page: Page) => seen(page.locator('.sd-page__header'));
const state = (page: Page) => seen(page.locator('.sd-data-state')).last();
const dialog = (page: Page) => page.getByRole('alertdialog').or(page.locator('.sd-confirm'));
const drawer = (page: Page) => page.locator('.ant-drawer-open').getByRole('dialog');
const toolbar = (page: Page) => page.locator('.sd-pattern-toolbar');
const message = (page: Page, text: string) => words(page, text);
/** A row of the table, or its card on a phone. */
const rows = (scope: Page | Locator) =>
  // The grey rows of a table that reads are hidden from screen readers.
  seen(scope.locator('.sd-table tbody tr[data-row-key]:not([aria-hidden]), .sd-table .sd-table__card'));
async function search(page: Page, term: string) {
  const field = page
    .locator('.sd-table')
    .getByPlaceholder(/Tìm theo/)
    .first();
  await field.fill(term);
  await field.press('Enter');
}
/** Picks a value in the sample bar. */
const pick = (page: Page, name: string) => toolbar(page).getByRole('radio', { name, exact: true }).click();
/** A button ignores a second click within 300 ms. */
const slowly = (page: Page) => page.waitForTimeout(350);
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const quiet = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (entry) => ['error', 'warning'].includes(entry.type()) && errors.push(entry.text()));
  return errors;
};

for (const theme of ['light', 'dark'] as const)
  test(`every pattern screen is accessible and fits the window, ${theme}`, async ({ page }) => {
    test.setTimeout(240_000);
    const errors = quiet(page);
    await open(page, 'product', { theme });
    const screens: [path: string, ready: (page: Page) => Locator][] = [
      ['product', (p) => rows(p).first()],
      ['product/create', (p) => field(p, 'Mã sản phẩm')],
      ['product/1/detail', (p) => words(p, 'Nước suối 500ml')],
      [`order?${cfg({ tabs: true, score: true, selector: true })}`, (p) => rows(p).first()],
      ['order/create', (p) => p.locator('[data-line="0"]')],
      ['order/create?lines=table', (p) => rows(p).first()],
      ['order/2400/detail', (p) => words(drawer(p), 'Phạm Dũng')],
      ['customer', (p) => rows(p).first()],
      ['customer/12/360', (p) => words(p, 'DH2408')],
      ['customer/12/360?tab=debts', (p) => rows(p).first()],
      ['customer/12/sheet', (p) => p.locator('#lien-he')],
      ['category', (p) => words(p, 'Nước giải khát')],
      ['approval', (p) => rows(p).first()],
      ['approval/1', (p) => words(p, 'ĐN-0130')],
      ['import', (p) => field(p, 'Nội dung CSV')],
      ['partner/create', (p) => field(p, 'Mã đối tác')],
      ['settings', (p) => field(p, 'Tên cửa hàng')],
    ];
    await page.goto(`/?theme=${theme}#samples/pattern`);
    await expect(heading(page)).toBeVisible();
    expect(await violations(page), 'index').toEqual([]);
    for (const [path, ready] of screens) {
      await goTo(page, path);
      await expect(ready(page), path).toBeVisible();
      await expect(page.getByRole('tooltip')).toHaveCount(0);
      expect(await violations(page), path).toEqual([]);
      expect(await fits(page), path).toBeLessThanOrEqual(0);
    }
    expect(errors).toEqual([]);
  });

test.describe('product', () => {
  test('a search and the page stay when a detail opens and closes', async ({ page }) => {
    await open(page, 'product');
    await expect(rows(page)).toHaveCount(20);
    await search(page, 'Sữa');
    await expect(rows(page).first()).toContainText('Sữa');
    const found = await rows(page).count();
    expect(found).toBeLessThan(20);
    await rows(page).first().getByRole('link').first().click();
    await address(page).toMatch(/^\/product\/\d+\/detail$/);
    await expect(heading(page)).toContainText('Chi tiết sản phẩm #SP-');
    await page.goBack();
    await address(page).toBe('/product');
    await expect(rows(page)).toHaveCount(found);
    await expect(
      page
        .locator('.sd-table')
        .getByPlaceholder(/Tìm theo/)
        .first(),
    ).toHaveValue('Sữa');
  });

  test('a role sees only what it may do, also after it changes on an open screen', async ({ page }) => {
    await open(page, 'product', { role: 'viewer' });
    await expect(rows(page).first()).toBeVisible();
    await expect(link(page, 'Tạo mới')).toHaveCount(0);
    await goTo(page, 'product/create');
    await expect(state(page)).toContainText(/quyền/);
    await pick(page, 'Quản trị');
    await expect(heading(page)).toHaveText('Tạo mới sản phẩm');
    await pick(page, 'Chỉ xem');
    await expect(state(page)).toContainText(/quyền/);
  });

  test('a record that can not open says why', async ({ page }) => {
    await open(page, 'product/999/detail');
    await expect(state(page)).toHaveAttribute('data-state', 'not-found');
    await pick(page, '403');
    await goTo(page, 'product/1/detail');
    await expect(state(page)).toHaveAttribute('data-state', 'forbidden');
    await pick(page, '500');
    await goTo(page, 'product/2/detail');
    await expect(state(page)).toHaveAttribute('data-state', 'error');
    await pick(page, 'Không');
    await page.getByRole('button', { name: /Thử lại/ }).click();
    await expect(heading(page)).toContainText('Chi tiết sản phẩm #SP-002');
  });

  test('a new product: first wrong field, an error of the API, then its detail', async ({ page }) => {
    await open(page, 'product');
    await link(page, 'Tạo mới').click();
    await expect(heading(page)).toHaveText('Tạo mới sản phẩm');
    const code = field(page, 'Mã sản phẩm');
    await button(page, 'Tạo sản phẩm').click();
    await expect(code).toBeFocused();
    await code.fill('SP-001');
    await field(page, 'Tên sản phẩm').fill('Sản phẩm thử');
    await slowly(page);
    await button(page, 'Tạo sản phẩm').click();
    await expect(words(page, /đã được dùng/)).toBeVisible();
    await expect(code).toBeFocused();
    await code.fill('SP-900');
    await slowly(page);
    await button(page, 'Tạo sản phẩm').click();
    await address(page).toBe('/product/37/detail');
    await expect(heading(page)).toContainText('#SP-900');
    // Back goes to the list, not to the empty form.
    await page.goBack();
    await address(page).toBe('/product');
    await search(page, 'SP-900');
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText('Sản phẩm thử');
  });

  test('changes count by value, and leaving asks once', async ({ page }) => {
    await open(page, 'product/1/detail');
    await link(page, 'Cập nhật sản phẩm').click();
    await expect(field(page, 'Mã sản phẩm')).toBeDisabled();
    const name = field(page, 'Tên sản phẩm');
    await expect(name).toHaveValue('Nước suối 500ml');
    // Back to what it was: no change, no question.
    await name.fill('Nước suối');
    await name.fill('Nước suối 500ml');
    await link(page, 'Hủy').click();
    await address(page).toBe('/product/1/detail');

    await slowly(page);
    await link(page, 'Cập nhật sản phẩm').click();
    await field(page, /Giá bán/).fill('9999');
    await link(page, 'Hủy').click();
    await expect(dialog(page)).toContainText('Rời trang khi chưa lưu?');
    await button(dialog(page), 'Ở lại').click();
    await expect(dialog(page)).toHaveCount(0);
    await address(page).toBe('/product/1/update');
    // Back of the browser asks the same.
    await page.goBack();
    await expect(dialog(page)).toContainText('Rời trang khi chưa lưu?');
    await button(dialog(page), 'Rời trang').click();
    await expect(heading(page)).toContainText('Chi tiết sản phẩm #SP-001');
  });

  test('a failed save keeps what was typed', async ({ page }) => {
    await open(page, 'product/2/update');
    const name = field(page, 'Tên sản phẩm');
    await name.fill('Sữa tươi không đường 1L');
    await pick(page, '500');
    await button(page, 'Lưu').click();
    await expect(message(page, 'Máy chủ gặp lỗi')).toBeVisible();
    await expect(name).toHaveValue('Sữa tươi không đường 1L');
    await pick(page, 'Không');
    await slowly(page);
    await button(page, 'Lưu').click();
    await address(page).toBe('/product/2/detail');
    await expect(words(page, 'Sữa tươi không đường 1L')).toBeVisible();
  });
});

test.describe('order', () => {
  const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp('^' + name) });
  const card = (page: Page, key: string) =>
    page.locator(`[data-autoid="components-card-order-summary-${key}"] .sd-card__body`);
  const result = (page: Page) => page.locator('[data-autoid*="order-bulk-result"]').first();
  const checkbox = (page: Page, index: number) => rows(page).nth(index).getByRole('checkbox');

  test('tabs, cards and rows show one status, and the address keeps it', async ({ page }) => {
    await open(page, `order?${cfg({ tabs: true, score: true })}`);
    await expect(rows(page).first()).toBeVisible();
    await tab(page, 'Chờ xác nhận').click();
    await expect(card(page, 'pending')).toHaveAttribute('aria-pressed', 'true');
    for (const text of await rows(page).allInnerTexts()) expect(text).toContain('Chờ xác nhận');
    await card(page, 'shipping').click();
    await expect(tab(page, 'Đang giao')).toHaveAttribute('aria-selected', 'true');
    await expect(rows(page).first()).toContainText('Đang giao');
    await address(page).toMatch(/[?&]view-order-status=shipping/);

    await page.reload();
    await expect(tab(page, 'Đang giao')).toHaveAttribute('aria-selected', 'true');
    await expect(rows(page).first()).toContainText('Đang giao');
    await tab(page, 'Tất cả').click();
    await address(page).not.toMatch(/view-order-status/);
  });

  test('a link with a status opens the tabs for this visit', async ({ page }) => {
    await open(page, 'order?view-order-status=shipping&keep=1#note');
    await expect(tab(page, 'Đang giao')).toHaveAttribute('aria-selected', 'true');
    await expect(rows(page).first()).toContainText('Đang giao');
    await button(page, 'Tùy chỉnh hiển thị').click();
    const toggle = drawer(page).getByRole('switch').first();
    await expect(toggle).toBeChecked();
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    await expect(page.getByRole('tab')).toHaveCount(0);
    await address(page).toBe('/order?keep=1#note');
  });

  test('an action on many orders reports each one and keeps the failed ones', async ({ page }, {
    project,
  }) => {
    test.skip(project.name === 'mobile', 'the cards of a phone have no selection');
    await open(page, `order?${cfg({ selector: true })}`);
    // 2400 waits for confirmation, 2399 is on its way and 2398 is done.
    for (const index of [0, 1, 2]) await checkbox(page, index).check();
    await button(page.locator('.sd-table'), 'Xác nhận').click();
    await button(dialog(page), 'Xác nhận').click();
    await expect(result(page)).toContainText('Đã xác nhận 1/3. 2 đơn lỗi.');
    await expect(result(page)).toContainText('ĐH-2399');
    await expect(rows(page).nth(0)).toContainText('Đang giao');
    await expect(checkbox(page, 0)).not.toBeChecked();
    await expect(checkbox(page, 1)).toBeChecked();
    await expect(checkbox(page, 2)).toBeChecked();
    await button(result(page), 'Thử lại phần lỗi').click();
    await expect(result(page)).toContainText('Đã xác nhận 0/2. 2 đơn lỗi.');
  });

  test('an approval: sent, then refused with a reason', async ({ page }) => {
    await open(page, `order/2400/detail?${cfg({ detail: 'page' })}`);
    await expect(heading(page)).toContainText('Chi tiết đơn hàng #ĐH-2400');
    await expect(words(page, 'Chưa gửi duyệt')).toBeVisible();
    await button(page, 'Gửi duyệt').click();
    await button(dialog(page), 'Gửi duyệt').click();
    await expect(header(page)).toContainText('Chờ duyệt');
    await slowly(page);
    await button(page, 'Từ chối').click();
    await dialog(page).getByRole('textbox').fill('Sai đơn giá dòng 1.');
    await button(dialog(page), 'Từ chối').click();
    await expect(header(page)).toContainText('Bị từ chối');
    await expect(words(page, 'Sai đơn giá dòng 1.')).toBeVisible();
  });

  test('an order on its way opens its detail instead of the form', async ({ page }) => {
    await open(page, 'order/2399/update');
    await address(page).toBe('/order/2399/detail');
    await expect(message(page, 'không còn sửa được')).toBeVisible();
  });

  test('an update keeps the stopped customer and shows the error on its line', async ({ page }) => {
    await open(page, 'order/2400/update');
    await expect(heading(page)).toContainText('Cập nhật đơn hàng #ĐH-2400');
    await expect(words(page, 'Phạm Dũng')).toBeVisible();
    const line = page.locator('[data-line="0"]');
    const height = (await line.boundingBox())!.height;
    await field(line, /^Số lượng/).fill('60');
    await button(page, 'Lưu').click();
    await expect(field(line, /^Số lượng/)).toHaveAttribute('aria-invalid', 'true');
    await expect(line).toContainText('Vượt tồn kho');
    expect(Math.abs((await line.boundingBox())!.height - height)).toBeLessThanOrEqual(1);
    await address(page).toBe('/order/2400/update');
  });

  test('lines in a table: add, type, total and remove', async ({ page }, { project }) => {
    test.skip(project.name === 'mobile', 'the table shows cards on a phone');
    await open(page, 'order/create?lines=table');
    await expect(rows(page)).toHaveCount(1);
    await rows(page)
      .first()
      .getByLabel(/^Số lượng/)
      .fill('3');
    await rows(page)
      .first()
      .getByLabel(/^Đơn giá/)
      .fill('1000');
    await rows(page)
      .first()
      .getByLabel(/^Đơn giá/)
      .blur();
    await expect(page.locator('[data-autoid="order-line-0-amount"]')).toHaveText(/^3[.,]000$/);
    await button(page, 'Thêm dòng').click();
    await expect(rows(page)).toHaveCount(2);
    await expect(
      rows(page)
        .first()
        .getByLabel(/^Số lượng/),
    ).toHaveValue('3');
    await expect(page.locator('[data-autoid="order-total"]')).toHaveText(/^3[.,]000$/);
    await slowly(page);
    await button(rows(page).nth(1), 'Xóa dòng').click();
    await expect(rows(page)).toHaveCount(1);
  });
});

test.describe('customer', () => {
  const segment = (page: Page, key: string) =>
    page.locator(`[data-autoid="components-card-customer-segment-${key}"] .sd-card__body`);
  const relation = (page: Page, key: string) => page.locator(`[data-autoid="customer-360-card-${key}"]`);
  const panel = (page: Page, key: string) => page.locator(`[data-customer-tab="${key}"]`);

  test('a score card filters the list and goes back to all', async ({ page }) => {
    await open(page, 'customer');
    await expect(segment(page, 'all')).toHaveAttribute('aria-pressed', 'true');
    await segment(page, 'business').click();
    await expect(rows(page)).toHaveCount(8);
    for (const text of await rows(page).allInnerTexts()) expect(text).toContain('Doanh nghiệp');
    await slowly(page);
    await segment(page, 'business').click();
    await expect(segment(page, 'all')).toHaveAttribute('aria-pressed', 'true');
    await expect(rows(page)).toHaveCount(20);
  });

  test('a detail opens over the list, and its focus goes back to the row', async ({ page }) => {
    await open(page, 'customer');
    const opener = rows(page).nth(1).getByRole('button').or(rows(page).nth(1).getByRole('link')).first();
    await opener.click();
    await expect(drawer(page)).toContainText('Chi tiết khách hàng #KH-0002');
    await address(page).toBe('/customer');
    await button(drawer(page), 'Cập nhật khách hàng').click();
    await expect(drawer(page)).toHaveCount(1);
    await expect(drawer(page)).toContainText('Cập nhật khách hàng #KH-0002');
    const name = field(drawer(page), 'Tên khách hàng');
    await name.fill('Trần Bình (VIP)');
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toContainText('Đóng khi chưa lưu?');
    await button(dialog(page), 'Tiếp tục sửa').click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(name).toHaveValue('Trần Bình (VIP)');
    await slowly(page);
    await button(drawer(page), 'Lưu').click();
    await expect(drawer(page)).toHaveCount(0);
    await expect(rows(page).nth(1)).toContainText('Trần Bình (VIP)');
    await expect(opener).toBeFocused();
  });

  test('a new customer: warnings, a known e-mail, then the list shows it', async ({ page }) => {
    await open(page, 'customer');
    await expect(rows(page).first()).toBeVisible();
    await button(page, 'Tạo khách hàng').click();
    const save = button(drawer(page), 'Tạo khách hàng');
    await save.click();
    await expect(drawer(page).locator('.sd-inform')).toHaveCount(2);
    await expect(field(drawer(page), 'Tên khách hàng')).toBeFocused();
    await field(drawer(page), 'Tên khách hàng').fill('Khách thử nghiệm');
    await field(drawer(page), 'Email').fill('nguyen.an@mail.vn');
    await field(drawer(page), 'Điện thoại').fill('0901234567');
    await slowly(page);
    await save.click();
    await expect(
      drawer(page)
        .getByText(/khách hàng khác/)
        .first(),
    ).toBeVisible();
    await field(drawer(page), 'Email').fill('khach.thu@mail.vn');
    await slowly(page);
    await save.click();
    await expect(drawer(page)).toHaveCount(0);
    await search(page, 'Khách thử nghiệm');
    await expect(rows(page).first()).toContainText('Khách thử nghiệm');
  });

  test('the profile opens the overdue debts, and the address keeps the filter', async ({ page }) => {
    await open(page, 'customer/12/360');
    await expect(page.getByRole('tab', { name: 'Tổng quan' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tab', { name: /Đơn hàng/ })).toContainText('48');
    await page.locator('[data-autoid="components-card-customer-360-stat-debt"]').getByRole('link').click();
    await address(page).toMatch(/tab=debts/);
    await address(page).toMatch(/table-customer-debts=/);
    await expect(rows(panel(page, 'debts'))).toHaveCount(2);
    await expect(rows(panel(page, 'debts')).first()).toContainText('Quá hạn');
    await page.reload();
    await expect(rows(panel(page, 'debts'))).toHaveCount(2);
    await page.getByRole('tab', { name: 'Tổng quan' }).click();
    await address(page).not.toMatch(/[?&]tab=/);
    await relation(page, 'orders')
      .getByRole('link', { name: /Xem tất cả/ })
      .click();
    await expect(panel(page, 'orders')).toBeVisible();
  });

  test('a card that failed is read again on its own', async ({ page }) => {
    await open(page, 'customer/12/360', { reads: { 'customers/12/orders': { mode: 'error-once' } } });
    const orders = relation(page, 'orders');
    await expect(orders.getByRole('button', { name: /Thử lại/ })).toBeVisible();
    await expect(orders.getByRole('link', { name: /Xem tất cả/ })).toHaveCount(0);
    await expect(relation(page, 'activity')).toContainText(/cập nhật|đơn/i);
    await orders.getByRole('button', { name: /Thử lại/ }).click();
    await expect(orders).toContainText('DH2408');
  });

  test('a role without debts sees none, in the profile and on the sheet', async ({ page }) => {
    await open(page, 'customer/12/360?tab=debts', { role: 'viewer' });
    await expect(page.getByRole('tab', { name: 'Tổng quan' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tab', { name: /Công nợ/ })).toHaveCount(0);
    await expect(relation(page, 'debts')).toHaveCount(0);
    await goTo(page, 'customer/12/sheet');
    await expect(page.locator('#lien-he')).toBeVisible();
    await expect(page.locator('#cong-no')).toHaveCount(0);
  });

  test('the sheet reads every part before it prints, and only the sheet is printed', async ({ page }) => {
    await page.addInitScript(() => {
      window.print = () => {
        document.body.dataset['printed'] = document.querySelector('#don-hang')!.textContent!;
      };
    });
    await open(page, 'customer/12/sheet', {
      latencyMs: 80,
      reads: { 'customers/12/activities': { mode: 'error-once' } },
    });
    await expect(page.locator('#thong-tin')).toBeVisible();
    await button(page, 'In hồ sơ').click();
    await expect(words(page, /Chưa thể in/)).toBeVisible();
    await expect(page.locator('body')).not.toHaveAttribute('data-printed', /./);
    await slowly(page);
    await button(page, 'In hồ sơ').click();
    await expect(page.locator('body')).toHaveAttribute('data-printed', /DH2408/);
    await page.emulateMedia({ media: 'print' });
    await expect(toolbar(page)).toBeHidden();
    await expect(button(page, 'In hồ sơ')).toBeHidden();
    await expect(page.locator('#hoat-dong')).toBeVisible();
  });
});

test('a category gets a child in a drawer, and one with children stays', async ({ page }) => {
  await open(page, 'category');
  const row = (name: string) => rows(page).filter({ hasText: name }).first();
  await row('Nước giải khát')
    .getByRole('button', { name: /Thêm danh mục con/ })
    .click();
  await expect(drawer(page)).toContainText('Thêm danh mục con của Nước giải khát');
  await field(drawer(page), 'Mã danh mục').fill('DU-NUOC-9');
  await field(drawer(page), 'Tên danh mục').fill('Nước khoáng có ga');
  await button(drawer(page), 'Tạo danh mục').click();
  await expect(drawer(page)).toHaveCount(0);
  await expect(row('Nước khoáng có ga')).toBeVisible();
  await row('Đồ uống').getByRole('button', { name: /^Xóa/ }).click();
  await button(dialog(page), 'Xóa').click();
  await expect(message(page, 'còn danh mục con')).toBeVisible();
});

test.describe('approval', () => {
  test('arrow keys and a decision go to the next request', async ({ page }, { project }) => {
    await open(page, 'approval');
    await expect(rows(page).first()).toBeVisible();
    const count = await rows(page).count();
    await rows(page).first().getByRole('link').first().click();
    await address(page).toBe('/approval/1');
    if (project.name === 'mobile') {
      // The request takes the place of the list.
      await expect(rows(page)).toHaveCount(0);
      await page.getByRole('link', { name: /Danh sách/ }).click();
      await address(page).toBe('/approval');
      await expect(rows(page).first()).toBeVisible();
      return;
    }
    const first = page.getByRole('article', { name: 'Đề nghị ĐN-0130' });
    await expect(first).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await address(page).toBe('/approval/2');
    // The next key counts from the request on show.
    await expect(rows(page).nth(1).getByRole('link').first()).toHaveAttribute('aria-current', 'true');
    await page.keyboard.press('ArrowUp');
    await address(page).toBe('/approval/1');
    await expect(first).toHaveAttribute('aria-busy', 'false');
    await button(page, 'Duyệt').click();
    await button(dialog(page), 'Duyệt').click();
    await address(page).toBe('/approval/2');
    await expect(rows(page)).toHaveCount(count - 1);
  });
});

test.describe('steps', () => {
  const next = async (page: Page) => {
    await slowly(page);
    await button(page, 'Tiếp tục').click();
  };

  test('an import checks each step and says what it did', async ({ page, isMobile }) => {
    await open(page, 'import');
    const source = field(page, 'Nội dung CSV');
    await next(page);
    await expect(source).toHaveAttribute('aria-invalid', 'true');
    await source.fill('code,name');
    await next(page);
    await expect(words(page, /Cần ít nhất một dòng/)).toBeVisible();
    await button(page, 'Dùng dữ liệu mẫu').click();
    await next(page);
    await expect(page.getByText('Đọc được 6 dòng, 4 cột.')).toBeVisible();
    await next(page);
    await expect(page.getByText('3 dòng mới · 1 dòng trùng mã · 2 dòng lỗi (bỏ qua)')).toBeVisible();
    // A phone has no room for the columns, and the result is what counts.
    await expect(page.locator('.sd-table__card')).toHaveCount(isMobile ? 6 : 0);
    if (isMobile) await expect(page.locator('.sd-table__card', { hasText: 'Thêm mới' })).toHaveCount(3);
    await page.getByText('Ghi đè sản phẩm đã có').click();
    await button(page, 'Quay lại').click();
    await expect(page.getByText('Đọc được 6 dòng, 4 cột.')).toBeVisible();
    await next(page);
    await expect(page.getByRole('radio', { name: 'Ghi đè sản phẩm đã có' })).toBeChecked();
    await next(page);
    await slowly(page);
    await button(page, 'Nhập dữ liệu').click();
    await button(dialog(page), 'Nhập dữ liệu').click();
    await expect(words(page, /3 sản phẩm mới, 1 cập nhật, 2 bỏ qua/)).toBeVisible();
  });

  test('a new partner: a known code, a branch by type and a draft after a reload', async ({ page }) => {
    await open(page, 'partner/create');
    const code = field(page, 'Mã đối tác');
    await code.fill('DT-001');
    await next(page);
    await expect(words(page, /đã được dùng/)).toBeVisible();
    await page.getByText('Doanh nghiệp', { exact: true }).click();
    await code.fill('DT-500');
    await next(page);
    await field(page, 'Tên doanh nghiệp').fill('Công ty TNHH Thử Nghiệm');
    await field(page, 'Mã số thuế').fill('0312345678');
    await field(page, 'Người đại diện').fill('Nguyễn An');
    await next(page);
    await field(page, 'Email').fill('lienhe@thunghiem.vn');
    page.on('dialog', (question) => void question.accept());
    await page.reload();
    await expect(words(page, /Đã khôi phục bản nháp/)).toBeVisible();
    await expect(field(page, 'Email')).toHaveValue('lienhe@thunghiem.vn');
    await field(page, 'Điện thoại').fill('0909000111');
    await next(page);
    await expect(words(page, 'Công ty TNHH Thử Nghiệm')).toBeVisible();
    await slowly(page);
    await button(page, 'Tạo đối tác').click();
    await address(page).toBe('');
    expect(await page.evaluate(() => sessionStorage.getItem('sd-pattern.partner.draft'))).toBeNull();
  });
});

test('the settings say whether they are saved, and ask before leaving', async ({ page }) => {
  await open(page, 'settings');
  const state = page.locator('[data-autoid="settings-save-state"]');
  await expect(state).toContainText('Đã lưu lúc');
  const minutes = field(page, /Hết phiên sau/);
  await minutes.fill('3');
  await expect(state).toContainText('Có thay đổi chưa lưu');
  await button(page, 'Lưu').click();
  await expect(words(page, 'Từ 5 đến 480 phút.')).toBeVisible();
  await expect(minutes).toBeFocused();
  await toolbar(page)
    .getByRole('link', { name: /Pattern/ })
    .click();
  await button(dialog(page), 'Ở lại').click();
  await expect(dialog(page)).toHaveCount(0);
  await address(page).toBe('/settings');
  await minutes.fill('45');
  await slowly(page);
  await button(page, 'Lưu').click();
  await expect(state).toContainText('Đã lưu lúc');
  await toolbar(page)
    .getByRole('link', { name: /Pattern/ })
    .click();
  await address(page).toBe('');
});

test('the code of the open screen is one click away', async ({ page }) => {
  await open(page, 'product');
  await expect(rows(page).first()).toBeVisible();
  await toolbar(page)
    .getByRole('button', { name: /Xem source/ })
    .click();
  await expect(drawer(page)).toContainText('features/product/');
  await drawer(page).getByText('pages/list.page.tsx').first().click();
  await expect(drawer(page)).toContainText('@sdcorejs/react/components/');
});
