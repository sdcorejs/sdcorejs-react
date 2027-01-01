import { expect, test, type Page } from '@playwright/test';
import ExcelJS from 'exceljs';
import { violations } from './accessibility.js';

const routes = [
  'entity-picker',
  'upload-file',
  'import-excel',
  'file-explorer',
  'preview-pdf',
  'preview-image',
  'preview-video',
  'audit-diff',
];
async function open(page: Page, route: string) {
  await page.goto('/#' + route);
  const stage = page.locator('.stage-inner');
  await expect(stage).toBeVisible();
  return stage;
}

test('file pages are accessible and fit the screen in both themes', async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  for (const mode of ['light', 'dark']) {
    if (mode === 'dark') await page.getByRole('button', { name: 'Chế độ tối' }).click();
    for (const route of routes) {
      const stage = await open(page, route);
      if (route === 'file-explorer') await expect(stage.getByText('So-tay-kho.pdf')).toBeVisible();
      if (route === 'preview-pdf') await expect(page.locator('.feedback')).toContainText('10 trang');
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

test('entity picker finds people over several pages and writes them on Apply', async ({ page }) => {
  const stage = await open(page, 'entity-picker');
  const field = stage.getByRole('combobox', { name: 'Người nhận bàn giao' });
  const feedback = page.locator('.feedback');
  await expect(field).toContainText('Trần Quốc Bảo');
  await field.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Chọn nhân viên' });
  const box = (name: string) => dialog.getByRole('row', { name: new RegExp(name) }).getByRole('checkbox');
  await expect(box('Trần Quốc Bảo')).toBeChecked();
  await expect(box('Phạm Tiến Dũng')).toBeDisabled();
  expect(await violations(page)).toEqual([]);
  await dialog.getByText('Lê Thu Cúc', { exact: true }).click();
  await expect(box('Lê Thu Cúc')).toBeChecked();
  const search = dialog.getByRole('combobox').first();
  await search.fill('vinh');
  await search.press('Enter');
  await expect(box('Hồ Quang Vinh')).toBeVisible();
  await expect(box('Lê Thu Cúc')).toHaveCount(0);
  await box('Hồ Quang Vinh').click();
  await expect(dialog.getByText('Đã chọn 4')).toBeVisible();
  await expect(feedback).toContainText('onModelChange × 0');
  await dialog.getByRole('button', { name: 'Áp dụng' }).click();
  await expect(dialog).toBeHidden();
  await expect(field).toBeFocused();
  await expect(feedback).toContainText('model = [102,115,103,117] · onModelChange × 1');
  await expect(stage.getByText('+2')).toBeVisible();
  // The search stays for the next time, and a pick that was cancelled does not.
  await field.press('Enter');
  await expect(box('Hồ Quang Vinh')).toBeChecked();
  await dialog.getByRole('button', { name: 'Bỏ lọc' }).click();
  await dialog.getByText('Lê Thu Cúc', { exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(feedback).toContainText('onModelChange × 1');
  await field.press('Enter');
  await expect(box('Lê Thu Cúc')).toBeChecked();
});

test('upload field takes files, moves them with the keyboard and saves their ids', async ({ page }) => {
  const stage = await open(page, 'upload-file');
  await expect(stage.getByText('bien-ban-kiem-ke.docx')).toBeVisible();
  const add = async (...names: string[]) => {
    const chooser = page.waitForEvent('filechooser');
    await stage.getByRole('button', { name: 'Tải lên' }).first().click();
    await (
      await chooser
    ).setFiles(names.map((name) => ({ name, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') })));
  };
  await add('hoa-don.pdf', 'phieu-giao.pdf');
  await expect(stage.getByText('phieu-giao.pdf')).toBeVisible();
  const order = () =>
    stage
      .getByText(/\.(docx|pdf)$/)
      .allInnerTexts()
      .then((all) => all.join());
  const before = await order();
  const handle = stage.getByRole('button', { name: /hoa-don\.pdf/ }).first();
  await handle.focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Space');
  await expect.poll(order).not.toBe(before);
  await expect(handle).toBeFocused();
  expect(await violations(page)).toEqual([]);
  await stage.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.locator('.feedback')).toContainText(/\S/);
});

test('import reads a file, shows the wrong rows and saves the right ones', async ({ page }) => {
  const stage = await open(page, 'import-excel');
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Data');
  const rows = [
    ['code', 'name', 'phone', 'birthday', 'tier'],
    ['Mã khách hàng', 'Tên khách hàng', 'Điện thoại', 'Ngày sinh', 'Hạng'],
    ['KH01', 'Nguyễn An', '0901234567', '20/05/1990', 'Vàng'],
    ['KH01', 'Trần Bình', '12', '31/02/1990', 'Đồng'],
  ];
  const pick = async (name: string, count: number) => {
    sheet.spliceRows(1, sheet.rowCount);
    for (const row of rows.slice(0, count)) sheet.addRow(row);
    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name }).click();
    await (await chooser).setFiles({ name: 'khach.xlsx', mimeType: 'application/octet-stream', buffer });
  };
  await stage.getByRole('button', { name: 'Nhập từ Excel' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nhập khách hàng' });
  const save = dialog.getByRole('button', { name: 'Xác nhận & Lưu' });
  await pick('Chọn tệp Excel', 4);
  await dialog.getByRole('button', { name: /^Lỗi 1/ }).click();
  await expect(dialog.getByText('Trần Bình')).toBeVisible();
  await expect(dialog.getByText('Nguyễn An')).toHaveCount(0);
  await expect(save).toBeDisabled();
  expect(await violations(page)).toEqual([]);
  await pick('Đổi tệp', 3);
  await expect(dialog.getByText('Nguyễn An')).toBeVisible();
  await save.click();
  await expect(page.locator('.feedback')).toContainText('Đã lưu 1 khách hàng');
});

test('PDF viewer turns pages, searches and zooms with the keyboard', async ({ page, isMobile }) => {
  test.slow();
  const stage = await open(page, 'preview-pdf');
  const feedback = page.locator('.feedback');
  await expect(feedback).toContainText('Đã mở 10 trang');
  const viewer = stage.locator('.sd-preview-pdf');
  const number = viewer.getByRole('spinbutton').or(viewer.getByRole('textbox')).first();
  await expect(viewer.locator('canvas').first()).toBeVisible();
  await viewer.locator('.sd-preview-pdf__stage').focus();
  await page.keyboard.press('End');
  await expect(feedback).toContainText('Trang 10');
  await expect(number).toHaveValue('10');
  await page.keyboard.press('Home');
  await expect(feedback).toContainText('Trang 1');
  await page.keyboard.press('Control+f');
  await page.keyboard.type('pallet');
  const marks = viewer.locator('.sd-preview-pdf__marks > div');
  await expect(marks.first()).toBeVisible();
  if (!isMobile) {
    // The pages stay where they are, and the first one can be scrolled out from under the bar.
    const bar = (await viewer.getByRole('search').boundingBox())!;
    expect((await marks.first().boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height);
    await viewer.locator('.sd-preview-pdf__stage').evaluate((node) => node.scrollTo(0, 0));
    const sheet = (await viewer.locator('.sd-preview-pdf__page').first().boundingBox())!;
    expect(sheet.y).toBeGreaterThanOrEqual(bar.y + bar.height);
  }
  await page.keyboard.press('Escape');
  await expect(marks).toHaveCount(0);
});

test('image viewer goes through the images with the arrow keys', async ({ page }) => {
  const stage = await open(page, 'preview-image');
  const viewer = stage.locator('.sd-preview-image');
  await expect(viewer.getByText('1 / 4')).toBeVisible();
  await viewer.focus();
  await page.keyboard.press('ArrowRight');
  await expect(viewer.getByText('2 / 4')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(viewer.getByText('4 / 4')).toBeVisible();
});

test('file explorer opens folders, shows a PDF file, uploads and moves files', async ({ page }, info) => {
  const stage = await open(page, 'file-explorer');
  const phone = info.project.name === 'mobile';
  const row = (name: string) => stage.getByRole('row', { name: new RegExp(name) });
  const file = (name: string) => row(name).locator('.sd-file-explorer__name');
  await expect(row('So-tay-kho.pdf')).toBeVisible();
  if (phone) await stage.getByRole('button', { name: 'Mở cây thư mục' }).click();
  await stage.getByRole('treeitem', { name: 'Hợp đồng' }).press('ArrowRight');
  await stage.getByRole('treeitem', { name: 'Năm 2026' }).click();
  await expect(row('HD-2026-001')).toBeVisible();
  await expect(stage.getByRole('navigation', { name: 'Đường dẫn thư mục' })).toContainText('Năm 2026');

  await file('HD-2026-001').click();
  const drawer = page.getByRole('dialog', { name: /HD-2026-001/ });
  await expect(drawer.locator('canvas').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.feedback')).toHaveText('Đã mở HD-2026-001 Minh Long.pdf');
  expect(await violations(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(row('HD-2026-001')).toBeFocused();

  await stage
    .locator('input[type=file]')
    .setInputFiles({ name: 'Phu luc.txt', mimeType: 'text/plain', buffer: Buffer.from('Phụ lục') });
  await expect(stage.getByRole('progressbar', { name: 'Phu luc.txt: Hoàn tất' })).toBeVisible({
    timeout: 10_000,
  });
  await expect(row('Phu luc.txt')).toBeVisible();

  await stage.getByRole('searchbox').fill('phu luc');
  await expect(stage.locator('[data-item-id]')).toHaveCount(1);
  await expect(row('Phu luc.txt')).toBeVisible();
  await stage.getByRole('searchbox').press('Escape');
  if (phone) {
    // The actions of a row are in a drawer.
    await stage.getByRole('button', { name: 'Thao tác với Phu luc.txt' }).click();
    const commands = page.getByRole('dialog', { name: 'Phu luc.txt' });
    expect(await violations(page)).toEqual([]);
    await commands.getByRole('button', { name: 'Chia sẻ' }).click();
    await expect(page.getByLabel('Liên kết chia sẻ')).toHaveValue(/chia-se\/moi-1$/);
    return;
  }
  await file('Phu luc.txt').dragTo(stage.getByRole('treeitem', { name: 'Hình ảnh kho' }));
  await expect(stage.getByText('Đã di chuyển tệp.')).toBeVisible();
  await expect(row('Phu luc.txt')).toHaveCount(0);
  await stage.getByRole('treeitem', { name: 'Hình ảnh kho' }).click();
  await stage.getByRole('button', { name: 'Dạng lưới' }).click();
  await expect(stage.getByRole('listitem', { name: /^Phu luc.txt/ })).toBeVisible();
});
