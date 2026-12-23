import { expect, test, type Page } from '@playwright/test';
import { violations } from './accessibility.js';

async function open(page: Page) {
  await page.goto('/#tab-router');
  const stage = page.locator('.docs .stage-inner');
  await expect(stage.getByRole('tabpanel')).toBeVisible();
  return {
    stage,
    tab: (name: string) => stage.getByRole('tab', { name: new RegExp('^' + name) }),
    order: (id: string) => stage.getByRole('button', { name: id, exact: true }).click(),
    list: () => stage.getByRole('tab', { name: 'Đơn hàng', exact: true }).click(),
  };
}

test('tabs keep their pages, and close with a question about unsaved changes', async ({ page }) => {
  const { stage, tab, order } = await open(page);
  // One page needs no bar.
  await expect(tab('Đơn hàng')).toBeHidden();
  await stage.getByLabel('Tìm đơn hàng').fill('sông');
  await order('DH-1046');
  await expect(tab('Đơn DH-1046')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.feedback')).toContainText('/orders/DH-1046');
  await stage.getByLabel('Ghi chú giao hàng').fill('Giao trước 9 giờ');
  await expect(tab('Đơn DH-1046')).toHaveAccessibleName('Đơn DH-1046 Chưa lưu');
  await tab('Đơn hàng').click();
  await expect(stage.getByLabel('Tìm đơn hàng')).toHaveValue('sông');
  await tab('Đơn DH-1046').click();
  await expect(stage.getByLabel('Ghi chú giao hàng')).toHaveValue('Giao trước 9 giờ');
  await tab('Đơn hàng').click();
  await tab('Đơn DH-1046').focus();
  await page.keyboard.press('Delete');
  const question = page.getByRole('dialog');
  await expect(question).toContainText('Ghi chú của đơn DH-1046 chưa được lưu.');
  await question.getByRole('button', { name: 'Ở lại' }).click();
  await expect(question).toBeHidden();
  await page.keyboard.press('Delete');
  await question.getByRole('button', { name: 'Lưu và rời' }).click();
  await expect(page.locator('.sd-notify')).toContainText('Đã lưu DH-1046');
  await expect(tab('Đơn DH-1046')).toHaveCount(0);
  // The bar is gone, so the focus goes on to the page.
  await expect(stage.getByRole('tabpanel')).toBeFocused();
});

test('a tab keeps the scroll position of its page, also after a move', async ({ page, isMobile }) => {
  const { stage, tab, order } = await open(page);
  await page.setViewportSize({ width: isMobile ? 390 : 1280, height: 700 });
  await stage.locator('.tabs-demo').evaluate((el) => (el.style.height = '260px'));
  await order('DH-1042');
  await tab('Đơn hàng').click();
  const pane = stage.getByRole('tabpanel', { name: 'Đơn hàng' });
  await pane.evaluate((el) => (el.scrollTop = 90));
  await tab('Đơn DH-1042').click();
  await expect(pane).toBeHidden();
  if (!isMobile) {
    const [from, to] = await Promise.all([tab('Đơn hàng').boundingBox(), tab('Đơn DH-1042').boundingBox()]);
    await page.mouse.move(from!.x + 60, from!.y + 15);
    await page.mouse.down();
    await page.mouse.move(from!.x + 80, from!.y + 15, { steps: 3 });
    await page.mouse.move(to!.x + to!.width - 20, to!.y + 15, { steps: 8 });
    await page.mouse.up();
    await expect(stage.getByRole('tab')).toHaveText(['Đơn DH-1042', 'Đơn hàng']);
    await expect(tab('Đơn DH-1042')).toHaveAttribute('aria-selected', 'true');
  }
  await tab('Đơn hàng').click();
  await expect(pane).toBeVisible();
  expect(await pane.evaluate((el) => el.scrollTop)).toBe(90);
});

test('many tabs scroll in the bar and are listed by a button', async ({ page }) => {
  const { stage, tab, order, list } = await open(page);
  for (let index = 1042; index < 1050; index++) {
    await order('DH-' + index);
    await list();
  }
  await tab('Đơn DH-1049').evaluate((el) => (el as HTMLElement).click());
  const seen = (name: string) =>
    tab(name).evaluate((el) => {
      const item = el.parentElement!.getBoundingClientRect();
      const frame = el.closest('.sd-tab-router__scroller')!.getBoundingClientRect();
      return item.left >= frame.left - 1 && item.right <= frame.right + 1;
    });
  await expect.poll(() => seen('Đơn DH-1049')).toBe(true);
  const more = stage.getByRole('button', { name: '9 Danh sách tab' });
  await more.click();
  const rows = page.getByRole('dialog', { name: '9 tab đang mở' });
  await expect(rows.getByRole('listitem')).toHaveCount(9);
  await expect(rows.getByRole('button').first()).toBeFocused();
  // The tabs moved below the pointer, so the name of one of them can still be open.
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  expect(await violations(page)).toEqual([]);
  await rows.getByRole('button', { name: 'Đơn hàng', exact: true }).click();
  await expect(tab('Đơn hàng')).toHaveAttribute('aria-selected', 'true');
  await expect(more).toBeFocused();
  await expect.poll(() => seen('Đơn hàng')).toBe(true);
});

test('the menu of a tab opens from the pointer and the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'A phone has no right mouse button.');
  const { stage, tab, order, list } = await open(page);
  await order('DH-1042');
  await list();
  await order('DH-1043');
  const box = (await tab('Đơn DH-1042').boundingBox())!;
  await page.mouse.click(box.x + 50, box.y + 10, { button: 'right' });
  const menu = page.getByRole('menu', { name: 'Đơn DH-1042' });
  await expect(menu.getByRole('menuitem').first()).toBeFocused();
  const place = (await menu.boundingBox())!;
  expect(Math.abs(place.x - box.x - 50)).toBeLessThanOrEqual(1);
  expect(Math.abs(place.y - box.y - 10)).toBeLessThanOrEqual(1);
  expect(await violations(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(tab('Đơn DH-1042')).toBeFocused();
  await page.keyboard.press('Shift+F10');
  expect(Math.round((await menu.boundingBox())!.x - box.x)).toBe(0);
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await expect(tab('Đơn DH-1043')).toHaveCount(0);
  // A page that is alone needs no bar.
  await expect(stage.getByRole('tab')).toHaveCount(0);
  await expect(stage.getByRole('tabpanel', { name: 'Đơn DH-1042' })).toBeVisible();
  await expect(page.locator('.feedback')).toContainText('/orders/DH-1042');
});

test('the page of the tabs is accessible and fits the screen in both themes', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  const { stage, order, list } = await open(page);
  await order('DH-1042');
  await stage.getByLabel('Ghi chú giao hàng').fill('Gọi trước');
  await list();
  for (const mode of ['light', 'dark']) {
    if (mode === 'dark') await page.getByRole('button', { name: 'Chế độ tối' }).click();
    expect(await violations(page), mode).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(
      0,
    );
  }
  await page.getByText('Tên tab trên tiêu đề trình duyệt').click();
  await expect(page).toHaveTitle(/^Đơn hàng – /);
  await page.getByText('Tắt tab', { exact: true }).click();
  await expect(stage.getByRole('tab')).toHaveCount(0);
  await expect(page).not.toHaveTitle(/^Đơn hàng – /);
  expect(errors).toEqual([]);
});
