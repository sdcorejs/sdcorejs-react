import { expect, test, type Page } from '@playwright/test';
import { violations } from './accessibility.js';

async function open(page: Page, route: string) {
  await page.goto('/#' + route);
  const content = page.locator('.docs');
  await expect(content.locator('h2').first()).toBeVisible();
  return content.locator('.stage-inner');
}
const inspector = (page: Page) => page.getByRole('complementary', { name: 'AutoId Inspector' });
const openInspector = async (page: Page) => {
  await page.getByRole('button', { name: 'Mở AutoId Inspector' }).click();
  await expect(inspector(page)).toBeFocused();
};

test('pages about access are accessible and fit the screen in both themes', async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  for (const mode of ['light', 'dark']) {
    if (mode === 'dark') {
      // The open inspector covers the button.
      await open(page, 'icon');
      await page.getByRole('button', { name: 'Chế độ tối' }).click();
    }
    for (const route of ['icon', 'permission', 'auth', 'keycloak', 'view-tabs', 'autoid-inspector']) {
      const stage = await open(page, route);
      if (route === 'permission') await expect(stage.getByRole('button', { name: 'Sửa đơn' })).toBeVisible();
      if (route === 'view-tabs') await expect(stage.getByRole('tab', { name: /Tất cả/ })).toContainText('57');
      if (route === 'autoid-inspector') await openInspector(page);
      await expect(page.locator('.sd-glyph--unknown')).toHaveCount(0);
      expect(await violations(page), mode + ' ' + route).toEqual([]);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        mode + ' ' + route,
      ).toBeLessThanOrEqual(0);
    }
  }
  expect(errors).toEqual([]);
});

test('permissions follow the user and a guard refuses a page', async ({ page }) => {
  const stage = await open(page, 'permission');
  await expect(stage.getByRole('button', { name: 'Sửa đơn' })).toBeVisible();
  await expect(stage.getByRole('button', { name: 'Xóa đơn' })).toHaveCount(0);
  await page.getByText('Mở trang báo cáo').click();
  await expect(stage.getByText('Trang báo cáo chỉ dành cho quản lý.')).toBeVisible();
  await expect(page.locator('.sd-notify', { hasText: 'Bạn không có quyền xem báo cáo' })).toBeVisible();
  await page.getByRole('button', { name: 'Quản lý', exact: true }).click();
  await expect(stage.getByText('Báo cáo tháng 12: 1.284 đơn.')).toBeVisible();
  await expect(stage.getByRole('button', { name: 'Xóa đơn' })).toBeVisible();
});

test('the page follows the signed-in user', async ({ page }) => {
  const stage = await open(page, 'auth');
  await stage.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(stage.getByText('Xin chào Lê Thu Cúc')).toBeVisible();
  await stage.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(stage.getByRole('button', { name: 'Đăng nhập' })).toBeVisible();
});

test('view tabs save a view of the user in the browser, rename and delete it', async ({ page }) => {
  let stage = await open(page, 'view-tabs');
  const tab = (name: RegExp) => stage.getByRole('tab', { name });
  const feedback = page.locator('.feedback');
  await expect(tab(/Chờ xử lý/)).toHaveAttribute('aria-selected', 'true');
  await expect(tab(/Chờ xử lý/)).toContainText('15');
  await expect(feedback).toContainText('onSdChange: Chờ xử lý');
  await expect(stage.getByRole('tabpanel', { name: /Chờ xử lý/ })).toBeVisible();
  await tab(/Đang giao/).click();
  await expect(stage.getByRole('table').getByText('Đang giao').first()).toBeVisible();
  await stage.getByRole('combobox', { name: 'Trạng thái' }).first().click();
  await page.locator('.ant-select-item-option', { hasText: 'Hoàn tất' }).first().click();
  await page.keyboard.press('Escape');
  await expect(stage.getByText('Đã sửa bộ lọc')).toBeVisible();
  const saveAs = stage.getByRole('button', { name: 'Lưu thành mới…' });
  if (await saveAs.isVisible()) await saveAs.click();
  else {
    await stage.getByRole('button', { name: /Thao tác/ }).click();
    await page.getByRole('menuitem', { name: 'Lưu thành mới…' }).click();
  }
  const dialog = page.getByRole('dialog', { name: 'Lưu chế độ xem mới' });
  const name = dialog.getByRole('textbox', { name: 'Tên chế độ xem' });
  await expect(name).toBeFocused();
  await name.fill('hoàn tất');
  await name.press('Enter');
  await expect(name).toHaveAccessibleDescription(/đã/i);
  await name.fill('Đang chạy');
  expect(await violations(page)).toEqual([]);
  await name.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(feedback).toContainText('Đã lưu: Đang chạy');
  // It is still there after a reload.
  await page.reload();
  stage = page.locator('.stage-inner');
  await expect(tab(/Chờ xử lý/)).toHaveAttribute('aria-selected', 'true');
  const own = tab(/Đang chạy/);
  if (!(await own.count())) await stage.getByRole('button', { name: /Thêm/ }).click();
  else await own.click();
  if (!(await own.count())) await page.getByRole('menuitemradio', { name: /Đang chạy/ }).click();
  await expect(own).toHaveAttribute('aria-selected', 'true');
  await own.press('F2');
  const field = stage.getByRole('textbox', { name: /tên/i }).first();
  await field.fill('Đang và đã giao');
  await field.press('Enter');
  const renamed = tab(/Đang và đã giao/);
  await expect(renamed).toBeFocused();
  await renamed.press('Delete');
  await page.getByRole('dialog').getByRole('button', { name: 'Xoá chế độ xem' }).click();
  await expect(renamed).toHaveCount(0);
  await expect(tab(/Chờ xử lý/)).toHaveAttribute('aria-selected', 'true');
});

test('the inspector reads a dialog, a list and the page below them', async ({ page }, info) => {
  const stage = await open(page, 'autoid-inspector');
  const phone = info.project.name === 'mobile';
  await openInspector(page);
  const panel = inspector(page);
  await expect(panel).toHaveAttribute('data-element-count', '7');
  await expect(panel).toHaveAttribute('data-duplicate-count', '1');
  await expect(panel).toHaveAttribute('data-missing-count', '1');
  await expect(stage.locator('.sd-input[data-sd-autoid-highlight="missing"]')).toHaveCount(1);
  if (phone) return;
  await stage.getByRole('button', { name: 'Địa chỉ' }).click();
  const dialog = page.getByRole('dialog', { name: 'Địa chỉ giao hàng' });
  await expect(dialog).toBeVisible();
  await expect(panel).toHaveAttribute('data-element-count', '9');
  // The dialog keeps the focus inside itself, but the inspector is not a part of the page.
  const search = panel.getByRole('textbox');
  await search.fill('đường');
  await expect(search).toBeFocused();
  await expect(panel.locator('.sd-autoid-inspector__row')).toHaveCount(1);
  await panel.getByRole('button', { name: 'Thêm bước' }).click();
  await expect(panel).toHaveAttribute('data-step-count', '1');
  await expect(dialog).toBeVisible();
  // Escape closes the inspector first.
  await search.press('Escape');
  await expect(panel).toBeHidden();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  // A list stays open while its screen is added.
  await openInspector(page);
  await stage.getByRole('combobox', { name: 'Thành phố' }).click();
  const option = page.locator('.ant-select-item-option', { hasText: 'Đà Nẵng' });
  await expect(option).toBeVisible();
  await panel.getByRole('button', { name: 'Thêm bước' }).click();
  await expect(panel).toHaveAttribute('data-step-count', '2');
  await expect(option).toBeVisible();
});

test('the inspector finds the row of an element without using it', async ({ page }) => {
  const stage = await open(page, 'autoid-inspector');
  await openInspector(page);
  const panel = inspector(page);
  await panel.getByRole('button', { name: 'Chọn trên trang' }).click();
  await stage.getByRole('button', { name: 'Địa chỉ' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(panel.locator('[data-selected] button').first()).toBeFocused();
  await expect(panel.locator('[data-selected]')).toContainText('components-button-customer-address');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(page.getByRole('button', { name: 'Mở AutoId Inspector' })).toBeFocused();
});
