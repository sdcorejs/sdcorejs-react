import { expect, test, type Page } from '@playwright/test';
import { violations } from './accessibility';

const routes = [
  'view',
  'section',
  'breadcrumb',
  'tab',
  'stepper',
  'splitter',
  'anchor',
  'quick-action',
  'job-progress',
  'window',
];

async function open(page: Page, route: string) {
  await page.goto('/#' + route);
  await expect(page.locator('.stage-inner')).toBeVisible();
  return page.locator('.stage-inner');
}

test('layout pages are accessible and fit the screen in both themes', async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  for (const mode of ['light', 'dark']) {
    if (mode === 'dark') await page.getByRole('button', { name: 'Chế độ tối' }).click();
    for (const route of routes) {
      const stage = await open(page, route);
      // A name that is missing from the icon map shows as a question mark.
      await expect(stage.locator('.sd-glyph--unknown')).toHaveCount(0);
      expect(await violations(page), mode + ' ' + route).toEqual([]);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        mode + ' ' + route,
      ).toBeLessThanOrEqual(0);
    }
  }
  expect(errors).toEqual([]);
});

test('a tab link opens the same tab and keyboard closing keeps the focus in the list', async ({ page }) => {
  const stage = await open(page, 'tab');
  await page.getByRole('switch', { name: 'Ghi tab đang mở vào địa chỉ' }).click();
  const history = stage.getByRole('tab', { name: 'Lịch sử, 3 thay đổi' });
  await history.click();
  await expect(history).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveURL(/tab-order=1/);
  await expect(stage.getByRole('tab', { name: 'Hoàn tiền' })).toBeDisabled();

  await page.getByRole('switch', { name: 'Đóng được tài liệu' }).click();
  const files = stage.getByRole('tab', { name: /Phụ lục|Hợp đồng/ });
  await expect(files).toHaveCount(3);
  await files.first().focus();
  await page.keyboard.press('Delete');
  await expect(files).toHaveCount(2);
  await expect(files.first()).toBeFocused();
});

test('a linear stepper waits for a valid step and keeps its draft', async ({ page }) => {
  const stage = await open(page, 'stepper');
  const next = stage.getByRole('button', { name: 'Tiếp tục' });
  await next.click();
  await expect(stage.getByRole('tab', { name: /Khách hàng/ })).toHaveAttribute('aria-selected', 'true');
  await stage.getByLabel('Họ tên').fill('Nguyễn Hà');
  // SdButton ignores a second press within 300 ms.
  await expect(async () => {
    await next.click();
    await expect(stage.getByText('Gói quà miễn phí')).toBeVisible({ timeout: 400 });
  }).toPass();
  await stage.getByRole('button', { name: 'Quay lại' }).click();
  await expect(stage.getByLabel('Họ tên')).toHaveValue('Nguyễn Hà');
});

test('a splitter resizes with the pointer and the keyboard and folds its panel', async ({ page }) => {
  const stage = await open(page, 'splitter');
  const handle = stage.getByRole('separator');
  const panel = stage.getByRole('group', { name: 'Danh sách' });
  const width = async () => Math.round((await panel.boundingBox())!.width);
  const start = await width();
  const grip = (await handle.boundingBox())!;
  const [x, y] = [grip.x + grip.width / 2, grip.y + 30];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 40, y, { steps: 4 });
  await page.mouse.up();
  await expect.poll(width).toBe(start - 40);
  await handle.press('ArrowRight');
  await expect.poll(width).toBe(start - 30);
  await handle.press('Enter');
  await expect(handle).toHaveAttribute('aria-valuenow', '0');
  await handle.press('Enter');
  await expect.poll(width).toBe(start - 30);
});

test('a contents list scrolls its own area and marks the section', async ({ page, isMobile }) => {
  const stage = await open(page, 'anchor');
  const list = stage.getByRole('navigation', { name: 'Mục lục' });
  if (isMobile) {
    await expect(list).toBeHidden();
    return;
  }
  const before = await page.evaluate(() => scrollY);
  const target = list.getByRole('button', { name: 'Giao hàng' });
  await target.click();
  await expect(target).toHaveAttribute('aria-current', /./);
  await expect(stage.getByRole('heading', { name: 'Giao hàng' })).toBeInViewport();
  // The section above ends at the top edge. It must not become current after the jump.
  const area = stage.locator('.sd-anchor');
  const settled = () => area.evaluate((node) => Math.round(node.scrollTop));
  await expect
    .poll(async () => (await settled()) === (await page.waitForTimeout(150), await settled()))
    .toBe(true);
  await page.waitForTimeout(300);
  await expect(target).toHaveAttribute('aria-current', 'location');
  expect(await page.evaluate(() => scrollY)).toBe(before);
});

test('a window leaves the page usable and returns the focus', async ({ page, isMobile }) => {
  const stage = await open(page, 'window');
  await page.getByRole('switch', { name: 'Đóng bằng phím Esc' }).focus();
  const opener = stage.getByRole('button', { name: 'Mở đơn DH-1042' });
  await opener.click();
  const order = page.getByRole('dialog', { name: 'Đơn DH-1042' });
  await expect(order).toBeVisible();
  await expect(order).toBeFocused();
  expect(await violations(page, '[role="dialog"]')).toEqual([]);
  if (!isMobile) {
    await stage.getByRole('button', { name: 'Mở khách hàng' }).click();
    const customer = page.getByRole('dialog', { name: 'Khách hàng' });
    await expect(customer).toBeVisible();
    await expect
      .poll(async () => {
        const [a, b] = [(await order.boundingBox())!, (await customer.boundingBox())!];
        return b.x + b.width <= a.x;
      })
      .toBe(true);
    await customer.getByRole('button', { name: 'Đóng' }).click();
    await expect(customer).toBeHidden();
  }
  await order.getByLabel('Ghi chú').fill('Gọi trước khi giao');
  await page.keyboard.press('Escape');
  await expect(order).toBeHidden();
  await expect(opener).toBeFocused();
});

test('a selection bar appears with the first choice and leaves the tab order when empty', async ({
  page,
}) => {
  const stage = await open(page, 'quick-action');
  const bar = page.locator('.sd-quick-action');
  await expect(bar).toBeHidden();
  await stage.getByRole('switch', { name: 'DH-1042' }).click();
  await expect(bar).toBeVisible();
  await expect(bar.getByRole('status')).toHaveText('Đã chọn 1 đơn');
  await expect(bar).toBeInViewport({ ratio: 1 });
  await bar.getByRole('button', { name: 'Bỏ chọn' }).click();
  await expect(bar).toBeHidden();
  await expect(bar).toHaveAttribute('inert', '');
});

test('a watched job reports progress and can be cancelled', async ({ page }) => {
  const stage = await open(page, 'job-progress');
  const job = stage.getByRole('region', { name: /Xuất đơn hàng tháng 12/ });
  const bar = job.getByRole('progressbar');
  const first = Number(await bar.getAttribute('aria-valuenow'));
  await expect.poll(async () => Number(await bar.getAttribute('aria-valuenow'))).toBeGreaterThan(first);
  await job.getByRole('button', { name: 'Hủy' }).click();
  await expect(job).toContainText('Đã hủy');
  await expect(job.getByRole('button', { name: 'Thử lại' })).toBeVisible();
});
