import { expect, test } from '@playwright/test';
import { violations } from './accessibility';

test('a button with a link is a link, and a locked one stays here', async ({ page }) => {
  for (const mode of ['light', 'dark'] as const) {
    await page.goto('/#button');
    const dark = page.getByRole('button', { name: 'Chế độ tối' });
    if (mode === 'dark' && (await dark.count())) await dark.click();
    await expect(page.locator('[data-sd-theme]').first()).toHaveAttribute('data-sd-theme', mode);
    const part = page.locator('section', { has: page.getByRole('heading', { name: 'Nút mở một trang' }) });
    const [edit, history, locked] = ['Sửa đơn', 'Lịch sử', 'Chưa mở được'].map((name) =>
      part.getByRole('link', { name }),
    );
    await edit!.scrollIntoViewIfNeeded();
    // It looks like the button next to it: no underline, the same height.
    const heights = await part
      .locator('.sd-button')
      .evaluateAll((all) => all.map((node) => Math.round(node.getBoundingClientRect().height)));
    expect(new Set(heights).size).toBe(1);
    await edit!.hover();
    expect(await edit!.evaluate((node) => getComputedStyle(node).textDecorationLine)).toBe('none');
    await expect(history!).toHaveAttribute('target', '_blank');
    await expect(locked!).toHaveAttribute('aria-disabled', 'true');
    await locked!.click({ force: true });
    expect(new URL(page.url()).hash).toBe('#button');
    expect(await violations(page), mode).toEqual([]);

    await part.getByRole('button', { name: 'Mở phần khác' }).click();
    const item = page.getByRole('menuitem', { name: 'Thẻ khách hàng' });
    await expect(item).toHaveAttribute('href', '#card');
    await item.click();
    await expect(page).toHaveURL(/#card$/);
    await page.goBack();
    await part.getByRole('link', { name: 'Sửa đơn' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#input$/);
    await page.goBack();
  }
});

test('operators as chips change with a press and with the arrow keys', async ({ page }) => {
  await page.goto('/#operator');
  const part = page.getByRole('region', { name: 'Điều kiện dạng nút' });
  const group = part.getByRole('radiogroup', { name: 'Điều kiện' });
  await expect(group.getByRole('radio', { checked: true })).toHaveAccessibleName('Chứa');
  await group.getByRole('radio', { name: 'Bằng', exact: true }).click();
  await expect(group.getByRole('radio', { name: 'Bằng', exact: true })).toBeChecked();
  await page.keyboard.press('ArrowRight');
  await expect(group.getByRole('radio', { name: 'Trống', exact: true })).toBeChecked();
  expect(await violations(page)).toEqual([]);
  const sizes = await part
    .locator('.sd-operator-group__chip')
    .evaluateAll((all) => all.map((node) => node.getBoundingClientRect().height));
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(24);
});
