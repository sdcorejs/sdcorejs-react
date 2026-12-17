import { readFile } from 'node:fs/promises';
import { test, expect, type Locator, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const open = async (page: Page, route: string, mode: 'light' | 'dark' = 'light') => {
  await page.goto('/#' + route);
  const dark = page.getByRole('button', { name: 'Chế độ tối' });
  if (mode === 'dark' && (await dark.count())) await dark.click();
  await expect(page.locator('[data-sd-theme]').first()).toHaveAttribute('data-sd-theme', mode);
  // The colors fade to the new theme. A contrast check in between would measure neither theme.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition)
        .map(({ finished }) => finished.catch(() => null)),
    ),
  );
  await expect(page.locator('.stage-inner')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
};
const stage = (page: Page) => page.locator('.stage-inner');
/** SdButton ignores a second click within 300 ms. Wait as a person would. */
const press = async (page: Page, name: string) => {
  await page.waitForTimeout(400);
  await stage(page).getByRole('button', { name }).click();
};
const bubble = (page: Page, text: string) =>
  page.locator('.ant-tooltip:not(.ant-tooltip-hidden)').filter({ hasText: text });

/** A bubble first waits far outside the page, then grows at its place. Wait until it rests on the screen. */
const settled = async (target: Locator) => {
  let last = '';
  await expect
    .poll(async () => {
      const state = await target.evaluate((node) => {
        const { x, y, width, height } = node.getBoundingClientRect();
        const still = node
          .getAnimations({ subtree: true })
          .every(({ playState }) => playState === 'finished');
        const shown = x >= 0 && y >= 0 && x + width <= innerWidth && y + height <= innerHeight;
        return still && shown ? [x, y, width, height].join() : '';
      });
      const same = state !== '' && state === last;
      last = state;
      return same;
    })
    .toBe(true);
};
/** Move the pointer without scrolling. hover() scrolls the page to reach a bubble that is still opening. */
const pointAt = async (page: Page, target: Locator) => {
  await settled(target);
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
};

test('every helper page is accessible in light and dark', async ({ page }) => {
  test.slow();
  const routes = [
    'tooltip',
    'hover-copy',
    'href',
    'scroll',
    'device',
    'formats',
    'connection',
    'global-error',
    'excel',
    'utilities',
  ];
  for (const mode of ['light', 'dark'] as const)
    for (const route of routes) {
      await open(page, route, mode);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations, `${route} ${mode}`).toEqual([]);
    }
});

test('a tooltip opens by keyboard, describes its button and closes with Escape', async ({ page }) => {
  for (const mode of ['light', 'dark'] as const) {
    await open(page, 'tooltip', mode);
    const button = stage(page).getByRole('button', { name: 'Xem nhanh' });
    await button.focus();
    await expect(bubble(page, 'Nguyễn Hà')).toBeVisible();
    await expect(button).toHaveAccessibleDescription(/DH-1042/);
    await settled(bubble(page, 'Nguyễn Hà'));
    const box = (await bubble(page, 'Nguyễn Hà').boundingBox())!;
    expect(box.y).toBeGreaterThan((await button.boundingBox())!.y);
    const { violations } = await new AxeBuilder({ page }).include('.ant-tooltip').analyze();
    expect(violations, mode).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(bubble(page, 'Nguyễn Hà')).toHaveCount(0);
    await expect(button).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(bubble(page, 'gửi kho đóng gói')).toBeVisible();
    await page.reload();
  }
});

test('the pointer can reach a tooltip, and a disabled button explains itself', async ({ page, isMobile }) => {
  test.skip(isMobile, 'A touch screen has no hover.');
  await open(page, 'tooltip');
  await stage(page).getByRole('button', { name: 'Gửi kho' }).hover();
  const text = bubble(page, 'gửi kho đóng gói');
  await expect(text).toBeVisible();
  await pointAt(page, text);
  await page.waitForTimeout(500);
  await expect(text).toBeVisible();
  await pointAt(page, stage(page).getByRole('button', { name: 'In vận đơn' }));
  await expect(bubble(page, 'Đơn chưa có địa chỉ giao')).toBeVisible();
  await expect(text).toHaveCount(0);
  await page.mouse.move(5, 5);
  await expect(bubble(page, 'Đơn chưa có địa chỉ giao')).toHaveCount(0);
});

test('a value is copied from its row', async ({ page, isMobile, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page, 'hover-copy');
  const row = page.locator('.sd-hover-copy').filter({ hasText: '0901 234 567' });
  const button = row.getByRole('button', { name: 'Sao chép' });
  await expect(button).toHaveCSS('opacity', isMobile ? '1' : '0');
  if (!isMobile) await row.hover();
  await expect(button).toHaveCSS('opacity', '1');
  await button.click();
  await expect(bubble(page, 'Đã sao chép')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('0901234567');
  await expect(bubble(page, 'Đã sao chép')).toHaveCount(0);
  await page.getByRole('switch', { name: 'disabled' }).click();
  await expect(button).toHaveCount(0);
});

test('a link follows the kind of its address', async ({ page }) => {
  await open(page, 'href');
  await stage(page).getByRole('link', { name: '/orders/1042?tab=items#note' }).click();
  await expect(page.locator('.feedback')).toContainText('"path":"/orders/1042"');
  await expect(page).toHaveURL(/#href$/);
  await expect(stage(page).getByRole('link', { name: 'https://example.com/tra-cuu' })).toHaveAttribute(
    'target',
    '_blank',
  );
  await stage(page).getByRole('link', { name: 'javascript:alert(1)' }).click();
  await stage(page).getByRole('link', { name: 'Chưa có địa chỉ' }).click();
  await expect(page).toHaveURL(/#href$/);
});

test('a scroll area follows the pointer, the focus and touch', async ({ page, isMobile }) => {
  await open(page, 'scroll');
  const area = page.getByRole('region', { name: 'Doanh thu theo kho' });
  await expect(area).toHaveCSS('overflow-x', isMobile ? 'auto' : 'hidden');
  if (!isMobile) {
    await area.hover();
    await expect(area).toHaveCSS('overflow-x', 'auto');
    await page.mouse.move(5, 5);
    await expect(area).toHaveCSS('overflow-x', 'hidden');
  }
  await area.focus();
  await expect(area).toHaveCSS('overflow-x', 'auto');
  await page.keyboard.press('End');
  await expect
    .poll(() => area.evaluate((node) => Math.round(node.scrollHeight - node.clientHeight - node.scrollTop)))
    .toBe(0);
  await page.getByRole('button', { name: 'Về dòng đầu' }).click();
  await expect.poll(() => area.evaluate((node) => node.scrollTop)).toBe(0);
});

test('values follow the zone and the number format', async ({ page }) => {
  await open(page, 'formats');
  await expect(stage(page)).toContainText('17/12/2026 23:30:00');
  await expect(stage(page)).toContainText('1.234.567,89');
  await expect(stage(page).locator('time')).toHaveText(/\d+ giây trước/);
  await page.getByRole('button', { name: 'Asia/Tokyo' }).click();
  await expect(stage(page)).toContainText('18/12/2026 01:30:00');
  await page.getByText('Chưa có dữ liệu').click();
  await expect(stage(page).locator('dd')).toHaveText(['--', '--', '--', '--']);
});

test('a lost connection is announced until it is back', async ({ page }) => {
  await open(page, 'connection');
  const toasts = page.locator('.sd-toast');
  await page.getByRole('button', { name: 'Mất mạng' }).click();
  await press(page, 'Tải đơn hàng');
  await press(page, 'Tải đơn hàng');
  await expect(toasts).toHaveCount(1);
  await expect(toasts).toContainText('Không có kết nối mạng');
  await expect(page.locator('.feedback')).toHaveText('Không tải được đơn hàng');
  await page.getByRole('button', { name: 'Bình thường' }).click();
  await expect(toasts).toContainText('Kết nối đã được khôi phục');
  await expect(toasts).toHaveCount(1);
  await press(page, 'Tải đơn hàng');
  await expect(page.locator('.feedback')).toHaveText('Đã tải 12 đơn hàng');
  await page.getByRole('button', { name: 'Hết phiên' }).click();
  await press(page, 'Tải đơn hàng');
  await expect(page.locator('.feedback')).toHaveText('Phiên đã hết, mở trang đăng nhập');
});

test('an outdated build asks before it reloads the page', async ({ page }) => {
  await open(page, 'global-error');
  const questions: string[] = [];
  let answer = false;
  page.on('dialog', (dialog) => {
    questions.push(dialog.message());
    return answer ? dialog.accept() : dialog.dismiss();
  });
  await press(page, 'Tệp của bản cũ');
  await expect(page.locator('.feedback')).toHaveText('Bạn đã chọn ở lại trang');
  expect(questions[0]).toContain('HỆ THỐNG CÓ BẢN CẬP NHẬT MỚI');
  answer = true;
  const loaded = page.waitForEvent('load');
  await press(page, 'Tệp của bản cũ');
  await loaded;
  await expect(page.locator('.feedback')).toBeEmpty();
});

test('Excel files are written and read in the browser', async ({ page }) => {
  await open(page, 'excel');
  const save = async (name: string) => {
    const download = page.waitForEvent('download');
    await stage(page).getByRole('button', { name }).click();
    return download;
  };
  const book = await save('Xuất Excel');
  expect(book.suggestedFilename()).toBe('hang-hoa.xlsx');
  const csv = await save('Xuất CSV');
  expect(csv.suggestedFilename()).toMatch(/^hang-hoa_\d{4}(-\d\d){5}\.csv$/);
  expect(await readFile(await csv.path(), 'utf8')).toContain('﻿Mã hàng,Tên hàng');
  expect((await save('Tải tệp mẫu')).suggestedFilename()).toBe('mau-hang-hoa.xlsx');

  const pick = async () => {
    const chooser = page.waitForEvent('filechooser');
    await press(page, 'Đọc tệp Excel');
    return chooser;
  };
  const buffer = await readFile(await book.path());
  await (await pick()).setFiles({ name: 'hang-hoa.xlsx', mimeType: '', buffer });
  await expect(page.locator('.feedback')).toHaveText('Đọc được 4 dòng từ hang-hoa.xlsx');
  await expect(page.getByLabel('Dữ liệu đọc được')).toContainText('"name": "Nước mắm Phú Quốc"');
  await (await pick()).setFiles({ name: 'hang-hoa.txt', mimeType: 'text/plain', buffer });
  await expect(page.locator('.feedback')).toContainText('hang-hoa.txt');
});

test('unsafe addresses and markup from data do no harm', async ({ page }) => {
  await open(page, 'utilities');
  const facts = stage(page).locator('dd');
  await expect(facts.nth(1)).toHaveText('Từ chối');
  await expect(facts.nth(3)).toHaveText('<p>Giao <b>trước 17h</b> <img src="x"><a>Xem</a></p>');
  await page.getByLabel('Địa chỉ').fill('https://example.com/a.png');
  await expect(facts.nth(1)).toHaveText('Được');
  await page.getByLabel('Tìm chữ').fill('tran phu');
  await expect(facts.first().locator('mark')).toHaveText('Trần Phú');
  await page.getByRole('button', { name: 'Đọc màu của giao diện' }).click();
  await expect(facts.nth(4)).toContainText('success-solid');
});
