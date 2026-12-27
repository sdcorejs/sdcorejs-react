// The editors, the image editor, barcodes, print sheets and the AI chat.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { violations } from './accessibility.js';

const feedback = (page: Page) => page.locator('.feedback');
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const choose = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const text = (page: Page) => page.locator('.tiptap');
const names = (page: Page) => page.locator('.sd-editor-mention-list').getByRole('option');
/** Away from the bar of the page, which covers what is at the top. */
const show = (target: Locator) =>
  target.evaluate((element) => element.scrollIntoView({ block: 'center', inline: 'nearest' }));
const field = (page: Page) => page.locator('.sd-ai-chat textarea, [role=dialog] textarea').first();
const ask = async (page: Page, question: string) => {
  await field(page).fill(question);
  await field(page).press('Enter');
};
/** The chat of a phone starts folded. */
const openPanel = async (page: Page) => {
  const rail = page.locator('.sd-ai-chat').getByRole('button', { name: /mở rộng/i });
  await expect(rail.or(field(page)).first()).toBeVisible();
  if (await rail.count()) await rail.click();
  await expect(field(page)).toBeVisible();
};

for (const theme of ['light', 'dark']) {
  const pages: Record<string, (page: Page, check: (what: string) => Promise<void>) => Promise<void>> = {
    async editor(page, check) {
      await expect(text(page)).toContainText('Mặt bàn dày');
      await check('text');
      await choose(page, 'Chỉ đọc');
      await check('read only');
      await choose(page, 'Khóa');
      await check('disabled');
      await choose(page, 'Sửa được');
      await choose(page, 'Nội dung không hỗ trợ');
      await expect(page.locator('.sd-editor-surface__warning')).toBeVisible();
      await check('content that can not be edited');
    },
    async 'mini-editor'(page, check) {
      await expect(text(page)).toContainText('Gõ @');
      await check('text');
      await text(page).click();
      await page.keyboard.press('Control+End');
      await page.keyboard.type(' @');
      await expect(names(page)).toHaveCount(4);
      await check('names');
    },
    async 'image-editor'(page, check) {
      await expect(page.locator('.sd-image-editor')).toContainText('Chưa có ảnh');
      await check('empty');
      await choose(page, 'Dùng ảnh mẫu');
      await expect(page.locator('.sd-image-editor')).toContainText('1200');
      await check('picture');
      await choose(page, 'Ảnh đại diện');
      await expect(page.locator('.sd-image-editor')).toContainText('512');
      await check('avatar');
    },
    async barcode(page, check) {
      const code = page.locator('.sd-barcode svg');
      for (const name of ['Code 128', 'EAN-13', 'QR']) {
        await choose(page, name);
        await expect(code).toBeVisible();
        await check(name);
      }
      await choose(page, 'EAN-13');
      await page.getByRole('textbox', { name: 'Giá trị' }).fill('123');
      await expect(page.locator('.sd-barcode__error')).toBeVisible();
      await check('a wrong value');
    },
    async 'print-sheet'(page, check) {
      await expect(page.locator('.sd-print-sheet .sd-barcode svg')).toHaveCount(3);
      await check('labels');
      await page.getByRole('switch', { name: 'Một mã sai' }).check();
      await expect(page.locator('.sd-print-sheet__label-error')).toHaveCount(1);
      await check('a label that fails');
      await choose(page, 'Phiếu thu');
      await expect(page.locator('.sd-print-sheet')).toContainText('PT-0001');
      await check('receipt');
    },
    async 'ai-chat'(page, check) {
      await openPanel(page);
      await check('welcome');
      await ask(page, 'Tóm tắt đơn hàng');
      await expect(page.locator('.sd-ai-chat [data-part=sources]')).toBeVisible({ timeout: 15_000 });
      await check('sources');
      await ask(page, 'Dời ngày giao');
      await expect(page.getByRole('button', { name: /Dùng tất cả/ })).toBeEnabled({ timeout: 15_000 });
      await check('proposal');
      await ask(page, 'Soạn tin nhắn');
      await expect(page.locator('.sd-ai-chat [data-part=ask]')).toBeVisible();
      await check('questions');
      await ask(page, 'hết lượt');
      await expect(page.locator('.sd-ai-chat [data-part=limit]')).toBeVisible();
      await check('limit');
    },
  };
  for (const [name, visit] of Object.entries(pages))
    test(`the ${name} page is accessible and fits the screen in the ${theme} theme`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on(
        'console',
        (message) => ['error', 'warning'].includes(message.type()) && errors.push(message.text()),
      );
      await page.goto('/#' + name);
      if (theme === 'dark') await page.getByRole('button', { name: 'Chế độ tối' }).click();
      await visit(page, async (what) => {
        await expect(page.getByRole('tooltip')).toHaveCount(0);
        expect.soft(await violations(page), what).toEqual([]);
        expect.soft(await fits(page), what).toBeLessThanOrEqual(0);
      });
      expect(errors).toEqual([]);
    });
}

test('the editor formats a selection and gives out HTML', async ({ page, isMobile }) => {
  await page.goto('/#mini-editor');
  await expect(text(page)).toBeVisible();
  await show(text(page));
  await text(page).click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Gửi chị Hà');
  await page.keyboard.press('Control+a');
  const bold = page.getByRole('button', { name: 'Đậm', exact: true });
  await bold.click();
  await expect(bold).toHaveAttribute('aria-pressed', 'true');
  await expect(feedback(page)).toHaveText('<p><strong>Gửi chị Hà</strong></p>');
  await expect(text(page)).toBeFocused();
  await choose(page, 'Markdown');
  await expect(feedback(page)).toHaveText('**Gửi chị Hà**');
  if (isMobile) return;
  // The toolbar is one stop of the Tab key.
  await page.keyboard.press('Control+Home');
  await bold.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Nghiêng', exact: true })).toBeFocused();
});

test('a name behind the marker is found and becomes one piece', async ({ page }) => {
  await page.goto('/#mini-editor');
  await show(text(page));
  await text(page).click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type(' @quan');
  const option = names(page).filter({ hasText: 'Lê Minh Quân' });
  await expect(option).toBeVisible();
  await expect(names(page)).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(option).toHaveCount(0);
  await expect(text(page).locator('[data-id="quan"]')).toHaveText('@Lê Minh Quân');
  await expect(feedback(page)).toContainText('data-id="quan"');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await expect(text(page).locator('[data-id="quan"]')).toHaveCount(0);
});

test('pictures stay in the browser until the text is saved', async ({ page }) => {
  await page.goto('/#editor');
  await expect(text(page)).toBeVisible();
  await show(text(page));
  await text(page).locator('p').first().click();
  const png = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 300;
    canvas.height = 150;
    canvas.getContext('2d')!.fillRect(0, 0, 300, 150);
    return canvas.toDataURL('image/png').split(',')[1]!;
  });
  await page
    .locator('.sd-editor input[type=file]')
    .setInputFiles({ name: 'ban.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  const picture = text(page).locator('img');
  await expect(picture).toHaveAttribute('src', /^blob:/);
  // The menu changes the picture, which stays selected.
  await picture.click();
  const more = page.locator('.sd-editor-toolbar').getByRole('button', { name: 'Thêm', exact: true });
  await more.click();
  await page.getByRole('menuitem', { name: '50%', exact: true }).click();
  await expect.poll(() => picture.evaluate((image) => image.style.width)).toBe('50%');
  // A button takes no second click within 300 ms.
  await page.waitForTimeout(320);
  await more.click();
  await page.getByRole('menuitem', { name: 'Căn ảnh giữa' }).click();
  await page.getByRole('switch', { name: 'Lưu ảnh bị lỗi' }).check();
  await choose(page, 'Lưu');
  await expect(feedback(page)).toContainText('Chưa lưu được');
  await expect(picture).toHaveAttribute('src', /^blob:/);
  await page.getByRole('switch', { name: 'Lưu ảnh bị lỗi' }).uncheck();
  await choose(page, 'Lưu');
  await expect(feedback(page)).toContainText('Đã lưu');
  await expect(picture).toHaveAttribute('src', /^data:image\/png/);
});

test('a picture is cropped, turned and saved with real pixels', async ({ page }) => {
  await page.goto('/#image-editor');
  await choose(page, 'Dùng ảnh mẫu');
  const editor = page.locator('.sd-image-editor');
  const part = (name: string) => page.locator(`[data-autoid="components-image-editor-picture-${name}"]`);
  await expect(part('crop')).toBeVisible();
  await choose(page, 'Lưu');
  await expect(feedback(page)).toContainText('ban-an.png, 1200 × 800');
  await editor.getByRole('button', { name: /xoay phải/i }).click();
  // A button takes no second click within 300 ms.
  await page.waitForTimeout(320);
  await choose(page, 'Lưu');
  await expect(feedback(page)).toContainText('800 × 1200');
  await editor.getByRole('button', { name: /hoàn tác/i }).click();
  await editor.getByText('1:1', { exact: true }).click();
  await page.waitForTimeout(320);
  await choose(page, 'Lưu');
  await expect(feedback(page)).toContainText('800 × 800');

  const before = (await part('crop').boundingBox())!;
  await show(part('stage'));
  await part('crop').focus();
  await page.keyboard.press('Shift+ArrowLeft');
  await expect.poll(async () => (await part('crop').boundingBox())!.x).toBeLessThan(before.x);
  // A corner follows the pointer and keeps the ratio.
  const corner = (await part('handle-se').boundingBox())!;
  const [x, y] = [corner.x + corner.width / 2, corner.y + corner.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 20, y - 20, { steps: 4 });
  await page.mouse.move(x - 40, y - 40, { steps: 4 });
  await page.mouse.up();
  const after = (await part('crop').boundingBox())!;
  expect(after.width).toBeLessThan(before.width - 20);
  expect(Math.abs(after.width - after.height)).toBeLessThanOrEqual(1);
});

test('only the sheet is printed', async ({ page }) => {
  await page.goto('/#print-sheet');
  const label = page.locator('.sd-print-sheet__label').first();
  await expect(label).toBeVisible();
  const visible = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((element) => element.checkVisibility({ visibilityProperty: true }));
  expect(await visible('.sd-print-sheet__toolbar')).toBe(true);
  await page.emulateMedia({ media: 'print' });
  expect(await visible('.sd-print-sheet__label')).toBe(true);
  expect(await visible('.sd-print-sheet__toolbar')).toBe(false);
  expect(await visible('h1')).toBe(false);
  // The first cell of a sheet with 3 × 8 labels is 70 × 37 mm.
  const box = (await label.boundingBox())!;
  expect(Math.round((box.width / 96) * 25.4)).toBe(70);
  expect(Math.round((box.height / 96) * 25.4)).toBe(37);
  const pdf = await page.pdf({ preferCSSPageSize: true });
  expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
  await page.emulateMedia({ media: null });
  expect(await visible('.sd-print-sheet__toolbar')).toBe(true);
});

test('a suggestion of the chat becomes a draft and can be taken back', async ({ page, isMobile }) => {
  await page.goto('/#ai-chat');
  await openPanel(page);
  await ask(page, 'Dời ngày giao sang thứ Sáu');
  const all = page.getByRole('button', { name: /Dùng tất cả/ });
  await expect(all).toBeEnabled({ timeout: 15_000 });
  await all.click();
  await expect(feedback(page)).toContainText('Đã đưa 2 thay đổi vào đơn');
  if (!isMobile) {
    await expect(page.getByRole('textbox', { name: 'Ngày giao' })).toHaveValue('Thứ Sáu');
    await expect(page.locator('.chat-order [data-ai-draft]')).toHaveCount(2);
    await page.locator('.chat-order').getByRole('button', { name: 'Hoàn tác' }).last().click();
    await expect(page.getByRole('textbox', { name: 'Ghi chú' })).toHaveValue('');
    // The button of one field takes the whole suggestion back.
    await expect(page.locator('.chat-order [data-ai-draft]')).toHaveCount(0);
    await expect(page.getByRole('textbox', { name: 'Ngày giao' })).toHaveValue('Thứ Tư');
  } else {
    await page.locator('.sd-ai-chat').getByRole('button', { name: 'Hoàn tác' }).click();
    await expect(feedback(page)).toContainText('Đã trả lại giá trị cũ');
  }
});

test('the chat moves between its layouts and keeps the conversation', async ({ page, isMobile }) => {
  await page.goto('/#ai-chat');
  await openPanel(page);
  await ask(page, 'So sánh giá');
  await expect(page.locator('.sd-ai-chat [data-part=table]')).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press('Control+j');
  await expect(field(page)).toHaveCount(0);
  await page.keyboard.press('Control+j');
  await expect(field(page)).toBeFocused();
  if (isMobile) await page.keyboard.press('Control+j');
  await choose(page, 'Cả trang');
  await expect(page.locator('.sd-ai-chat [data-part=table]')).toBeVisible();
  if (isMobile) await page.getByRole('button', { name: 'Lịch sử trò chuyện' }).click();
  await page.getByRole('button', { name: /Giá khung thép/ }).click();
  await expect(page.locator('.sd-ai-chat')).toContainText('Rẻ hơn khoảng 15%');
  await choose(page, 'Hộp thoại');
  await page.getByRole('button', { name: 'Hỏi nhanh' }).click();
  await expect(field(page)).toBeFocused();
  expect(await violations(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await choose(page, 'Bong bóng');
  await page.getByRole('button', { name: 'Mộc', exact: true }).click();
  await expect(field(page)).toBeVisible();
  expect(await violations(page)).toEqual([]);
  expect(await fits(page)).toBeLessThanOrEqual(0);
});

test('a lost connection can be tried again', async ({ page }) => {
  await page.goto('/#ai-chat');
  await openPanel(page);
  await ask(page, 'lỗi');
  const again = page.locator('.sd-ai-chat').getByRole('button', { name: 'Thử lại' });
  await expect(again).toBeVisible();
  await expect(page.locator('.sd-ai-chat [data-part=error]')).toBeVisible();
});
