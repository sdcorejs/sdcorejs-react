import { readFileSync } from 'node:fs';
const metadataCount = JSON.parse(readFileSync('docs/parity/angular-baseline.json', 'utf8')).items.length;
import { test, expect, type Page } from '@playwright/test';
import { rest, violations } from './accessibility';
async function inspect(page: Page) {
  await rest(page);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const found = await violations(page);
  expect(
    found.map((v) => ({
      id: v.id,
      targets: v.nodes.map((n) => n.target),
      issue: v.nodes[0]?.failureSummary,
    })),
  ).toEqual([]);
}
test('command button, live source, keyboard and busy states', async ({ page }) => {
  await page.goto('/#button');
  const button = page.getByRole('button', { name: 'Lưu thay đổi' });
  await expect(button).toBeVisible();
  await page.getByRole('button', { name: 'Đặt lại' }).focus();
  await page.keyboard.press('Tab');
  await expect(button).toBeFocused();
  await expect.poll(() => button.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toHaveText('onClick × 1');
  await page.getByRole('switch', { name: 'loading' }).check();
  await expect(button).toHaveAttribute('aria-busy', 'true');
  await button.dispatchEvent('click');
  await expect(page.getByRole('status')).toHaveText('onClick × 1');
  await page.getByRole('button', { name: 'Mã nguồn' }).click();
  await expect(page.locator('.playground pre')).toContainText('loading');
  await page.getByRole('button', { name: 'Đặt lại' }).click();
  await page.getByRole('switch', { name: 'disabled' }).check();
  await expect(button).toBeDisabled();
  await page.getByRole('switch', { name: 'disabled' }).uncheck();
  await inspect(page);
  await page.getByRole('button', { name: 'Chế độ tối' }).click();
  await expect(page.locator('main>.sd-core')).toHaveAttribute('data-sd-theme', 'dark');
  await inspect(page);
});
test('a split button shows its whole label, runs the command and opens a menu', async ({ page }) => {
  await page.goto('/#button');
  const section = page.locator('section').filter({ hasText: 'Lệnh chính và menu' });
  const result = page.locator('section').filter({ hasText: 'Menu thao tác' }).locator('.example');
  await section.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  const cut = await section
    .locator('.sd-button__label')
    .evaluateAll((labels) => labels.filter((label) => label.scrollWidth > label.clientWidth).length);
  expect(cut).toBe(0);
  await section.getByRole('button', { name: 'Lưu đơn', exact: true }).first().click();
  await expect(result).toContainText('Đã lưu đơn');
  const arrow = section.getByRole('button', { name: 'Mở menu của Lưu đơn' }).first();
  await arrow.focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitem', { name: 'Lưu và tạo đơn mới' })).toBeFocused();
  await inspect(page);
  await page.keyboard.press('Escape');
  await expect(arrow).toBeFocused();
  await arrow.click();
  await page.getByRole('menuitem', { name: 'Lưu và in' }).click();
  await expect(result).toContainText('Đã lưu và in');
});
test('input validation, clear, parent events and runtime language', async ({ page }) => {
  await page.goto('/#input');
  const box = page.getByRole('textbox', { name: /Tên khách hàng/ });
  await box.focus();
  await page.getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(box).toHaveValue('');
  await expect(page.getByRole('status')).toHaveText('onCleared · null');
  await page.getByRole('switch', { name: 'required' }).check();
  await expect(page.getByRole('alert')).toHaveText('Vui lòng nhập thông tin');
  await page.getByLabel('Ngôn ngữ ví dụ').selectOption('en');
  await expect(page.getByRole('alert')).toHaveText('Please enter information');
  await inspect(page);
  await box.fill('  Mai  ');
  await box.blur();
  await expect(box).toHaveValue('Mai');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('switch', { name: 'readonly' }).check();
  await expect(box).not.toBeEditable();
  await page.getByRole('button', { name: 'Chế độ tối' }).click();
  await inspect(page);
});
test('input attributes normalize lengths and allow Enter to keep or release focus', async ({ page }) => {
  await page.goto('/#input');
  const box = page.getByRole('textbox', { name: /Tên khách hàng/ });
  await expect(box).toHaveAttribute('data-minlength', '3');
  await expect(box).toHaveAttribute('data-maxlength', '50');
  await box.fill('  An  ');
  await box.press('Enter');
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('An');
  await expect(page.getByRole('alert')).toContainText('3');
  await page.getByRole('switch', { name: 'blurOnEnter' }).check();
  await box.fill('  Anh  ');
  await box.press('Enter');
  await expect(box).not.toBeFocused();
  await expect(box).toHaveValue('Anh');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText('onSdBlur · "Anh"');
});

test('input ref transfers focus to the editor and clears once from a custom action', async ({ page }) => {
  await page.goto('/#input');
  const box = page.getByRole('textbox', { name: /Tên khách hàng/ });
  await page.getByRole('button', { name: 'focus()', exact: true }).click();
  await expect(box).toBeFocused();
  const clear = page.getByRole('button', { name: 'clear()', exact: true });
  await clear.click();
  await expect(box).toHaveValue('');
  await expect(page.getByRole('status')).toHaveText('onCleared · null');
  await expect(clear).toBeFocused();
  await clear.click();
  await expect(box).toHaveValue('');
  await expect(clear).toBeFocused();
});

test('search, navigation and public prop tables', async ({ page, isMobile }) => {
  await page.goto('/#start');
  if (isMobile) await page.getByRole('button', { name: 'Danh mục' }).click();
  const search = page.getByRole('searchbox', { name: 'Tìm kiếm tài liệu' });
  await search.fill('SdInput');
  await search.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('SdInput');
  await expect(page.getByRole('cell', { name: 'onCleared', exact: true })).toBeVisible();
  await page.goto('/#parity');
  await page.getByRole('searchbox', { name: 'Tìm API' }).fill('SdButton');
  await expect(page.getByRole('link', { name: 'SdButton', exact: true }).last()).toBeVisible();
  await expect(page.getByRole('status')).toContainText(String(metadataCount));
});

test('controlled checkbox, radio, switch and segmented keyboard selection', async ({ page }) => {
  for (const [path, role, label, next] of [
    ['checkbox', 'checkbox', 'Nhận bản tin', 'true'],
    ['switch', 'switch', 'Thông báo', 'false'],
    ['radio', 'radio', 'SMS', '1'],
    ['segmented', 'radio', 'Tháng', '"month"'],
  ] as const) {
    await page.goto('/#' + path);
    const control = page.getByRole(role, { name: label, exact: true });
    await control.focus();
    await control.press('Space');
    await expect(page.locator('.feedback')).toContainText('model = ' + next + ' · onModelChange × 1');
    await inspect(page);
    await page.getByRole('switch', { name: 'disabled', exact: true }).check();
    await expect(control).toBeDisabled();
  }
});

test('radio accepts false and zero, labels required errors and restores inline selection', async ({
  page,
  isMobile,
}) => {
  await page.goto('/#radio');
  const section = page.getByRole('region', { name: 'Lịch nhận tin' });
  const group = section.getByRole('radiogroup', { name: 'Tần suất' });
  const status = section.getByRole('status');
  const first = section.getByRole('radio', { name: 'Ngay khi có tin' });
  const off = section.getByRole('radio', { name: 'Tạm dừng' });
  await expect(group).toHaveAttribute('data-autoid', 'forms-radio-frequency');
  await expect(group).toHaveAttribute('aria-required', 'true');
  await section.getByRole('button', { name: 'Kiểm tra', exact: true }).click();
  const error = section.getByRole('alert');
  await expect(error).toBeVisible();
  await expect(group).toHaveAccessibleDescription(await error.innerText());
  await inspect(page);
  const label = section.getByText('Ngay khi có tin', { exact: true });
  if (isMobile) await label.tap();
  else await label.click();
  await expect(first).toBeChecked();
  await expect(error).toHaveCount(0);
  await expect(status).toHaveText('Ngay khi có tin · model = 0 · onSdChange × 1');
  await first.press('ArrowDown');
  await expect(off).toBeChecked();
  await expect(group).toHaveAttribute('data-value', 'false');
  await expect(group).toHaveAttribute('data-empty', 'false');
  await expect(status).toHaveText('Tạm dừng · model = false · onSdChange × 2');
  const lock = section.getByRole('switch', { name: 'Khóa lựa chọn' });
  await lock.check();
  await expect(group).toHaveCount(0);
  await expect(section.getByText('Tạm dừng', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Chế độ tối' }).click();
  await inspect(page);
  await lock.uncheck();
  await expect(off).toBeChecked();
  await section.getByRole('button', { name: 'Chọn lại' }).click();
  await expect(off).not.toBeChecked();
  await expect(group).toHaveAttribute('aria-invalid', 'false');
  await expect(status).toHaveText('Chưa chọn · model = null · onSdChange × 0');
  await inspect(page);
});

test('form snapshots distinguish silent submission errors from touched and reset states', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/#checkbox');
  const section = page.getByRole('region', { name: 'Xác nhận thông tin' });
  const read = section.getByRole('button', { name: 'Đọc trạng thái' });
  async function readState() {
    // Each request represents a distinct user action outside SdButton's 300 ms throttle.
    await page.clock.fastForward(301);
    await read.click();
  }
  const state = section.locator('p').filter({ hasText: 'touched =' });
  await readState();
  await expect(state).toHaveText('Giá trị false · touched = false · invalid = false');
  await section.getByRole('button', { name: 'Kiểm tra', exact: true }).click();
  await expect(state).toHaveCount(0);
  await readState();
  await expect(state).toHaveText('Giá trị false · touched = true · invalid = true');
  await section.locator('.sd-checkbox__text').click();
  await expect(state).toHaveCount(0);
  await readState();
  await expect(state).toHaveText('Giá trị true · touched = true · invalid = false');
  await inspect(page);
  await section.getByRole('button', { name: 'Đặt lại xác nhận' }).click();
  await readState();
  await expect(state).toHaveText('Giá trị false · touched = false · invalid = false');
});

test('checkbox sizes retain errors, values and touch targets', async ({ page, isMobile }) => {
  await page.goto('/#checkbox');
  const area = page.getByRole('region', { name: 'Xác nhận thông tin' });
  const input = area.getByRole('checkbox', { name: 'Tôi đã kiểm tra thông tin' });
  const label = area.locator('.sd-checkbox__text');
  const box = area.locator('.sd-checkbox__box');
  const target = area.locator('.sd-checkbox__control');
  const status = area.getByRole('status');
  await expect(input).toHaveAttribute('data-autoid', 'forms-checkbox-confirm');
  await expect(input).toHaveAttribute('data-empty', 'false');
  await expect(area.getByRole('alert')).toHaveCount(0);
  await area.getByRole('button', { name: 'Kiểm tra', exact: true }).click();
  await expect(input).toHaveAccessibleDescription('Vui lòng xác nhận thông tin.');
  await inspect(page);
  for (const [name, width, radius, gap, height] of [
    ['Nhỏ', 14, 4, 8, 28],
    ['Vừa', 16, 4, 8, 36],
    ['Lớn', 20, 4, 8, 44],
  ] as const) {
    await area.getByRole('radio', { name, exact: true }).click();
    await expect(box).toHaveCSS('width', width + 'px');
    await expect(box).toHaveCSS('height', width + 'px');
    await expect(box).toHaveCSS('border-top-left-radius', radius + 'px');
    await expect(label).toHaveCSS('padding-inline-start', gap + 'px');
    await expect(target).toHaveCSS('min-height', Math.max(height, isMobile ? 44 : 0) + 'px');
    await expect(input).toHaveAccessibleDescription('Vui lòng xác nhận thông tin.');
    await expect(status).toHaveText('model = false · onSdChange × 0');
  }
  if (isMobile) await label.tap();
  else await label.click();
  await expect(input).toBeChecked();
  await expect(box).toHaveCSS('background-color', 'rgb(15, 107, 66)');
  await expect(area.getByRole('alert')).toHaveCount(0);
  await area.getByRole('radio', { name: 'Nhỏ' }).click();
  await expect(input).toHaveAttribute('data-value', 'true');
  await expect(status).toHaveText('model = true · onSdChange × 1');
  await input.press('Space');
  await expect(input).not.toBeChecked();
  await expect(status).toHaveText('model = false · onSdChange × 2');
  await expect(area.getByRole('alert')).toBeVisible();
  await area.getByRole('button', { name: 'Đặt lại xác nhận' }).click();
  await expect(area.getByRole('alert')).toHaveCount(0);
  await expect(status).toHaveText('model = false · onSdChange × 0');
  await inspect(page);
});

test('selection preserves zero, text and color editors expose their values', async ({ page }) => {
  for (const path of ['select', 'autocomplete']) {
    await page.goto('/#' + path);
    const input = page.getByRole('combobox', { name: 'Thành phố' });
    await input.click();
    if (path === 'autocomplete') await input.fill('Đà');
    await expect(page.getByRole('listbox', { name: 'Thành phố' })).toBeVisible();
    await inspect(page);
    await page.getByText('Đà Nẵng', { exact: true }).last().click();
    await expect(input).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('.feedback')).toContainText('model = 0');
    await expect(page.locator('.feedback')).toContainText('onModelChange × 1');
    await inspect(page);
  }
  for (const [path, value] of [
    ['textarea', 'Tháng 3'],
    ['input-number', '1234'],
    ['input-color', '#654321'],
  ] as const) {
    await page.goto('/#' + path);
    const input = page.locator('.stage').getByRole('textbox');
    await input.fill(value);
    await input.blur();
    await expect(page.locator('.feedback')).toContainText(value);
    await inspect(page);
  }
});

test('color editor keeps alpha in text and uses the picker only on request', async ({ page, isMobile }) => {
  await page.goto('/#input-color');
  const section = page.getByRole('region', { name: 'Màu nhãn' });
  const box = section.getByRole('textbox', { name: 'Màu nhãn' });
  const swatch = section.getByRole('button', { name: 'Chọn Màu nhãn' });
  const native = section.locator('input[type=color]');
  await expect(box).toHaveValue('#1565C080');
  await expect(native).toHaveValue('#1565c0');
  await expect(native).toHaveAttribute('aria-hidden', 'true');
  await expect(native).toHaveAttribute('tabindex', '-1');
  // The swatch is smaller than its target, so test the points at the edge of the target.
  const reach = (isMobile ? 40 : 32) / 2 - 1;
  expect(
    await swatch.evaluate((el, reach) => {
      el.scrollIntoView({ block: 'center' });
      const { x, y, width, height } = el.getBoundingClientRect();
      const [cx, cy] = [x + width / 2, y + height / 2];
      return [
        [cx - reach, cy],
        [cx + reach, cy],
        [cx, cy - reach],
        [cx, cy + reach],
      ].every(([px, py]) => document.elementFromPoint(px!, py!) === el);
    }, reach),
  ).toBe(true);
  // Keep the OS dialog closed and inspect the click delegated to its native input.
  await native.evaluate((el) =>
    el.addEventListener('click', (e) => {
      e.preventDefault();
      el.setAttribute('data-opens', String(Number(el.getAttribute('data-opens')) + 1));
    }),
  );
  await swatch.press('Enter');
  await expect(native).toHaveAttribute('data-opens', '1');
  await native.evaluate((el) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (!setter) throw new Error('Missing native color setter');
    setter.call(el, '#123456');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(box).toHaveValue('#123456');
  await expect(section.getByRole('status')).toHaveText('model = "#123456" · onSdChange × 1');
  await box.fill('#fff');
  await expect(native).toHaveValue('#ffffff');
  await box.fill('#11223300');
  await expect(swatch).toHaveCSS('background-image', 'none');
  await box.fill('#abcd');
  await expect(section.getByRole('alert')).toHaveText('Mã màu HEX không hợp lệ');
  await expect(swatch).toHaveCSS('background-image', /gradient/);
  await expect(native).toHaveValue('#000000');
  await section.getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(box).toHaveValue('');
  await expect(section.getByRole('status')).toContainText('model = null');
  await expect(section.getByRole('alert')).toHaveCount(0);
  await expect(native).toHaveAttribute('data-opens', '1');
  await page.getByRole('switch', { name: 'disabled' }).check();
  await expect(page.locator('.stage').getByRole('button', { name: 'Chọn Màu chủ đạo' })).toBeDisabled();
  await page.getByRole('button', { name: 'Chế độ tối' }).click();
  await page.getByLabel('Ngôn ngữ ví dụ').selectOption('en');
  await expect(section.getByRole('button', { name: 'Choose Màu nhãn' })).toBeVisible();
  await inspect(page);
});

test('autocomplete waits for IME confirmation before filtering and committing a zero key', async ({
  page,
}) => {
  await page.goto('/#autocomplete');
  const input = page.getByRole('combobox', { name: 'Thành phố' });
  await input.click();
  const browser = await page.context().newCDPSession(page);
  try {
    await browser.send('Input.imeSetComposition', { text: 'Đ', selectionStart: 1, selectionEnd: 1 });
    await expect(input).toHaveValue('Đ');
    await expect(page.getByRole('option', { name: 'Huế' })).toBeVisible();
    await input.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 229, isComposing: true });
    await input.dispatchEvent('keyup', { key: 'Enter', code: 'Enter' });
    await expect(input).toHaveAttribute('aria-expanded', 'true');
    await browser.send('Input.insertText', { text: 'Đà' });
  } finally {
    await browser.detach();
  }
  await expect(input).toHaveValue('Đà');
  const list = page.getByRole('listbox', { name: 'Thành phố' });
  await expect(list.getByRole('option')).toHaveText(['Đà Nẵng']);
  await expect(page.locator('.feedback')).toContainText('onModelChange × 0');
  await input.press('Enter');
  await expect(input).toHaveValue('Đà Nẵng');
  await expect(page.locator('.feedback')).toContainText('model = 0 · onModelChange × 1');
  await inspect(page);
});

test('virtual autocomplete navigates 10,000 products and retains focus at the window boundary', async ({
  page,
}) => {
  await page.goto('/#autocomplete');
  const area = page.getByRole('region', { name: 'Tra cứu sản phẩm' });
  const input = area.getByRole('combobox');
  const list = page.getByRole('listbox', { name: 'Mã sản phẩm' });
  const option = (name: string) => list.getByRole('option', { name });
  const active = async (name: string) => {
    const row = option(name);
    await expect(row).toBeInViewport({ ratio: 0.98 });
    await expect(input).toHaveAttribute('aria-activedescendant', (await row.getAttribute('id'))!);
    await expect(input).toBeFocused();
  };
  await input.click();
  await expect(list).toBeVisible();
  expect(await list.getByRole('option').count()).toBeLessThan(80);
  await expect(list).toHaveCSS('height', '240px');
  await expect(option('Sản phẩm 0000')).toHaveCSS('height', '40px');
  await input.press('ArrowUp');
  await active('Sản phẩm 9999');
  await expect(option('Sản phẩm 0000')).toHaveCount(0);
  await input.press('ArrowDown');
  await active('Sản phẩm 0000');
  await input.press('ArrowDown');
  await active('Sản phẩm 0001');
  await input.press('Enter');
  await expect(area.getByRole('status')).toContainText('onSdChange × 0');
  for (let i = 2; i < 30; i++) await input.press('ArrowDown');
  await active('Sản phẩm 0029');
  await inspect(page);
  await input.press('Enter');
  await expect(input).toHaveValue('Sản phẩm 0029');
  await expect(area.getByRole('status')).toHaveText('model = 29 · onSdChange × 1');
  await input.click();
  await input.fill('9999');
  await expect(list.getByRole('option')).toHaveText(['Sản phẩm 9999']);
  await option('Sản phẩm 9999').click();
  await expect(input).toHaveValue('Sản phẩm 9999');
  await expect(area.getByRole('status')).toHaveText('model = 9999 · onSdChange × 2');
  await inspect(page);
});

test('virtual select steps a closed value and jumps ten rows in the open list', async ({ page }) => {
  await page.goto('/#select');
  const area = page.getByRole('region', { name: 'Tra cứu sản phẩm' });
  const input = area.getByRole('combobox', { name: 'Mã sản phẩm' });
  const status = area.getByRole('status', { name: 'Lựa chọn sản phẩm' });
  await input.focus();
  await input.press('End');
  await expect(status).toHaveText('model = 9999 · onSdChange × 0');
  await expect(input).toHaveAttribute('aria-expanded', 'false');
  await input.press('Home');
  await expect(status).toHaveText('model = 0 · onSdChange × 0');
  await input.click();
  const list = page.getByRole('listbox', { name: 'Mã sản phẩm' });
  await expect(list).toHaveCSS('height', '240px');
  await input.press('PageDown');
  const row = list.getByRole('option', { name: 'Sản phẩm 0010' });
  await expect(row).toBeInViewport({ ratio: 0.98 });
  await expect(input).toHaveAttribute('aria-activedescendant', (await row.getAttribute('id'))!);
  await input.press('End');
  await expect(list.getByRole('option', { name: 'Sản phẩm 9999' })).toBeInViewport({ ratio: 0.98 });
  await expect(list.getByRole('option', { name: 'Sản phẩm 0000' })).toHaveCount(0);
  await inspect(page);
  await input.press('Enter');
  await expect(input).toHaveAttribute('aria-expanded', 'false');
  await expect(input).toBeFocused();
  await expect(status).toHaveText('model = 9999 · onSdChange × 1');
  await expect(area.getByTitle('Sản phẩm 9999', { exact: true })).toBeVisible();
  await input.click();
  await input.fill('0123');
  const match = list.getByRole('option', { name: 'Sản phẩm 0123' });
  await expect(match).toBeInViewport();
  await expect(input).toHaveAttribute('aria-activedescendant', (await match.getAttribute('id'))!);
  await input.press('Enter');
  await expect(status).toHaveText('model = 123 · onSdChange × 2');
});

test('virtual multi-select keeps a bounded list and commits only the final group on Escape', async ({
  page,
}) => {
  await page.goto('/#select');
  const area = page.getByRole('region', { name: 'Tra cứu sản phẩm' });
  const input = area.getByRole('combobox', { name: 'Sản phẩm trong đơn' });
  const status = area.getByRole('status', { name: 'Số sản phẩm' });
  await input.click();
  const list = page.getByRole('listbox', { name: 'Sản phẩm trong đơn' });
  await expect(list).toHaveAttribute('aria-multiselectable', 'true');
  await input.press('Control+a');
  await expect(status).toHaveText('Đã chọn 9999 · onSdChange × 0');
  expect(await list.getByRole('option').count()).toBeLessThan(80);
  await input.press('Control+a');
  await expect(status).toHaveText('Đã chọn 0 · onSdChange × 0');
  await input.press('Home');
  await input.press('Enter');
  await input.press('End');
  await list.getByRole('option', { name: 'Sản phẩm 9999' }).click();
  await expect(status).toHaveText('Đã chọn 2 · onSdChange × 0');
  await expect(input).toBeFocused();
  await inspect(page);
  await input.press('Escape');
  await expect(input).toHaveAttribute('aria-expanded', 'false');
  await expect(status).toHaveText('Đã chọn 2 · onSdChange × 1');
  await expect(area.getByTitle('Sản phẩm 0000, Sản phẩm 9999', { exact: true })).toBeVisible();
  await inspect(page);
});

for (const path of ['select', 'autocomplete']) {
  test(
    'inline ' + path + ' preserves the visible label and restores focus without reopening',
    async ({ page }) => {
      await page.goto('/#' + path);
      const area = page.getByRole('region', { name: 'Cập nhật nơi nhận' });
      const edit = area.getByRole('button', { name: 'Chỉnh sửa Nơi nhận' });
      const editor = area.getByRole('combobox', { name: 'Nơi nhận' });
      const status = area.getByRole('status');
      const panel = page.getByRole('listbox', { name: 'Nơi nhận' });
      await expect(edit).toHaveAccessibleDescription('Hà Nội');
      await edit.focus();
      await edit.press('Enter');
      await expect(editor).toBeFocused();
      await expect(panel).toBeVisible();
      const popup = page.locator('.sd-selection__popup').filter({ has: panel });
      await expect(popup).toHaveCSS('min-width', '200px');
      await expect.poll(async () => (await popup.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(200);
      await expect(edit).toHaveAccessibleDescription('Hà Nội');
      await expect(area.locator('.sd-selection__view')).toHaveText('Hà Nội');
      await expect(area.locator('.sd-selection__view')).toBeVisible();
      if (path === 'autocomplete') {
        await editor.fill('Đà');
        await expect(area.locator('.sd-selection__query')).toHaveText('Đà');
        await expect(area.locator('.sd-selection__query')).toBeVisible();
        await expect(editor).toHaveValue('Đà');
        await expect(edit).toHaveAccessibleDescription('Hà Nội');
      }
      await page.keyboard.press('Escape');
      await expect(edit).toBeFocused();
      await expect(panel).toBeHidden();
      await expect(status).toHaveText('model = 1 · onSdChange × 0');
      await edit.click();
      await expect(editor).toBeFocused();
      // The portalled list may mount several frames before its entrance animation starts.
      await expect(panel).toBeVisible();
      await expect(popup).toHaveCSS('opacity', '1');
      await inspect(page);
      await panel.getByRole('option', { name: 'Đà Nẵng' }).click();
      await expect(edit).toBeFocused();
      await expect(edit).toHaveAccessibleDescription('Đà Nẵng');
      await expect(status).toHaveText('model = 0 · onSdChange × 1');
      await area.getByRole('button', { name: 'Xóa' }).click();
      await expect(edit).toBeFocused();
      await expect(edit).toHaveAttribute('aria-expanded', 'false');
      await expect(editor).toHaveCount(0);
      await expect(status).toHaveText('model = null · onSdChange × 2');
      if (path === 'autocomplete') {
        await edit.click();
        await editor.fill('Huế');
        await expect(panel.getByRole('option', { name: 'Huế' })).toBeVisible();
        await page.keyboard.press('Tab');
        await expect(panel).toBeHidden();
        await expect(edit).not.toBeFocused();
        await expect(status).toHaveText('model = null · onSdChange × 2');
      }
      await inspect(page);
    },
  );
}

test('remote selection keeps a resolved label after close without reporting a model edit', async ({
  page,
}) => {
  await page.goto('/#select');
  const area = page.getByRole('region', { name: 'Tra cứu kho' });
  const editor = area.getByRole('combobox', { name: 'Kho xuất hàng' });
  await editor.click();
  await expect(page.getByRole('option', { name: 'Kho phía Bắc' })).toBeVisible();
  const footer = page.getByRole('button', { name: 'Xem danh sách kho' });
  await expect(footer).toBeVisible();
  await inspect(page);
  await editor.press('Escape');
  await expect(editor).toHaveAttribute('aria-expanded', 'false');
  await expect(footer).toBeHidden();
  await expect(page.getByRole('listbox', { name: 'Kho xuất hàng' })).toBeHidden();
  const label = area.getByTitle('Kho phía Bắc', { exact: true });
  await expect(label).toBeVisible();
  await expect(label).toHaveText('Kho phía Bắc');
  await expect(area.getByRole('status')).toHaveText('model = 0 · onSdChange × 0');
  await inspect(page);
  await page.goto('/#autocomplete');
  await expect(page.getByRole('heading', { name: 'SdAutocomplete', exact: true })).toBeVisible();
  await editor.click();
  await editor.fill('Nam');
  await page.getByRole('option', { name: 'Kho phía Nam' }).click();
  await expect(editor).toHaveValue('Kho phía Nam');
  await expect(area.getByRole('status')).toHaveText('model = 1 · onSdChange × 1');
  await editor.press('Tab');
  await expect(page.getByRole('listbox', { name: 'Kho xuất hàng' })).toBeHidden();
  await expect(editor).toHaveValue('Kho phía Nam');
  await inspect(page);
});

test('selection form validates zero, clear and reset with linked errors', async ({ page }) => {
  for (const path of ['select', 'autocomplete']) {
    await page.goto('/#' + path);
    await expect(
      page.getByRole('heading', { name: path === 'select' ? 'SdSelect' : 'SdAutocomplete', exact: true }),
    ).toBeVisible();
    const area = page.getByRole('region', { name: 'Kiểm tra tuyến giao hàng' });
    const input = area.getByRole('combobox', { name: 'Điểm giao hàng' });
    const check = area.getByRole('button', { name: 'Kiểm tra tuyến', exact: true });
    const reset = area.getByRole('button', { name: 'Đặt lại tuyến' });
    await check.click();
    const expected = 'Mã điểm đến trong biểu mẫu = ' + (path === 'select' ? '[0]' : '0');
    await expect(area.getByRole('status')).toHaveText(expected);
    await area.getByRole('button', { name: 'Xóa', exact: true }).click();
    await check.click();
    await expect(input).toHaveAccessibleDescription('Hãy chọn điểm giao hàng.');
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await input.click();
    await page.getByRole('option', { name: 'Huế', exact: true }).click();
    if (path === 'select') await input.press('Escape');
    await expect(input).toHaveAccessibleDescription('Hôm nay chưa có chuyến đến Huế.');
    await expect(area.getByRole('status')).toBeEmpty();
    await inspect(page);
    await reset.click();
    await expect(area.getByRole('alert')).toHaveCount(0);
    await expect(input).toHaveAccessibleDescription('Chọn Huế để thử một tuyến tạm ngừng.');
    await check.click();
    await expect(area.getByRole('status')).toHaveText(expected);
  }
});

test('Tab retries a failed warehouse search without clearing text or committing a selection', async ({
  page,
}) => {
  for (const path of ['select', 'autocomplete']) {
    await page.goto('/#' + path);
    await expect(
      page.getByRole('heading', { name: path === 'select' ? 'SdSelect' : 'SdAutocomplete', exact: true }),
    ).toBeVisible();
    const area = page.getByRole('region', { name: 'Tra cứu kho' });
    await area.getByRole('button', { name: 'Giả lập lỗi tìm kho' }).click();
    const editor = area.getByRole('combobox', { name: 'Kho xuất hàng' });
    await editor.click();
    await editor.fill('Nam');
    const retry = page.getByRole('button', { name: 'Thử lại', exact: true });
    await expect(retry).toBeVisible();
    await editor.press('Tab');
    await expect(retry).toBeFocused();
    await expect(editor).toHaveValue('Nam');
    await expect(editor).toHaveAttribute('aria-expanded', 'true');
    await inspect(page);
    await retry.press('Enter');
    await expect(page.getByRole('option', { name: 'Kho phía Nam' })).toBeVisible();
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue('Nam');
    await expect(area.getByRole('status')).toHaveText(
      'model = ' + (path === 'select' ? '0' : 'null') + ' · onSdChange × 0',
    );
    await expect(retry).toBeHidden();
    await inspect(page);
    await editor.press('Escape');
    await expect(editor).toHaveAttribute('aria-expanded', 'false');
  }
});

test('select footer activates with Tab and Enter, then Escape restores the field', async ({ page }) => {
  await page.goto('/#select');
  const area = page.getByRole('region', { name: 'Tra cứu kho' });
  const editor = area.getByRole('combobox', { name: 'Kho xuất hàng' });
  await editor.click();
  await expect(page.getByRole('option', { name: 'Kho phía Nam' })).toBeVisible();
  const action = page.getByRole('button', { name: 'Xem danh sách kho' });
  await expect(action).toBeVisible();
  await editor.press('Tab');
  await expect(action).toBeFocused();
  await expect(editor).toHaveAttribute('aria-expanded', 'true');
  await action.press('Shift+Tab');
  await expect(editor).toBeFocused();
  await editor.press('Tab');
  await expect(action).toBeFocused();
  await action.press('Enter');
  await expect(area).toContainText('Kho phía Bắc · Kho phía Nam');
  await expect(area.getByRole('status')).toHaveText('model = 0 · onSdChange × 0');
  await expect(action).toBeFocused();
  await inspect(page);
  await action.press('Escape');
  await expect(editor).toBeFocused();
  await expect(editor).toHaveAttribute('aria-expanded', 'false');
  await expect(action).toBeHidden();
});

test('sort, filter and select across pages, then cascade a tree branch', async ({ page }) => {
  await page.goto('/#table');
  const table = page.locator('[data-autoid="components-table-customers"]');
  await expect(table.getByText('Nguyễn Hà')).toBeVisible();
  await table.getByRole('checkbox').nth(1).check();
  await table.getByRole('button', { name: 'Trang sau' }).click();
  await expect(table.getByText('An Bình')).toBeVisible();
  await table.getByRole('checkbox').nth(1).check();
  await expect(page.locator('.feedback').first()).toContainText('2 / 4');
  await table.getByText('Khách hàng', { exact: true }).click();
  await expect(table.getByText('An Bình')).toBeVisible();
  // A text filter applies on Enter or when the field is left, as in Angular.
  const filter = table.getByLabel('Lọc theo Khách hàng');
  await filter.fill('Mai');
  await expect(table.getByText('An Bình')).toBeVisible();
  await filter.press('Enter');
  await expect(table.getByText('An Bình')).toHaveCount(0);
  await expect(table.getByText('Mai Chi')).toBeVisible();
  await inspect(page);
  await filter.fill('');
  await filter.press('Enter');
  await expect(filter).toHaveValue('');
  await expect(table.getByText('An Bình')).toBeVisible();
  await page.goto('/#tree');
  const root = page.getByRole('checkbox', { name: 'Việt Nam' });
  await root.click();
  await expect(page.locator('.feedback')).toContainText('HAN');
  await expect(page.getByRole('checkbox', { name: 'Huế' })).toHaveAttribute('aria-checked', 'true');
  await inspect(page);
});

test('presentation components and selectable cards have accessible previews', async ({ page }) => {
  test.setTimeout(70000);
  for (const path of [
    'avatar',
    'avatar-group',
    'badge',
    'badge-picker',
    'card',
    'card-group',
    'data-state',
    'highlight',
    'inform',
  ]) {
    await test.step(path, async () => {
      await page.goto('/#' + path);
      await expect(page.locator('.display-demo')).toBeVisible();
      if (path === 'card-group') {
        await page.getByRole('radio', { name: 'Tận nhà' }).click();
        await expect(page.locator('.feedback')).toContainText('home');
      }
      if (path === 'inform') {
        await page.getByRole('button', { name: 'Hoàn tác' }).click();
        await expect(page.locator('.feedback')).toContainText('Đã hoàn tác');
      }
      await inspect(page);
    });
  }
});
test('action menu restores focus and runs one keyboard command', async ({ page }) => {
  await page.goto('/#button');
  const button = page.getByRole('button', { name: /Tùy chọn/ });
  await button.focus();
  await button.press('Enter');
  await expect(page.getByRole('menu')).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Lưu bản nháp' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Đã tạo bản sao', { exact: true })).toBeVisible();
  await expect(button).toBeFocused();
  await button.press('Space');
  await inspect(page);
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
});

test('scoped service loading, abort, HTTP error, retry and local result', async ({ page }) => {
  await page.goto('/#services');
  const start = page.getByRole('button', { name: 'Tải khách hàng' });
  const host = page.locator('#service-host');
  const feedback = page.locator('.feedback');
  await start.click();
  await expect(host).toHaveAttribute('aria-busy', 'true');
  await page.getByRole('button', { name: 'Hủy yêu cầu' }).click();
  await expect(feedback).toHaveText('Đã hủy');
  await expect(host).not.toHaveAttribute('aria-busy', 'true');
  await page.getByRole('switch', { name: 'Giả lập lỗi 503' }).check();
  await start.click();
  await expect(feedback).toHaveText('Không thể tải dữ liệu');
  await page.getByRole('switch', { name: 'Giả lập lỗi 503' }).uncheck();
  await page.getByRole('switch', { name: 'Lưu số bản ghi' }).check();
  await start.click();
  await expect(feedback).toContainText('Mai Chi');
  await inspect(page);
  await page.getByRole('button', { name: 'Đặt lại' }).click();
  await expect(feedback).toHaveText('Chưa có yêu cầu');
});

test('operator keyboard choice locks the editor and returns focus after unlocking', async ({ page }) => {
  await page.goto('/#operator');
  const preview = page.locator('.stage');
  const trigger = preview.getByRole('button', { name: /Điều kiện/ });
  const editor = preview.getByRole('textbox');
  await trigger.press('Alt+ArrowDown');
  await page.getByRole('menuitem', { name: 'Trống', exact: true }).click();
  await expect(editor).toBeDisabled();
  await expect(editor).toHaveValue('');
  await expect(trigger).toBeFocused();
  await inspect(page);
  await trigger.click();
  await page.getByRole('menuitem', { name: 'Bằng', exact: true }).click();
  await expect(editor).toBeFocused();
  await editor.fill('ABC');
  await expect(page.locator('.feedback')).toContainText('EQUAL · model = "ABC"');
});

test('inline input conditions keep the menu reachable and restore keyboard editing', async ({ page }) => {
  await page.goto('/#operator');
  await page.getByRole('switch', { name: 'Sửa trực tiếp', exact: true }).check();
  const stage = page.locator('.stage');
  const editor = stage.getByRole('textbox', { name: 'Địa chỉ' });
  const trigger = stage.getByRole('button', { name: /Điều kiện/ });
  await expect(editor).toHaveAttribute('data-autoid', 'forms-input-address');
  await expect(stage.locator('[data-autoid="forms-input-address-operator"]')).toBeVisible();
  await trigger.press('Alt+ArrowDown');
  await page.getByRole('menuitem', { name: 'Trống', exact: true }).click();
  await expect(trigger).toBeFocused();
  await expect(editor).toBeDisabled();
  await expect(editor).toHaveValue('');
  await inspect(page);
  await trigger.press('Enter');
  await page.getByRole('menuitem', { name: 'Không trống', exact: true }).click();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.getByRole('menuitem', { name: 'Bằng', exact: true }).click();
  await expect(editor).toBeFocused();
  await editor.fill('Huế');
  await expect(page.locator('.feedback')).toContainText('EQUAL · model = "Huế"');
});

test('numeric editing keeps the selection, precision and model through paste, IME and Enter', async ({
  page,
}) => {
  await page.goto('/#input-number');
  const section = page.getByRole('region', { name: 'Nhập dự toán' });
  const box = section.getByRole('textbox', { name: 'Dự toán' });
  const result = section.getByRole('status');
  await expect(box).toHaveValue('123.456');
  await box.focus();
  async function paste(text: string, start = 0, end?: number) {
    await box.evaluate(
      (el: HTMLInputElement, selection) => {
        el.setSelectionRange(selection.start, selection.end ?? el.value.length);
        const clipboardData = new DataTransfer();
        clipboardData.setData('text/plain', selection.text);
        el.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }));
      },
      { text, start, end },
    );
  }
  await paste('99', 1, 3);
  await expect(box).toHaveValue('199.456');
  await expect(box).toHaveJSProperty('selectionStart', 3);
  await paste('1,234.567');
  await expect(box).toHaveValue('1.234,56');
  await box.press('End');
  await box.press('7');
  await paste('1.2.3');
  await expect(box).toHaveValue('1.234,56');
  await expect(result).toHaveText('model = 1234.56 · onSdChange × 2');
  await box.dispatchEvent('compositionstart', { data: '' });
  await box.fill('1.234,56á');
  await box.dispatchEvent('compositionend', { data: 'á' });
  await expect(box).toHaveValue('1.234,56');
  await box.press('Enter');
  await expect(box).not.toBeFocused();
  await expect(result).toHaveText('model = 1234.56 · onSdChange × 2');
  await box.selectText();
  await box.pressSequentially('12345,67');
  await expect(box).toHaveValue('12.345,67');
  await expect(result).toContainText('model = 12345.67');
  await inspect(page);
  await page.getByRole('button', { name: 'Chế độ tối' }).click();
  await inspect(page);
});

test('number conditions retain zero, clear only on request and reopen the editor by keyboard', async ({
  page,
}) => {
  await page.goto('/#operator');
  const section = page.getByRole('region', { name: 'Bộ lọc số tiền' });
  const box = section.getByRole('textbox', { name: 'Số tiền' });
  const menu = section.getByRole('button', { name: /Điều kiện/ });
  await expect(box).toHaveValue('0');
  await expect(section.locator('[data-autoid="forms-input-number-amount-operator"]')).toBeVisible();
  await menu.press('Alt+ArrowDown');
  await page.getByRole('menuitem', { name: 'Lớn hơn', exact: true }).click();
  await expect(box).toBeFocused();
  await expect(section.getByRole('status')).toHaveText('GREATER_THAN · model = 0');
  await menu.click();
  await page.getByRole('menuitem', { name: 'Trống', exact: true }).click();
  await expect(menu).toBeFocused();
  await expect(box).toBeDisabled();
  await expect(box).toHaveValue('');
  await expect(section.getByRole('status')).toHaveText('NULL · model = null');
  await inspect(page);
  await menu.press('Enter');
  await page.getByRole('menuitem', { name: 'Bằng', exact: true }).click();
  await expect(box).toBeFocused();
  await box.fill('500');
  await expect(section.getByRole('status')).toHaveText('EQUAL · model = 500');
  await section.getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(box).toBeFocused();
  await expect(section.getByRole('status')).toHaveText('EQUAL · model = null');
  await page.getByRole('switch', { name: 'disabled', exact: true }).check();
  await expect(menu).toBeDisabled();
  await expect(box).toBeDisabled();
});

test('select conditions keep zero, lock an empty field and restore keyboard focus', async ({ page }) => {
  await page.goto('/#operator');
  const region = page.getByRole('region', { name: 'Bộ lọc vùng' });
  const trigger = region.getByRole('button', { name: /Điều kiện/ });
  const editor = region.getByRole('combobox', { name: 'Vùng giao hàng' });
  await trigger.press('Alt+ArrowDown');
  await page.getByRole('menuitem', { name: 'Khác', exact: true }).click();
  await expect(region).toContainText('NOT_EQUAL · model = 0');
  await expect(editor).toBeFocused();
  await trigger.click();
  await page.getByRole('menuitem', { name: 'Trống', exact: true }).click();
  await expect(region).toContainText('NULL · model = null');
  await expect(editor).toBeDisabled();
  await expect(trigger).toBeFocused();
  await inspect(page);
  await trigger.press('Alt+ArrowDown');
  await page.getByRole('menuitem', { name: 'Bằng', exact: true }).click();
  await expect(editor).toBeFocused();
  await editor.press('Enter');
  await page.getByRole('option', { name: 'Ngoại thành' }).click();
  await expect(region).toContainText('EQUAL · model = 1');
  await inspect(page);
});

test('date range conditions clear both endpoints and keep the filter reachable', async ({ page }) => {
  await page.goto('/#operator');
  const area = page.getByRole('region', { name: 'Bộ lọc khoảng ngày' });
  const menu = area.getByRole('button', { name: /Điều kiện/ });
  const inputs = area.getByRole('textbox');
  const group = area.getByRole('group', { name: 'Kỳ báo cáo' });
  await expect(group).toHaveAttribute('data-autoid', 'forms-date-range-period');
  await expect(group).toHaveAttribute('data-empty', 'false');
  await menu.press('Alt+ArrowDown');
  await page.getByRole('menuitem', { name: 'Trống', exact: true }).press('Enter');
  await expect(menu).toBeFocused();
  await expect(inputs.first()).toBeDisabled();
  await expect(inputs.last()).toBeDisabled();
  await expect(group).toHaveAttribute('data-disabled', 'true');
  await expect(area.getByRole('status')).toHaveText('NULL · model = {"from":null,"to":null}');
  await inspect(page);
  await menu.click();
  await page.getByRole('menuitem', { name: 'Trong khoảng', exact: true }).click();
  await expect(inputs.first()).toBeFocused();
  await inputs.first().fill('07032026');
  await page.keyboard.press('Tab');
  await inputs.last().fill('09032026');
  await inputs.last().press('Enter');
  await expect(area.getByRole('status')).toHaveText(
    'BETWEEN · model = {"from":"2026/03/07","to":"2026/03/09"}',
  );
  await inspect(page);
});
test('date conditions keep the menu usable when inline dates are locked and return to the calendar', async ({
  page,
}) => {
  await page.goto('/#operator');
  const area = page.getByRole('region', { name: 'Bộ lọc ngày' });
  const menu = area.getByRole('button', { name: /Điều kiện/ });
  const edit = area.getByRole('button', { name: 'Chỉnh sửa Ngày bàn giao' });
  const clear = area.getByRole('button', { name: 'Xóa' });
  await expect(area.locator('[data-autoid="forms-date-delivery-operator"]')).toBeVisible();
  await menu.press('Alt+ArrowDown');
  await page.getByRole('menuitem', { name: 'Trống', exact: true }).press('Enter');
  await expect(edit).toBeDisabled();
  await expect(menu).toBeFocused();
  await expect(area.getByRole('status')).toHaveText('NULL · model = null');
  await expect(clear).toHaveCount(0);
  await inspect(page);
  await menu.press('Alt+ArrowDown');
  await page.getByRole('menuitem', { name: 'Bằng', exact: true }).press('Enter');
  await expect(edit).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(area.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(edit).toBeFocused();
  await expect(area.getByRole('status')).toHaveText(/^EQUAL · model = "\d{4}\/\d{2}\/\d{2}"$/);
  await clear.press('Enter');
  await expect(area.getByRole('status')).toHaveText('EQUAL · model = null');
  await expect(edit).toBeFocused();
  await inspect(page);
});

test('overlays retain focus on a veto and restore the invoker after close', async ({ page }) => {
  for (const path of ['modal', 'side-drawer']) {
    await page.goto('/#' + path);
    await page.getByRole('switch', { name: 'Chặn lần đóng đầu' }).check();
    const trigger = page.getByRole('button', { name: 'Mở ghi chú' });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Ghi chú' });
    await expect(dialog).toBeVisible();
    const field = dialog.getByRole('textbox', { name: 'Nội dung' });
    await field.fill('Test');
    await field.press('Escape');
    await expect(dialog.getByRole('alert')).toBeVisible();
    await expect(field).toBeFocused();
    await inspect(page);
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(page.locator('.feedback')).toHaveText('onClosed × 1');
    await expect(trigger).toBeFocused();
  }
});

for (const product of [false, true]) {
  const entity = product ? 'sản phẩm' : 'khách hàng';
  const path = product ? 'products' : 'customers';
  test('local record workflow ' + path, async ({ page }) => {
    test.setTimeout(75000);
    await page.goto('/#' + path);
    const demo = page.locator('.record-demo');
    const add = demo.getByRole('button', { name: 'Thêm ' + entity });
    const table = demo.locator('.sd-table');
    const dialog = page.getByRole('dialog');
    const name = dialog.getByRole('textbox', { name: 'Tên ' + entity });
    await expect(table).toBeVisible();
    await table.getByRole('checkbox').nth(1).check();
    await expect(demo.getByText(/Đã chọn 1/)).toBeVisible();
    await demo.getByRole('switch', { name: 'Chỉ xem' }).check();
    await expect(add).toBeDisabled();
    await expect(table.locator('.row-open')).toHaveCount(0);
    await demo.getByRole('switch', { name: 'Chỉ xem' }).uncheck();
    const rows = table.locator('.row-open');
    await expect(rows).not.toHaveCount(0);
    const total = await rows.count();
    const query = demo.getByRole('combobox', { name: 'Tìm theo tên hoặc mã' });
    await query.click();
    await page.getByRole('option', { name: 'Trạng thái' }).click();
    await dialog.getByRole('button', { name: 'Ngừng', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(demo.getByRole('button', { name: 'Trạng thái Ngừng' })).toBeVisible();
    await expect(rows).not.toHaveCount(total);
    await inspect(page);
    await demo.getByRole('button', { name: 'Xoá bộ lọc Trạng thái' }).click();
    await expect(rows).toHaveCount(total);
    await query.fill('xxx');
    await query.press('Enter');
    await expect(rows).toHaveCount(0);
    await expect(demo.getByRole('button', { name: 'Sửa từ khoá xxx' })).toBeVisible();
    await inspect(page);
    await demo.getByRole('button', { name: 'Xoá từ khoá' }).click();
    await expect(query).toBeFocused();
    await expect(rows).toHaveCount(total);
    await demo.getByRole('button', { name: 'Giả lập lỗi' }).click();
    await expect(demo.getByRole('alert')).toBeVisible();
    await demo.getByRole('button', { name: 'Thử lại' }).click();
    await expect(rows).toHaveCount(total);
    await inspect(page);
    await add.click();
    await dialog.getByRole('button', { name: 'Tạo ' + entity }).click();
    await expect(name).toHaveAttribute('aria-invalid', 'true');
    await name.fill('Mẫu 01');
    await dialog.getByRole('textbox', { name: product ? 'Nhóm sản phẩm' : 'Thành phố' }).fill('Miền Trung');
    if (product) await dialog.getByRole('textbox', { name: 'Đơn giá' }).fill('12345');
    await inspect(page);
    await dialog.getByRole('button', { name: 'Tạo ' + entity }).click();
    await expect(dialog).toHaveCount(0);
    await expect(demo.getByText('Đã tạo Mẫu 01')).toBeVisible();
    await table.getByRole('button', { name: 'Mẫu 01' }).click();
    await name.fill('Chưa lưu');
    await name.press('Escape');
    await dialog.getByRole('button', { name: 'Bỏ thay đổi' }).click();
    await expect(dialog).toHaveCount(0);
    await table.getByRole('button', { name: 'Mẫu 01' }).click();
    await name.fill('Mẫu 02');
    await dialog.getByRole('button', { name: 'Lưu thay đổi' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(demo.getByText('Đã cập nhật Mẫu 02')).toBeVisible();
    await table.getByRole('button', { name: 'Mẫu 02' }).click();
    await dialog.getByRole('button', { name: 'Xóa bản ghi' }).click();
    await dialog.getByRole('button', { name: 'Xác nhận xóa' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(table.getByRole('button', { name: 'Mẫu 02' })).toHaveCount(0);
    await expect(demo.getByText('Đã xóa Mẫu 02')).toBeVisible();
  });
}
test('time-only keyboard edits, picker cancellation, focus and range errors', async ({ page }) => {
  await page.goto('/#time');
  const stage = page.locator('.stage');
  const box = stage.getByRole('textbox', { name: 'Giờ hẹn' });
  await box.press('ArrowUp');
  await expect(box).toHaveValue('08:15');
  await box.press('Alt+ArrowDown');
  const dialog = page.getByRole('dialog');
  const hours = dialog.getByRole('listbox', { name: 'Giờ' });
  const minutes = dialog.getByRole('listbox', { name: 'Phút' });
  await expect(hours).toBeFocused();
  await expect(hours.getByRole('option', { selected: true })).toHaveText('08');
  await expect(minutes.getByRole('option')).toHaveText(['00', '15', '30', '45']);
  const confirm = dialog.getByRole('button', { name: 'Xác nhận' });
  await hours.press('ArrowDown');
  await expect(hours.getByRole('option', { selected: true })).toBeInViewport();
  await inspect(page);
  await hours.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('08:15');
  await stage.getByRole('button', { name: /Mở bộ chọn giờ/ }).click();
  await expect(hours.getByRole('option', { selected: true })).toHaveText('08');
  await hours.press('ArrowDown');
  await hours.press('ArrowRight');
  await minutes.press('ArrowDown');
  await confirm.click();
  await expect(box).toHaveValue('09:30');
  await expect(box).toBeFocused();
  await inspect(page);
  await page.goto('/#time-range');
  const from = stage.getByRole('textbox', { name: 'Ca làm việc: Từ' });
  await from.fill('18:00');
  await expect(stage.getByRole('alert')).toContainText('không được sau');
  await inspect(page);
  await from.fill('7:30');
  await expect(from).toHaveValue('07:30');
  await expect(stage.getByRole('alert')).toHaveCount(0);
  await inspect(page);
});
test('label targets, keyboard help and required indication', async ({ page }) => {
  await page.goto('/#label');
  const stage = page.locator('.stage');
  const box = stage.getByRole('textbox', { name: 'Email liên hệ', exact: true });
  await stage.getByText('*', { exact: true }).click();
  await expect(box).toBeFocused();
  await expect(box).toHaveAttribute('required', '');
  await box.press('Shift+Tab');
  const help = stage.getByRole('button', { name: 'Thông tin · Email liên hệ' });
  await expect(help).toBeFocused();
  await expect(page.getByRole('tooltip')).toHaveText('Dùng địa chỉ thư điện tử của công ty.');
  await inspect(page);
  await help.press('Escape');
  await expect(page.getByRole('tooltip')).not.toBeVisible();
  await expect(help).toBeFocused();
  await page.getByRole('switch', { name: 'required' }).uncheck();
  await expect(box).not.toHaveAttribute('required');
  await expect(stage.getByText('*', { exact: true })).toHaveCount(0);
  await page.getByRole('switch', { name: 'helperText' }).uncheck();
  await expect(help).toHaveCount(0);
  await stage.getByText('Email liên hệ', { exact: true }).click();
  await expect(box).toBeFocused();
  await inspect(page);
});
test('configured time zone follows historical changes', async ({ page }) => {
  await page.goto('/#configuration');
  const select = page.getByRole('combobox', { name: 'Múi giờ' });
  const result = page.getByRole('status', { name: 'Giờ tại địa phương' });
  await expect(result).toHaveText('20/05/1960 00:00');
  await select.selectOption('Asia/Bangkok');
  await expect(result).toHaveText('19/05/1960 23:00');
  await select.selectOption('UTC');
  await expect(result).toHaveText('19/05/1960 16:00');
  await inspect(page);
});
test('date editing retains the committed value and rejects blocked days in the picker', async ({ page }) => {
  await page.goto('/#date');
  const stage = page.locator('.stage');
  const date = stage.getByRole('textbox', { name: 'Ngày hẹn' });
  const status = page.getByRole('status');
  await expect(date).toHaveValue('15/08/2026');
  await date.fill('22');
  await expect(date).toHaveValue('22/');
  await expect(status).toContainText('2026/08/15');
  await date.press('Enter');
  await expect(stage.getByRole('alert')).toHaveText('Sai định dạng');
  await date.fill('31022026');
  await expect(stage.getByRole('alert')).toHaveText('Ngày không hợp lệ');
  await inspect(page);
  await date.fill('');
  await date.pressSequentially('14092026');
  await expect(date).toHaveValue('14/09/2026');
  await expect(status).toContainText('2026/09/14');
  await expect(status).toContainText('onModelChange × 1');
  await date.press('Alt+ArrowDown');
  const dialog = page.getByRole('dialog');
  const table = dialog.getByRole('table');
  const cell = (n: number) => table.getByText(String(n), { exact: true });
  await expect(cell(14)).toBeFocused();
  await expect(cell(14)).toHaveAttribute('aria-pressed', 'true');
  await expect(cell(13)).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(cell(13)).toBeFocused();
  await expect(status).toContainText('onModelChange × 1');
  await inspect(page);
  await page.keyboard.press('PageDown');
  await expect(table).toHaveAccessibleName(/^Tháng 10.*2026/);
  await cell(2).click();
  await expect(dialog).toHaveCount(0);
  await expect(date).toBeFocused();
  await expect(date).toHaveValue('02/10/2026');
  await expect(status).toContainText('onModelChange × 2');
  await stage.getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(status).toContainText('model = null');
  await expect(date).toHaveValue('');
  await inspect(page);
});

test('date picker marks available periods, cancels without a write and respects date bounds', async ({
  page,
  isMobile,
}) => {
  await page.goto('/#date');
  const stage = page.locator('.stage');
  const box = stage.getByRole('textbox', { name: 'Ngày hẹn' });
  const toggle = stage.getByRole('button', { name: 'Mở lịch' });
  const panel = page.getByRole('dialog', { name: /Ngày hẹn/ });
  const table = panel.getByRole('table');
  await box.fill('13082026');
  await box.press('Enter');
  await expect(stage.getByRole('alert')).toHaveText('Không thể chọn ngày này');
  await expect(box).toHaveValue('13/08/2026');
  if (isMobile) await toggle.tap();
  else await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(box).toHaveAttribute('aria-controls', (await panel.getAttribute('id'))!);
  await expect(table.getByText('15', { exact: true })).toBeFocused();
  await panel.locator('[data-chip-calendar-period]').click();
  await expect(table.getByText('2026')).toBeFocused();
  await expect(table.getByText('2025')).toHaveAttribute('aria-disabled', 'true');
  await expect(panel.locator('[data-chip-calendar-previous]')).toBeDisabled();
  await expect(panel.locator('[data-chip-calendar-next]')).toBeDisabled();
  await page.keyboard.press('Enter');
  await expect(table.getByRole('button')).toHaveCount(12);
  await page.keyboard.press('Home');
  await page.keyboard.press('Enter');
  await expect(table).toHaveAccessibleName(/^Tháng 1\D.*2026/);
  await expect(panel.locator('[data-chip-calendar-previous]')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('13/08/2026');
  await expect(page.getByRole('status')).toContainText('2026/08/15');
  await box.press('Alt+ArrowDown');
  const last = table.getByText('31', { exact: true });
  if (isMobile) await last.tap();
  else await last.click();
  await expect(box).toHaveValue('31/08/2026');
  await expect(stage.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('onModelChange × 1');
  await inspect(page);
});
test('date picker keeps the inline date readable and restores focus after touch, Escape and clear', async ({
  page,
  isMobile,
}) => {
  await page.goto('/#date');
  const area = page.getByRole('region', { name: 'Lịch bàn giao' });
  const edit = area.getByRole('button', { name: 'Chỉnh sửa Ngày bàn giao' });
  const value = area.getByText('07/03/2026', { exact: true });
  const panel = area.getByRole('dialog');
  await expect(edit).toHaveAccessibleDescription('07/03/2026');
  await expect(edit).toHaveAttribute('data-autoid', 'forms-date-handover');
  await expect(area.getByRole('textbox')).toHaveCount(0);
  await value.scrollIntoViewIfNeeded();
  const bounds = await value.boundingBox();
  expect(bounds).toBeTruthy();
  const x = bounds!.x + bounds!.width / 2;
  const y = bounds!.y + bounds!.height / 2;
  if (isMobile) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await expect(value).toBeVisible();
  const cell = (day: string) => panel.getByRole('table').getByText(day, { exact: true });
  await expect(cell('7')).toBeFocused();
  await expect(edit).toHaveAttribute('aria-controls', (await panel.getAttribute('id'))!);
  await inspect(page);
  await page.keyboard.press('Escape');
  await expect(edit).toBeFocused();
  await edit.press('Enter');
  if (isMobile) await cell('9').tap();
  else await cell('9').click();
  await expect(panel).toHaveCount(0);
  await expect(edit).toBeFocused();
  await expect(edit).toHaveAccessibleDescription('09/03/2026');
  const clear = area.getByRole('button', { name: 'Xóa' });
  await clear.press('Enter');
  await expect(edit).toBeFocused();
  await expect(edit).toHaveAccessibleDescription('Chưa hẹn');
  await expect(clear).toHaveCount(0);
  await inspect(page);
});

test('date range announces inclusive days and supports a pending start, keyboard, touch and clear', async ({
  page,
  isMobile,
}) => {
  await page.goto('/#date-range');
  const stage = page.locator('.stage');
  const start = stage.getByRole('textbox', { name: 'Kỳ báo cáo: Từ' });
  const end = stage.getByRole('textbox', { name: 'Kỳ báo cáo: đến' });
  const toggle = stage.getByRole('button', { name: 'Mở lịch' });
  const dialog = page.getByRole('dialog');
  const cell = (n: string) => dialog.getByRole('table').getByText(n, { exact: true });
  const feedback = page.locator('.feedback');
  await expect(start).toHaveValue('07/03/2026');
  await expect(end).toHaveValue('09/03/2026');
  await start.press('Alt+ArrowDown');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(dialog.getByRole('status')).toHaveText('07/03 – 09/03/2026 · 3 ngày');
  await expect(cell('7')).toBeFocused();
  await expect(cell('8')).toHaveAttribute('aria-pressed', 'true');
  await inspect(page);
  if (isMobile) await cell('7').tap();
  else await page.keyboard.press('Enter');
  await expect(end).toHaveValue('');
  await expect(dialog.getByRole('status')).toHaveText('Chọn ngày kết thúc');
  await expect(feedback).toContainText('onModelChange × 1');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(start).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(dialog.getByRole('status')).toHaveText('Chọn ngày kết thúc');
  if (isMobile) await cell('7').tap();
  else await page.keyboard.press('Space');
  await expect(dialog).toHaveCount(0);
  await expect(start).toBeFocused();
  await expect(end).toHaveValue('07/03/2026');
  await expect(feedback).toContainText('onModelChange × 2');
  await toggle.click();
  await expect(dialog.getByRole('status')).toHaveText('07/03 – 07/03/2026 · 1 ngày');
  await page.keyboard.press('Escape');
  await stage.getByRole('button', { name: 'Xóa khoảng ngày' }).click();
  await expect(start).toHaveValue('');
  await expect(end).toHaveValue('');
  await expect(feedback).toContainText('onModelChange × 3');
  await inspect(page);
});
test('date range inline keeps its pending start on Escape and restores focus after selection and clear', async ({
  page,
  isMobile,
}) => {
  await page.goto('/#date-range');
  const area = page.getByRole('region', { name: 'Kỳ đối soát' });
  const edit = area.getByRole('button', { name: 'Chỉnh sửa Kỳ đối soát' });
  const cell = (n: string) => area.getByRole('table').getByText(n, { exact: true });
  await expect(area.getByRole('textbox')).toHaveCount(0);
  await expect(edit).toHaveAccessibleDescription('07/03/2026 → 09/03/2026');
  await edit.press('Space');
  await expect(cell('7')).toBeFocused();
  if (isMobile) await cell('10').tap();
  else await cell('10').click();
  await expect(area.getByRole('status')).toHaveText('Chọn ngày kết thúc');
  await inspect(page);
  await page.keyboard.press('Escape');
  await expect(edit).toBeFocused();
  await expect(edit).toHaveAccessibleDescription('10/03/2026 →');
  await edit.press('Enter');
  await expect(cell('10')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(edit).toBeFocused();
  await expect(edit).toHaveAccessibleDescription('10/03/2026 → 11/03/2026');
  await area.getByRole('button', { name: 'Xóa khoảng ngày' }).press('Enter');
  await expect(edit).toBeFocused();
  await expect(edit).toHaveAccessibleDescription('Chưa đặt kỳ');
  await inspect(page);
});
test('datetime edits, second precision, dialog dismissal and confirmation', async ({ page }) => {
  await page.goto('/#datetime');
  const stage = page.locator('.stage');
  const field = stage.getByRole('textbox', { name: 'Ngày giờ' });
  const status = page.locator('.feedback');
  await expect(field).toHaveValue('15/08/2026 09:30:45');
  await field.fill('31/02/2026 09:30:45');
  await field.press('Enter');
  await expect(stage.getByRole('alert')).toHaveText('Ngày giờ không hợp lệ');
  await expect(status).toContainText('2026/08/15 09:30:45');
  await inspect(page);
  await field.fill('1/2/2027 9:05');
  await field.press('Enter');
  await expect(field).toHaveValue('01/02/2027 09:05:00');
  await expect(status).toContainText('onModelChange × 1');
  await field.press('Alt+ArrowDown');
  const dialog = page.getByRole('dialog');
  const clock = (name: string) => dialog.getByRole('spinbutton', { name });
  const day = (n: string) => dialog.getByRole('table').getByText(n, { exact: true });
  await expect(day('1')).toBeFocused();
  await expect(clock('Giờ')).toHaveAttribute('aria-valuenow', '9');
  await expect(clock('Phút')).toHaveValue('05');
  await clock('Giây').press('ArrowDown');
  await expect(clock('Giây')).toHaveAttribute('aria-valuenow', '59');
  await dialog.getByRole('button', { name: 'Bây giờ' }).click();
  await expect(dialog.getByRole('button', { pressed: true })).toHaveAttribute('aria-current', 'date');
  await inspect(page);
  await clock('Giây').press('Escape');
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('01/02/2027 09:05:00');
  await stage.getByRole('button', { name: 'Mở lịch' }).click();
  await expect(clock('Giây')).toHaveValue('00');
  await day('1').press('Alt+PageDown');
  await day('29').click();
  await clock('Giờ').fill('11');
  await clock('Phút').fill('22');
  await clock('Giây').fill('33');
  await expect(status).toContainText('onModelChange × 1');
  await dialog.getByRole('button', { name: 'Xác nhận' }).click();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('29/02/2028 11:22:33');
  await expect(status).toContainText('onModelChange × 2');
  await stage.getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(field).toHaveValue('');
  await expect(status).toContainText('model = null');
  await inspect(page);
});
test('datetime inline edits a clock from the keyboard, cancels a draft and keeps its trigger', async ({
  page,
  isMobile,
}) => {
  await page.goto('/#datetime');
  const area = page.getByRole('region', { name: 'Lịch hẹn' });
  const edit = area.getByRole('button', { name: 'Chỉnh sửa Giờ hẹn' });
  const dialog = area.getByRole('dialog');
  await expect(edit).toHaveAccessibleDescription('15/08/2026 09:30');
  await edit.press('Space');
  await expect(dialog.getByRole('spinbutton')).toHaveCount(2);
  const minute = dialog.getByRole('spinbutton', { name: 'Phút' });
  await minute.press('End');
  await minute.press('ArrowUp');
  await expect(minute).toHaveAttribute('aria-valuenow', '0');
  await dialog.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(edit).toBeFocused();
  await expect(edit).toHaveAccessibleDescription('15/08/2026 09:30');
  if (isMobile) await edit.tap();
  else await edit.press('Enter');
  await expect(minute).toHaveValue('30');
  await minute.press('ArrowDown');
  await inspect(page);
  const confirm = dialog.getByRole('button', { name: 'Xác nhận' });
  await confirm.press('Tab');
  await expect(dialog.locator('[data-chip-calendar-previous]')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(confirm).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(edit).toBeFocused();
  await expect(edit).toHaveAccessibleDescription('15/08/2026 09:29');
  await inspect(page);
});
test('masked blur preserves the pristine raw control and an actual edit reveals its error', async ({
  page,
}) => {
  await page.goto('/#input');
  await page.getByRole('combobox', { name: 'mask', exact: true }).selectOption('VN_PHONE');
  await page.getByRole('switch', { name: 'inlineError' }).check();
  const box = page.getByRole('textbox', { name: 'Số điện thoại' });
  await box.focus();
  await box.blur();
  await expect(page.getByRole('status')).toHaveText('onSdBlur · "0901234567"');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await box.fill('0901234568');
  await expect(page.getByRole('alert')).toHaveText('Tên đã tồn tại');
  await box.blur();
  await expect(page.getByRole('status')).toHaveText('onSdBlur · "0901234568"');
  await expect(page.getByRole('alert')).toHaveText('Tên đã tồn tại');
  await inspect(page);
});

test('input mask presets keep positions and raw values through middle edits', async ({ page }) => {
  await page.goto('/#input');
  const mask = page.getByRole('combobox', { name: 'mask', exact: true });
  await mask.selectOption('VN_PHONE');
  const box = page.getByRole('textbox', { name: 'Số điện thoại' });
  await expect(box).toHaveAttribute('inputmode', 'tel');
  await expect(box).toHaveValue('0901 234 567');
  await expect(box).toHaveAttribute('data-value', '0901234567');
  await box.focus();
  await box.press('Home');
  for (let i = 0; i < 4; i++) await box.press('ArrowRight');
  await box.press('Backspace');
  await expect(box).toHaveValue('0902 345 67');
  await expect.poll(() => box.evaluate((input) => (input as HTMLInputElement).selectionStart)).toBe(3);
  await expect(page.getByRole('alert')).toHaveText('Giá trị chưa đầy đủ');
  await box.press('1');
  await expect(box).toHaveValue('0901 234 567');
  await expect(page.getByRole('status')).toHaveText('onSdChange · "0901234567"');
  await box.fill('0901x2');
  await expect(box).toHaveValue('0901 2');
  await expect(page.getByRole('alert')).toHaveText('Giá trị chứa ký tự không hợp lệ');
  await inspect(page);
  await mask.selectOption('VN_TAX_CODE');
  const tax = page.getByRole('textbox', { name: 'Mã số thuế' });
  await expect(tax).toHaveValue('0123456789-123');
  await tax.fill('0123456789');
  await expect(tax).toHaveValue('0123456789');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Mã nguồn' }).click();
  await expect(page.locator('.playground pre')).toContainText('mask="VN_TAX_CODE"');
  await inspect(page);
});
test('inline text grows, shares values and restores focus after a keyboard clear', async ({ page }) => {
  await page.goto('/#inline-text');
  const primary = page.getByRole('textbox', { name: 'Thành phố' });
  const other = page.getByRole('textbox', { name: 'Điểm giao hàng' });
  const feedback = page.locator('.feedback');
  await expect(primary).toHaveAttribute('size', '6');
  await primary.fill('Hồ Chí Minh');
  await expect(other).toHaveValue('Hồ Chí Minh');
  await expect(primary).toHaveAttribute('size', '11');
  await primary.press('Enter');
  await expect(feedback).toContainText('onKeyupEnter');
  await primary.press('Escape');
  await expect(feedback).toContainText('onKeydownEscape');
  await primary.press('Tab');
  const clear = page.locator('.stage').getByRole('button', { name: 'Xóa', exact: true });
  await expect(clear).toBeFocused();
  await clear.press('Enter');
  await expect(feedback).toContainText('onCleared');
  await expect(primary).toBeFocused();
  await expect(other).toHaveValue('');
  await primary.fill('Huế');
  await inspect(page);
  await page.getByRole('button', { name: 'seamless' }).click();
  await other.fill('Đà Nẵng');
  await expect(primary).toHaveValue('Đà Nẵng');
  await expect(primary).toHaveAttribute('size', '7');
  await page.getByRole('switch', { name: 'disabled' }).check();
  await expect(primary).toBeDisabled();
  await expect(other).toHaveCount(0);
  await inspect(page);
});
test('training form submits visible fields, excludes disabled site, and resets drafts', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/#booking');
  const form = page.getByRole('form', { name: 'Lịch đào tạo' });
  const save = form.getByRole('button', { name: 'Kiểm tra lịch' });
  const result = form.getByTestId('schedule-value');
  const title = form.getByRole('textbox', { name: /Tên lớp/ });
  const lecturer = form.getByRole('combobox', { name: /Giảng viên/ });
  const site = form.getByRole('combobox', { name: /Cơ sở/ });
  await save.click();
  await expect(result).toHaveCount(0);
  for (const field of [title, lecturer, site]) await expect(field).toHaveAttribute('aria-invalid', 'true');
  await inspect(page);
  await title.fill('  Kỹ năng bán hàng  ');
  const topic = form.getByRole('textbox', { name: 'Chủ đề' });
  await topic.fill('Chăm sóc');
  await topic.press('Enter');
  await expect(form.getByRole('group', { name: 'Chăm sóc' })).toBeVisible();
  await lecturer.click();
  await lecturer.fill('Mai');
  await page.getByText('Lê Mai', { exact: true }).last().click();
  await site.click();
  await page.getByText('Đà Nẵng', { exact: true }).last().click();
  const day = form.getByRole('textbox', { name: /Ngày học/ });
  await day.fill('31022027');
  await save.click();
  await expect(result).toHaveCount(0);
  await day.fill('20082027');
  const start = form.getByRole('textbox', { name: /Giờ bắt đầu/ });
  await start.fill('09:16');
  await save.click();
  await expect(result).toHaveCount(0);
  await start.fill('09:15');
  await save.click();
  await expect(result).toBeVisible();
  const shared = { title: 'Kỹ năng bán hàng', instructor: 0, teams: [3], topics: ['Chăm sóc'] };
  expect(JSON.parse(await result.innerText())).toEqual({
    ...shared,
    site: 0,
    venue: 0,
    mode: 'once',
    day: '2027/08/20',
    start: '09:15',
    reminder: false,
    materials: false,
  });
  await form.getByRole('radio', { name: 'Trực tuyến' }).click();
  await expect(site).toBeDisabled();
  await expect(result).toHaveCount(0);
  await form.getByRole('combobox', { name: 'Nhóm tham dự' }).press('Enter');
  const treeDialog = page.getByRole('dialog');
  await treeDialog.getByRole('checkbox', { name: 'Miền Nam' }).click();
  await treeDialog.getByRole('button', { name: 'Áp dụng' }).click();
  await expect(treeDialog).toHaveCount(0);
  await form.getByRole('radio', { name: 'Nhiều buổi' }).click();
  await expect(start).toHaveCount(0);
  const from = form.getByRole('textbox', { name: /Khung giờ: Từ/ });
  await from.fill('12:00');
  await save.click();
  await expect(result).toHaveCount(0);
  await from.fill('08:30');
  const breaks = form.getByRole('combobox', { name: 'Ngày nghỉ' });
  await breaks.click();
  const calendar = page.getByRole('dialog');
  await expect(calendar.getByRole('table').getByText('17', { exact: true })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await calendar.getByRole('table').getByText('19', { exact: true }).click();
  await calendar.getByRole('button', { name: 'Xong' }).click();
  await expect(breaks).toBeFocused();
  await form.getByRole('switch', { name: 'Nhắc lịch' }).click();
  await form.getByRole('checkbox', { name: 'Đính kèm tài liệu' }).check();
  const alarm = form.getByRole('textbox', { name: /Thời điểm nhắc/ });
  await expect(alarm).toHaveValue('18/08/2027 08:00');
  await alarm.fill('18/08/2027 07:30');
  await save.click();
  await expect(result).toBeVisible();
  expect(JSON.parse(await result.innerText())).toEqual({
    ...shared,
    teams: [2, 3],
    venue: 1,
    mode: 'series',
    days: { from: '2027/08/18', to: '2027/08/20' },
    breaks: ['2027/08/19'],
    hours: { from: '08:30', to: '11:30' },
    reminder: true,
    materials: true,
    notify: '2027-08-18T00:30:00.000Z',
  });
  await inspect(page);
  await alarm.fill('31/02/2027 12:00');
  await save.click();
  await expect(result).toHaveCount(0);
  await expect(alarm).toHaveAttribute('aria-invalid', 'true');
  await form.getByRole('button', { name: 'Đặt lại' }).click();
  await expect(title).toHaveValue('');
  await expect(form.getByRole('group', { name: 'Chăm sóc' })).toHaveCount(0);
  await expect(site).toBeEnabled();
  await expect(alarm).toHaveCount(0);
  await expect(form.getByRole('alert')).toHaveCount(0);
  await expect(start).toHaveValue('09:00');
  await expect(day).toHaveValue('18/08/2027');
  await inspect(page);
});
test('tree select preserves pending choices across filters and cancels without emitting', async ({
  page,
}) => {
  await page.goto('/#tree-select');
  const stage = page.locator('.stage');
  const field = stage.getByRole('combobox', { name: 'Đơn vị' });
  const dialog = page.getByRole('dialog', { name: 'Chọn đơn vị' });
  const feedback = page.locator('.feedback');
  await expect(field).toHaveValue('Vận hành');
  await field.press('Space');
  const sales = dialog.getByRole('checkbox', { name: 'Kinh doanh' });
  const south = dialog.getByRole('checkbox', { name: 'Miền Nam' });
  await sales.click();
  await expect(south).toHaveAttribute('aria-checked', 'true');
  const search = dialog.getByRole('textbox', { name: 'Tìm kiếm cây' });
  await search.fill('trung');
  await expect(south).toHaveCount(0);
  await expect(dialog.getByRole('checkbox', { name: 'Miền Trung' })).toHaveAttribute('aria-checked', 'true');
  await inspect(page);
  await dialog.getByRole('button', { name: 'Xóa nội dung tìm kiếm' }).click();
  await expect(search).toHaveValue('');
  await expect(south).toHaveAttribute('aria-checked', 'true');
  await search.press('Escape');
  await expect(field).toBeFocused();
  await expect(feedback).toContainText('onModelChange × 0');
  await field.press('Enter');
  await expect(south).toHaveAttribute('aria-checked', 'false');
  await sales.click();
  await dialog.getByRole('button', { name: 'Áp dụng' }).click();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('Kinh doanh, Miền Trung, Miền Nam, Vận hành');
  await expect(feedback).toContainText('model = [0,1,2,3] · onModelChange × 1');
  await stage.getByRole('button', { name: 'Xóa lựa chọn' }).click();
  await expect(feedback).toContainText('model = [] · onModelChange × 2');
  await inspect(page);
});

test('chip expands, announces duplicates, restores keyboard focus and preserves locked values', async ({
  page,
}) => {
  await page.goto('/#chip');
  const stage = page.locator('.stage');
  const input = stage.getByRole('textbox', { name: 'Chủ đề' });
  await stage.getByRole('button', { name: 'Xem thêm 1' }).click();
  await expect(input).toBeFocused();
  await input.fill('Nội bộ');
  await input.press('Enter');
  await expect(stage.locator('.sd-chip-field').getByRole('status')).toContainText('đã có');
  await expect(page.locator('.feedback')).toContainText('onModelChange × 0');
  await input.press('ArrowLeft');
  const last = stage.getByRole('group', { name: 'Hội thảo' });
  await expect(last).toBeFocused();
  await last.press('Delete');
  await expect(input).toBeFocused();
  await expect(last).toHaveCount(0);
  await stage.getByRole('button', { name: 'Xoá tất cả' }).click();
  await expect(page.locator('.feedback')).toContainText('model = ["Nội bộ"] · onModelChange × 2');
  await inspect(page);
});

test('chip overflow keeps keyboard focus and edits preserve imported rows', async ({ page }) => {
  await page.goto('/#chip');
  const area = page.getByRole('region', { name: 'Danh sách mã lớp' });
  const codes = area.getByRole('status', { name: 'Dữ liệu mã lớp' });
  const more = area.getByRole('button', { name: 'Xem thêm 2' });
  const input = area.getByRole('textbox', { name: 'Mã lớp' });
  await expect(input).toHaveAttribute('data-count', '5');
  await expect(input).toHaveAttribute('data-autoid', 'forms-chip-class-codes');
  await more.focus();
  await expect(more).toBeFocused();
  await expect(more).toHaveAttribute('data-autoid', 'forms-chip-class-codes-more');
  await more.press('Enter');
  await expect(input).toBeFocused();
  await expect(area.getByRole('group')).toHaveCount(3);
  await input.fill('C');
  await input.press('Enter');
  await expect(codes).toHaveText('[0,0,"A","A","B","C"] · onSdChange × 1');
  await area.getByRole('button', { name: 'Xoá A' }).click();
  await expect(codes).toHaveText('[0,0,"B","C"] · onSdChange × 2');
  await area.getByRole('button', { name: 'Xoá tất cả' }).click();
  await expect(input).toHaveAttribute('data-value', '[0,0]');
  await expect(codes).toHaveText('[0,0] · onSdChange × 3');
  await expect(input).toBeFocused();
  await area.getByRole('button', { name: 'Khôi phục mã lớp' }).click();
  await expect(codes).toHaveText('[0,0,"A","A","B"] · onSdChange × 0');
  await expect(more).toBeVisible();
  await inspect(page);
});

test('chip sizes follow the field scale and keep touch controls reachable', async ({ page, isMobile }) => {
  await page.goto('/#chip');
  const samples = page.getByRole('region', { name: 'Kích thước thẻ' });
  for (const [size, height, chip, font, glyph, clear] of [
    ['sm', 28, 20, 12, 10, 24],
    ['md', 36, 24, 13, 11, 28],
    ['lg', 44, 28, 14, 12, 32],
  ] as const) {
    const field = samples.locator('.sd-chip-field[data-size="' + size + '"]');
    const row = field.locator('.sd-chip-field__row');
    const input = field.getByRole('textbox');
    const more = field.getByRole('button', { name: 'Xem thêm 1' });
    const item = field.getByRole('group', { name: 'B' });
    const del = item.getByRole('button');
    const reset = field.getByRole('button', { name: 'Xoá tất cả' });
    const h = async (target: typeof row) => target.evaluate((node) => node.getBoundingClientRect().height);
    expect(await h(row)).toBe(isMobile ? Math.max(height, 44) : height);
    expect(await h(item)).toBe(isMobile ? 32 : chip);
    expect(await h(more)).toBe(await h(item));
    expect(await h(reset)).toBe(isMobile ? 32 : clear);
    expect(await h(del)).toBe(isMobile ? 28 : glyph + 7);
    await expect(item.locator('.sd-chip-field__text')).toHaveCSS('font-size', font + 'px');
    await expect(del.locator('svg')).toHaveCSS('font-size', glyph + 'px');
    await expect(input).toHaveAttribute('data-count', '3');
    await more.click();
    await expect(input).toBeFocused();
    await expect(field.getByRole('group')).toHaveCount(3);
    await reset.click();
    await expect(reset).toBeHidden();
    await expect(input).toHaveAttribute('data-count', '1');
    await expect(field.getByText('1/3')).toBeVisible();
  }
  await inspect(page);
});

test('chip preview focuses the editor, shows overflow help and saves once on exit', async ({ page }) => {
  await page.goto('/#chip');
  const area = page.getByRole('region', { name: 'Biên tập chuyên đề' });
  const preview = area.getByRole('button', { name: 'Chỉnh sửa 2 chuyên đề' });
  await preview.press('Space');
  const input = area.getByRole('textbox', { name: 'Chuyên đề' });
  await expect(input).toBeFocused();
  const label = area.locator('label');
  await expect(label).toHaveText('Chuyên đề');
  const row = area.locator('.sd-chip-field__row');
  const labelTop = await label.evaluate((node) => node.getBoundingClientRect().top);
  expect(labelTop).toBeLessThan(await row.evaluate((node) => node.getBoundingClientRect().top));
  await input.press('ArrowLeft');
  const long = area.getByRole('group', { name: /^Phân tích dữ liệu/ });
  await expect(long).toBeFocused();
  const tooltip = page.getByRole('tooltip');
  await expect(tooltip).toHaveText(await long.innerText());
  await inspect(page);
  await page.keyboard.press('ArrowLeft');
  await expect(area.getByRole('group', { name: 'Kỹ năng' })).toBeFocused();
  await expect(tooltip).toHaveCount(0);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(input).toBeFocused();
  await input.fill('Thiết kế');
  await input.press('Tab');
  await expect(area.getByRole('button', { name: 'Chỉnh sửa 3 chuyên đề' })).toBeVisible();
  await expect(area.getByText(/Kỹ năng, Phân tích/)).toHaveText(/doanh nghiệp, Thiết kế$/);
  await inspect(page);
});

test('calendar trigger keeps keyboard focus in the anchored panel and validates on exit', async ({
  page,
}) => {
  await page.goto('/#chip-calendar');
  const area = page.getByRole('region', { name: 'Lịch học theo nhóm' });
  const input = area.getByRole('combobox', { name: 'Ngày học' });
  const autoId = 'forms-chip-calendar-lessons';
  const more = area.getByRole('button', { name: 'Xem thêm 2 ngày' });
  const open = area.getByRole('button', { name: 'Mở lịch' });
  await expect(input).toHaveAttribute('data-autoid', autoId);
  await expect(input).toHaveAttribute('data-value', '["2026/03/11","2026/03/07","2026/03/08"]');
  await input.focus();
  await expect(more).toBeVisible();
  await expect(more).toHaveAttribute('data-autoid', autoId + '-more');
  await more.press('Enter');
  const panel = area.getByRole('dialog', { name: 'Ngày học' });
  await expect(panel).toHaveAttribute('data-autoid', autoId + '-panel');
  await expect(open).toHaveAttribute('aria-expanded', 'true');
  await expect(input).toHaveAttribute('aria-controls', (await panel.getAttribute('id'))!);
  await expect(area.getByRole('group')).toHaveCount(3);
  const selected = panel.getByRole('table').getByText('8', { exact: true });
  await expect(selected).toBeFocused();
  const done = panel.getByRole('button', { name: 'Xong' });
  const first = panel.getByRole('button').first();
  await done.focus();
  await page.keyboard.press('Tab');
  await expect(first).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(done).toBeFocused();
  await expect
    .poll(() =>
      panel.evaluate((node) => {
        const rect = node.getBoundingClientRect();
        const row = node.parentElement!.querySelector('.sd-chip-field__row')!.getBoundingClientRect();
        return (
          rect.left >= 7 &&
          rect.right <= innerWidth - 7 &&
          rect.top >= 7 &&
          rect.bottom <= innerHeight - 7 &&
          (Math.abs(rect.top - row.bottom - 6) < 2 || Math.abs(row.top - rect.bottom - 6) < 2)
        );
      }),
    )
    .toBe(true);
  const clear = panel.getByRole('button', { name: 'Xoá hết' });
  await clear.click();
  await expect(selected).toBeFocused();
  await expect(clear).toBeDisabled();
  await expect(input).toHaveAttribute('aria-invalid', 'false');
  await expect(area.getByRole('status', { name: 'Các buổi học' })).toHaveText(
    '["2026/03/07"] · onSdChange × 1',
  );
  await inspect(page);
  await done.click();
  await expect(input).toBeFocused();
  await expect(input).toHaveAccessibleDescription('Vui lòng nhập ít nhất 2 giá trị');
  await open.click();
  await expect(selected).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(input).toHaveAttribute('data-count', '2');
  await page.keyboard.press('Escape');
  await expect(input).toBeFocused();
  await expect(input).not.toHaveAttribute('aria-describedby');
  await expect(area.getByRole('status', { name: 'Các buổi học' })).toHaveText(
    '["2026/03/07","2026/03/08"] · onSdChange × 2',
  );
  await inspect(page);
});

test('calendar day imports keep source rows until a zoned edit and serialize Vietnamese midnight', async ({
  page,
  isMobile,
}) => {
  await page.goto('/#chip-calendar');
  const area = page.getByRole('region', { name: 'Lịch nhập từ tệp' });
  const read = area.getByRole('button', { name: 'Đọc dữ liệu' });
  const output = area.getByRole('status', { name: 'Dữ liệu tập huấn' });
  await read.click();
  await expect(output).toHaveText('["2026/03/11","2026/03/07","2026/03/11"]');
  const preview = area.getByRole('button', { name: 'Chỉnh sửa 2 ngày tập huấn' });
  await preview.press('Enter');
  const input = area.getByRole('combobox', { name: 'Ngày tập huấn' });
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute('data-value', '["2026/03/11","2026/03/07"]');
  await expect(area.getByRole('group').first()).toHaveAccessibleName('7 tháng 3, 2026');
  await input.press('Alt+ArrowDown');
  const cell = area.getByRole('table').getByText('8', { exact: true });
  await expect(cell).toBeFocused();
  await inspect(page);
  await cell.press('Enter');
  await page.keyboard.press('Escape');
  await expect(input).toBeFocused();
  if (isMobile) await read.tap();
  else await read.click();
  await expect(output).toHaveText(
    '["2026-03-10T17:00:00.000Z","2026-03-06T17:00:00.000Z","2026-03-07T17:00:00.000Z"]',
  );
  await expect(area.getByRole('button', { name: 'Chỉnh sửa 3 ngày tập huấn' })).toBeVisible();
  await area.getByRole('button', { name: 'Nhập lại' }).click();
  await expect(preview).toBeVisible();
  await inspect(page);
});

test('calendar panel changes years and months before a single leap-day edit', async ({ page, isMobile }) => {
  await page.goto('/#chip-calendar');
  const input = page.locator('.stage').getByRole('combobox', { name: 'Ngày trực' });
  await input.press('Enter');
  const panel = page.getByRole('dialog', { name: 'Ngày trực' });
  const table = panel.getByRole('table');
  const period = panel.locator('[data-chip-calendar-period]');
  await expect(period).toHaveAccessibleName(/^Tháng 3.*2026/);
  await expect(period).toHaveAccessibleDescription('Chọn năm');
  if (isMobile) await period.tap();
  else await period.click();
  await expect(table).toHaveAccessibleName('2016 – 2039');
  await expect(table.getByRole('button')).toHaveCount(24);
  await expect(table.getByText('2026')).toBeFocused();
  await panel.locator('[data-chip-calendar-next]').click();
  await expect(table.getByText('2050')).toBeFocused();
  await panel.locator('[data-chip-calendar-previous]').click();
  await expect(table.getByText('2026')).toBeFocused();
  await inspect(page);
  await table.getByText('2024').click();
  await expect(table.getByRole('button')).toHaveCount(12);
  await expect(table.getByRole('button').nth(2)).toBeFocused();
  await expect(period).toHaveAccessibleDescription('Chọn ngày');
  await inspect(page);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(table).toHaveAccessibleName(/^Tháng 2.*2024/);
  await page.keyboard.press('End');
  const leap = table.getByText('29', { exact: true });
  await expect(leap).toBeFocused();
  await expect(input).toHaveAttribute('data-value', '["2026/03/08"]');
  await page.keyboard.press('Space');
  await expect(leap).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.feedback')).toContainText('["2026/03/08","2024/02/29"] · onModelChange × 1');
  await page.keyboard.press('Escape');
  await expect(input).toBeFocused();
});

test('calendar panel scrolls internally to keep keyboard focus visible on short screens', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 410 });
  await page.goto('/#chip-calendar');
  const input = page.locator('.stage').getByRole('combobox', { name: 'Ngày trực' });
  await input.evaluate((node) => node.scrollIntoView({ block: 'center' }));
  await input.press('Enter');
  const panel = page.getByRole('dialog', { name: 'Ngày trực' });
  const table = panel.getByRole('table');
  const visible = async () => {
    await expect
      .poll(() =>
        table.evaluate((node) => {
          const dialog = node.closest('[role="dialog"]')!.getBoundingClientRect();
          const cell = document.activeElement?.getBoundingClientRect();
          return (
            node.contains(document.activeElement) &&
            cell &&
            cell.top >= dialog.top &&
            cell.bottom <= dialog.bottom
          );
        }),
      )
      .toBe(true);
  };
  await page.keyboard.press('End');
  await visible();
  await page.keyboard.press('Home');
  await visible();
  await panel.locator('[data-chip-calendar-period]').click();
  await page.keyboard.press('End');
  await visible();
  await page.keyboard.press('Home');
  await visible();
  await page.keyboard.press('Escape');
  await expect(input).toBeFocused();
});

test('calendar chips navigate months, commit in insertion order and keep protected days', async ({
  page,
}) => {
  await page.goto('/#chip-calendar');
  const stage = page.locator('.stage');
  const trigger = stage.getByRole('combobox', { name: 'Ngày trực' });
  await trigger.press('ArrowDown');
  const dialog = page.getByRole('dialog');
  const cell = (day: string) => dialog.getByRole('table').getByText(day, { exact: true });
  await expect(cell('8')).toBeFocused();
  await expect(cell('8')).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('PageDown');
  await expect(dialog.getByRole('table')).toHaveAccessibleName(/^Tháng 4.*2026/);
  await page.keyboard.press('PageUp');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(cell('7')).toHaveAttribute('aria-pressed', 'true');
  await cell('9').click();
  await expect(cell('10')).toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator('.feedback')).toContainText(
    '["2026/03/08","2026/03/07","2026/03/09"] · onModelChange × 2',
  );
  await inspect(page);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(stage.getByRole('group').first()).toHaveAccessibleName('7 tháng 3, 2026');
  await stage.getByRole('button', { name: 'Bỏ hết ngày' }).click();
  await expect(page.locator('.feedback')).toContainText('["2026/03/08"] · onModelChange × 3');
  await inspect(page);
});

test('scan input keeps accepted identifiers, announces duplicate and rejected scans, and clears history on reset', async ({
  page,
}) => {
  await page.goto('/#scan-input');
  const stage = page.locator('.stage');
  const box = stage.getByRole('textbox', { name: 'Mã kiện hàng' });
  const table = stage.getByRole('table', { name: 'Lịch sử quét' });
  await expect(table).toContainText('Chưa có lượt quét nào');
  await box.fill('  0008  ');
  await box.press('Enter');
  await expect(box).toHaveValue('');
  await expect(table).toContainText('Đã nhận');
  await expect(box).toHaveAttribute('data-value', '0008');
  await box.fill('0008');
  await box.press('Enter');
  await expect(stage.getByRole('alert')).toContainText('Đã quét 2 lần 0008');
  await stage.getByRole('button', { name: 'Hoàn tác' }).click();
  await expect(box).toBeFocused();
  await expect(table.getByRole('row')).toHaveCount(2);
  await box.fill('X-' + 'z'.repeat(110));
  await box.press('Enter');
  await expect(stage.getByRole('alert')).toContainText('Ngoài danh sách');
  await expect(page.locator('.feedback')).toContainText('model = "0008" · onModelChange × 1');
  await inspect(page);
  await page.getByRole('button', { name: 'Đặt lại' }).click();
  await expect(box).toHaveAttribute('data-empty', 'true');
  await expect(table).toContainText('Chưa có lượt quét nào');
  await box.fill('DRAFT');
  await box.press('Escape');
  await expect(box).toHaveValue('');
  await box.press('Tab');
  const mode = stage.getByRole('button', { name: 'Luôn sẵn sàng quét' });
  await expect(mode).toBeFocused();
  await mode.press('Space');
  await expect(box).toBeFocused();
  await expect(mode).toHaveAttribute('aria-pressed', 'true');
  await inspect(page);
});

test('search field routes icon focus, keyboard clear and touch sizing', async ({ page, isMobile }) => {
  await page.goto('/#search-field');
  const frame = page.locator('.stage .sd-search-field');
  const query = frame.getByRole('textbox', { name: 'Tìm khách hàng' });
  await frame.locator('.sd-search-field__icon').click();
  await expect(query).toBeFocused();
  await query.fill(' HQ ');
  const clear = frame.getByRole('button', { name: 'Xóa nội dung tìm kiếm' });
  await expect(frame).toHaveCSS('height', isMobile ? '44px' : '36px');
  await expect(clear).toHaveCSS('width', isMobile ? '40px' : '28px');
  await query.press('Tab');
  await expect(clear).toBeFocused();
  await inspect(page);
  await clear.press('Enter');
  await expect(query).toHaveValue('');
  await expect(page.locator('.feedback')).toContainText('model = "" · onModelChange × 2');
  await expect(clear).toHaveCount(0);
});

test('guide links stay distinguishable and custom theme colors keep readable text', async ({ page }) => {
  test.setTimeout(90000);
  for (const path of ['angular', 'parity']) {
    await page.goto('/#' + path);
    const link = page.locator('main .docs p a').first();
    await expect(link).toHaveCSS('text-decoration-line', 'underline');
    await inspect(page);
  }
  await page.goto('/#theme');
  await page.getByRole('button', { name: 'Chế độ tối' }).click();
  const button = page.getByRole('button', { name: 'Bản xem trước' });
  const color = page.getByLabel('Màu chính');
  await expect(button).toHaveCSS('color', 'rgb(255, 255, 255)');
  await inspect(page);
  for (const [value, expected] of [
    ['#fff4e0', 'rgb(0, 0, 0)'],
    ['#121212', 'rgb(255, 255, 255)'],
  ] as const) {
    await color.fill(value);
    await expect(button).toHaveCSS('color', expected);
    await expect(page.locator('main pre').first()).toContainText(value);
  }
});

test.describe('datetime in the Los Angeles spring transition', () => {
  test.use({ timezoneId: 'America/Los_Angeles' });
  test('datetime normalizes the missing hour only after confirming and rejects February 31', async ({
    page,
  }) => {
    await page.goto('/#datetime');
    const stage = page.locator('.stage');
    const field = stage.getByRole('textbox', { name: 'Ngày giờ' });
    await field.fill('8/3/2026 2:15:47');
    await expect(page.locator('.feedback')).toContainText('2026/08/15 09:30:45');
    await field.press('Enter');
    await expect(field).toHaveValue('08/03/2026 03:15:47');
    await expect(page.locator('.feedback')).toContainText('2026/03/08 03:15:47');
    await field.fill('31/02/2026 02:15:47');
    await field.press('Enter');
    await expect(stage.getByRole('alert')).toHaveText('Ngày giờ không hợp lệ');
    await expect(page.locator('.feedback')).toContainText('onModelChange × 1');
  });
});
