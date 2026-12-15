import { expect, test } from '@playwright/test';

test('route changes detach open menus, clock dialogs and help overlays', async ({ page }) => {
  const failures: string[] = [];
  page.on('pageerror', (error) => failures.push(error.message));
  await page.goto('/#button');
  const button = page.getByRole('button', { name: /Tùy chọn/ });
  await expect(button).toBeVisible();
  const original = await page.evaluate(() => performance.timeOrigin);
  const stage = page.locator('.stage');
  for (let index = 0; index < 4; index++) {
    await button.press('Enter');
    await expect(page.getByRole('menu')).toHaveCount(1);
    await page.goto('/#time');
    await stage.getByRole('textbox', { name: 'Giờ hẹn' }).press('Alt+ArrowDown');
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.locator('[role=menu]')).toHaveCount(0);
    await page.goto('/#label');
    await stage.getByRole('button', { name: /Thông tin/ }).focus();
    await expect(page.getByRole('tooltip')).toBeVisible();
    await expect(page.locator('[role=dialog]')).toHaveCount(0);
    await page.goto('/#button');
    await expect(button).toBeVisible();
    await expect(page.locator('[role=tooltip], [role=dialog], [role=menu], :popover-open')).toHaveCount(0);
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.body).overflowY))
      .not.toBe('hidden');
  }
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(original);
  await button.press('Enter');
  await expect(page.getByRole('menuitem', { name: 'Lưu bản nháp' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
  expect(failures).toEqual([]);
});
