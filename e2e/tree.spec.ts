import { test, expect, type Page } from '@playwright/test';
import { rest, violations } from './accessibility';

async function inspect(page: Page, part?: string) {
  await rest(page);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect((await violations(page, part)).map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
}
async function open(page: Page) {
  await page.goto('/#tree');
  const tree = page.locator('[data-autoid="components-tree-library"]');
  await expect(tree.getByRole('treeitem', { name: /Nhân sự/ })).toBeVisible();
  return tree;
}

test('a document opens from the keyboard, and a row has a menu', async ({ page }) => {
  const tree = await open(page);
  await tree.getByRole('treeitem', { name: /Nhân sự/ }).focus();
  for (const key of ['ArrowRight', 'End', 'Enter']) await page.keyboard.press(key);
  const guide = tree.getByRole('treeitem', { name: /Hướng dẫn chung/ });
  await expect(guide).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('Đang mở Hướng dẫn chung.pdf')).toBeVisible();
  await expect(tree.getByRole('treeitem', { name: /Quy định/ })).toBeVisible();

  await page.keyboard.press('Shift+F10');
  await expect(page.getByRole('menuitem', { name: 'Xoá' })).toBeDisabled();
  // The open menu is inside its row, but not a part of the row's label.
  await inspect(page, '[role="menu"]');
  await page.keyboard.press('Escape');
  await expect(guide).toBeFocused();
  await inspect(page);
});

test('a search asks the server, and a link inside the page finds its item', async ({ page }) => {
  const tree = await open(page);
  await page.getByRole('textbox', { name: 'Tìm tài liệu' }).fill('nghi phep');
  await expect(tree.getByRole('treeitem', { name: /Đơn nghỉ phép/ })).toBeVisible();
  await expect(tree.getByRole('treeitem', { name: /Kinh doanh/ })).toHaveCount(0);
  await inspect(page);
  await page.getByRole('textbox', { name: 'Tìm tài liệu' }).fill('khong co');
  await expect(tree.getByRole('status')).toContainText('khong co');
  await page.getByRole('button', { name: 'Đi tới đơn nghỉ phép' }).click();
  await expect(tree.getByRole('treeitem', { name: /Đơn nghỉ phép/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(tree.getByRole('treeitem', { name: /Kinh doanh/ })).toBeVisible();
});

test('actions appear for selected items', async ({ page }) => {
  const tree = await open(page);
  await page.getByRole('switch', { name: 'Chọn nhiều' }).click();
  await tree.getByRole('checkbox', { name: /Nhân sự/ }).check();
  await tree.getByRole('checkbox', { name: /Hướng dẫn chung/ }).check();
  await inspect(page);
  await tree.getByRole('button', { name: 'Tải xuống' }).click();
  await expect(page.getByText('Tải Nhân sự, Hướng dẫn chung.pdf')).toBeVisible();
});
