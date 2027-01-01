import { test, expect, type Locator, type Page } from '@playwright/test';
import { rest, violations } from './accessibility';

const open = async (page: Page, route: string, mode: 'light' | 'dark' = 'light') => {
  await page.goto('/#' + route);
  const dark = page.getByRole('button', { name: 'Chế độ tối' });
  if (mode === 'dark' && (await dark.count())) await dark.click();
  await expect(page.locator('[data-sd-theme]').first()).toHaveAttribute('data-sd-theme', mode);
  await expect(page.locator('.stage-inner')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
};
const button = (page: Page, name: string) => page.locator('.stage-inner').getByRole('button', { name });

test('messages are readable, announced and stay while they are used', async ({ page }) => {
  test.slow();
  for (const mode of ['light', 'dark'] as const) {
    await open(page, 'notify', mode);
    await page.getByText('Giữ tới khi đóng').click();
    await button(page, 'Hiện thông báo').click();
    await button(page, 'Có thao tác').click();
    await button(page, 'Nhiều lỗi cùng lúc').click();
    const toasts = page.locator('.sd-toast');
    await expect(toasts).toHaveCount(3);
    await expect(page.locator('.sd-notify').getByRole('alert')).toContainText('Chưa thể tạo đơn (3)');
    await expect(page.locator('.sd-notify').getByRole('status')).toContainText('Đã lưu đơn hàng DH-1042');
    expect(await violations(page), mode).toEqual([]);
    const box = (await toasts.first().boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    await toasts.first().getByRole('button', { name: 'Hiện thêm (1)' }).click();
    await expect(toasts.first().getByRole('listitem')).toHaveCount(3);
    await toasts.first().getByRole('button', { name: 'Đóng thông báo' }).click();
    await expect(toasts).toHaveCount(2);
    await page.reload();
  }
});

test('messages appear at each of the six places', async ({ page, isMobile }) => {
  await open(page, 'notify');
  const { width, height } = page.viewportSize()!;
  const toast = page.locator('.sd-toast');
  for (const place of [
    'top-right',
    'top-left',
    'top-center',
    'bottom-right',
    'bottom-left',
    'bottom-center',
  ]) {
    for (const [group, name] of [
      ['Mép', place.split('-')[0]!],
      ['Bên', place.split('-')[1]!],
    ] as const)
      await page.getByRole('group', { name: group }).getByRole('button', { name }).click();
    await button(page, 'Hiện thông báo').click();
    await expect(toast).toHaveCount(1);
    await rest(page);
    const box = (await toast.boundingBox())!;
    const [up, side] = place.split('-') as [string, string];
    const gaps = { left: box.x, right: width - box.x - box.width };
    expect(up === 'top' ? box.y : height - box.y - box.height, place).toBeCloseTo(20, 0);
    if (side === 'center' || isMobile) expect(Math.abs(gaps.left - gaps.right), place).toBeLessThan(2);
    else expect(gaps[side as 'left' | 'right'], place).toBeCloseTo(20, 0);
    await button(page, 'Xóa hết').click();
    await expect(toast).toHaveCount(0);
  }
});

test('a question answers, cancels and returns the focus', async ({ page }) => {
  for (const mode of ['light', 'dark'] as const) {
    await open(page, 'confirm', mode);
    const trigger = button(page, 'Xóa đơn hàng');
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Xóa đơn DH-1042?' });
    await expect(dialog.getByRole('button', { name: 'Hủy bỏ' })).toBeFocused();
    expect(await violations(page), mode).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Hủy bỏ' }).click();
    await expect(page.locator('.feedback')).toHaveText('Đã hủy');
    await expect(trigger).toBeFocused();
  }
  await button(page, 'Nhập lý do').click();
  const dialog = page.getByRole('dialog', { name: 'Từ chối đơn DH-1042' });
  await expect(dialog.getByRole('textbox')).toBeFocused();
  const accept = dialog.getByRole('button', { name: 'Từ chối' });
  await expect(accept).toBeDisabled();
  await page.keyboard.type('Sai giá');
  await accept.click();
  await expect(page.locator('.feedback')).toHaveText('Trả lời: Sai giá');
});

test('choices and dates work inside a question', async ({ page }) => {
  await open(page, 'confirm');
  await button(page, 'Chọn một').click();
  let dialog = page.getByRole('dialog');
  await dialog.getByText('Hết hàng').click();
  await dialog.getByRole('button', { name: 'Có', exact: true }).click();
  await expect(page.locator('.feedback')).toHaveText('Trả lời: stock');
  await button(page, 'Chọn từ danh sách').click();
  dialog = page.getByRole('dialog').first();
  await dialog.getByRole('combobox').click();
  const option = page.getByRole('option', { name: 'Sai giá' });
  // A retried click scrolls the page behind the dialog, which moves the list. Wait until it is open.
  await expect(page.locator('.ant-select-dropdown', { has: option })).not.toHaveClass(
    /slide-up-(appear|enter)/,
  );
  await option.click();
  expect(await violations(page)).toEqual([]);
  await dialog.getByRole('button', { name: 'Có', exact: true }).click();
  await expect(page.locator('.feedback')).toHaveText('Trả lời: price');
});

test('a question stays in place while the pointer is down', async ({ page }) => {
  await open(page, 'confirm');
  const press = async (target: Locator) => {
    // On a slow computer the dialog can stand still for a moment before it grows to its size.
    await rest(page);
    const before = (await target.boundingBox())!;
    await page.mouse.move(before.x + before.width / 2, before.y + 3);
    await page.mouse.down();
    await page.waitForTimeout(80);
    expect((await target.boundingBox())!.y).toBeCloseTo(before.y, 0);
    await page.mouse.up();
  };
  const dialog = page.getByRole('dialog').first();
  await button(page, 'Chọn một').click();
  await expect(dialog.getByRole('radio').first()).toBeFocused();
  await press(dialog.getByText('Hết hàng'));
  await expect(dialog.getByRole('radio', { name: 'Hết hàng' })).toBeChecked();
  await dialog.getByRole('button', { name: 'Có', exact: true }).click();
  await expect(page.locator('.feedback')).toHaveText('Trả lời: stock');
  await button(page, 'Chọn ngày').click();
  await expect(dialog.getByRole('textbox')).toBeFocused();
  await press(dialog.getByRole('button', { name: 'Không', exact: true }));
  await expect(page.locator('.feedback')).toHaveText('Đã hủy');
});

test('a sheet is only as tall as its question', async ({ page }) => {
  await open(page, 'confirm');
  await page.getByRole('group', { name: 'view' }).getByRole('button', { name: 'bottom-sheet' }).click();
  await button(page, 'Xóa đơn hàng').click();
  const dialog = page.getByRole('dialog', { name: 'Xóa đơn DH-1042?' });
  await expect(dialog.getByRole('button', { name: 'Hủy bỏ' })).toBeFocused();
  await rest(page);
  const height = page.viewportSize()!.height;
  const box = (await dialog.boundingBox())!;
  expect(Math.round(box.y + box.height)).toBe(height);
  expect(box.height).toBeLessThan(height * 0.5);
  const [first, second] = await dialog.getByRole('button').all();
  expect((await first!.boundingBox())!.y).toBeLessThan((await second!.boundingBox())!.y);
  await first!.click();
  await expect(page.locator('.feedback')).toHaveText('Đã đồng ý');
});

test('a dialog with unsaved changes asks before it closes and the browser asks before it leaves', async ({
  page,
}) => {
  await open(page, 'unsaved-changes');
  await button(page, 'Sửa khách hàng').click();
  const form = page.getByRole('dialog', { name: 'Sửa khách hàng' });
  await form.getByLabel('Họ tên').fill('Nguyễn Thu Hà');
  await form.locator('.ant-modal-close').click();
  const question = page.getByRole('dialog', { name: 'Rời đi khi chưa lưu?' });
  await expect(question).toContainText('Thông tin khách hàng chưa được lưu.');
  await expect(question.getByRole('button', { name: 'Ở lại' })).toBeFocused();
  await rest(page);
  expect(await violations(page)).toEqual([]);
  await question.getByRole('button', { name: 'Ở lại' }).click();
  await expect(question).toBeHidden();
  await expect(form.getByLabel('Họ tên')).toHaveValue('Nguyễn Thu Hà');
  const asked = page.waitForEvent('dialog');
  const leaving = page.evaluate(() => location.reload());
  const prompt = await asked;
  expect(prompt.type()).toBe('beforeunload');
  await prompt.dismiss();
  await leaving.catch(() => null);
  await form.locator('.ant-modal-close').click();
  await question.getByRole('button', { name: 'Bỏ thay đổi' }).click();
  await expect(form).toBeHidden();
  await expect(page.locator('.stage-inner')).toContainText('Nguyễn Hà');
  await expect(page.locator('.stage-inner')).toContainText('Đã bỏ thay đổi');
  await button(page, 'Sửa khách hàng').click();
  await form.getByLabel('Họ tên').fill('Nguyễn Thu Hà');
  // Escape closes the form, so it asks as well. Escape on the question means stay.
  await page.keyboard.press('Escape');
  await expect(question).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(question).toBeHidden();
  await form.locator('.ant-modal-close').click();
  await question.getByRole('button', { name: 'Lưu và rời' }).click();
  await expect(form).toBeHidden();
  await expect(page.locator('.stage-inner')).toContainText('Nguyễn Thu Hà');
});

test('a question focuses the safe answer over a form that still opens', async ({ page }) => {
  await open(page, 'unsaved-changes');
  // The steps run in the page, because the opening animation is shorter than a few round trips.
  await page.evaluate(async () => {
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    const buttons = [...document.querySelectorAll<HTMLElement>('.stage-inner button')];
    buttons.find((node) => node.textContent.includes('Sửa khách hàng'))!.click();
    const field = () => document.querySelector<HTMLInputElement>('.ant-modal input');
    while (!field()) await wait(5);
    const input = field()!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Hà');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await wait(50);
    document.querySelector<HTMLElement>('.ant-modal-close')!.click();
  });
  const question = page.getByRole('dialog', { name: 'Rời đi khi chưa lưu?' });
  await expect(question).toBeVisible();
  await rest(page);
  await expect(question.getByRole('button', { name: 'Ở lại' })).toBeFocused();
});

test('a question keeps the focus where Tab moved it while it opens', async ({ page, isMobile }) => {
  await open(page, 'unsaved-changes');
  await button(page, 'Sửa khách hàng').click();
  const form = page.getByRole('dialog', { name: 'Sửa khách hàng' });
  await form.getByLabel('Họ tên').fill('Nguyễn Thu Hà');
  await rest(page);
  await form.locator('.ant-modal-close').click();
  const question = page.getByRole('dialog', { name: 'Rời đi khi chưa lưu?' });
  await expect(question).toBeVisible();
  await page.keyboard.press('Tab');
  await rest(page);
  // A sheet stacks the answers with the main one on top.
  const next = isMobile ? 'Lưu và rời' : 'Bỏ thay đổi';
  await expect(question.getByRole('button', { name: next })).toBeFocused();
});

test('the breakpoint follows the window', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await open(page, 'viewport');
  const stage = page.locator('.stage-inner');
  await expect(stage).toContainText('thuộc nhóm máy tính');
  await page.setViewportSize({ width: 900, height: 800 });
  await expect(stage).toContainText('máy tính bảng');
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(stage).toContainText('điện thoại');
  expect(await violations(page)).toEqual([]);
});
