import { expect, test, type Page } from '@playwright/test';
import { violations } from './accessibility.js';

const contracts = (page: Page) => page.locator('.sd-acb');
const step = (page: Page, name: RegExp) =>
  contracts(page)
    .getByRole('navigation', { name: 'Các bước khai báo contract' })
    .getByRole('button', { name })
    .click();
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test('code editor and contract builder are accessible and fit the screen in both themes', async ({
  page,
}) => {
  test.slow();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on(
    'console',
    (message) => ['error', 'warning'].includes(message.type()) && errors.push(message.text()),
  );
  await page.goto('/#code-editor');
  for (const mode of ['light', 'dark']) {
    if (mode === 'dark') await page.getByRole('button', { name: 'Chế độ tối' }).click();
    await page.goto('/#code-editor');
    for (const language of ['json', 'typescript', 'html', 'css', 'scss']) {
      await page.getByRole('button', { name: language, exact: true }).click();
      await expect(page.locator('.sd-code-editor .token').first()).toBeVisible();
      expect(await violations(page), `${mode} ${language}`).toEqual([]);
      expect(await fits(page), `${mode} ${language}`).toBeLessThanOrEqual(0);
    }
    await page.goto('/#api-contract-builder');
    await page.getByRole('button', { name: 'Có lỗi' }).click();
    for (const name of [/Thông tin/, /Input/, /Request/, /Response/, /Output/, /Kiểm tra/]) {
      await step(page, name);
      expect(await violations(page), mode + ' ' + name).toEqual([]);
      expect(await fits(page), mode + ' ' + name).toBeLessThanOrEqual(0);
    }
    await page
      .getByRole('checkbox', { name: 'Chỉ xem' })
      .or(page.getByRole('switch', { name: 'Chỉ xem' }))
      .click();
    await expect(contracts(page).locator('dl')).toBeVisible();
    expect(await violations(page), mode + ' view').toEqual([]);
  }
  expect(errors).toEqual([]);
});

test('the colored code stays under the text while it is typed and scrolled', async ({ page }) => {
  await page.goto('/#code-editor');
  await page.getByRole('button', { name: 'typescript', exact: true }).click();
  const field = page.getByRole('textbox', { name: 'Mã của đơn hàng' });
  const long = Array.from(
    { length: 60 },
    (_, line) => `const value${line} = '${'x'.repeat(line * 3)}';`,
  ).join('\n');
  await field.fill(long);
  await expect(page.locator('.feedback')).toContainText('chuỗi');
  await expect(page.locator('.sd-code-editor .token.string')).toHaveCount(60);
  const boxes = await page.locator('.sd-code-editor').evaluate((editor) => {
    const size = (selector: string) => {
      const { x, y, width, height } = editor.querySelector(selector)!.getBoundingClientRect();
      return [x, y, width, height].map(Math.round);
    };
    const input = editor.querySelector('textarea')!;
    return {
      input: size('textarea'),
      code: size('.sd-code-editor__code'),
      // The text field never scrolls by itself, or the colors would no longer lie under the text.
      own: [input.scrollHeight - input.clientHeight, input.scrollWidth - input.clientWidth],
    };
  });
  expect(boxes.input).toEqual(boxes.code);
  expect(Math.max(...boxes.own)).toBeLessThanOrEqual(1);
  const content = page.locator('.sd-code-editor__content');
  expect(await content.evaluate((node) => node.scrollHeight > node.clientHeight)).toBe(true);
  // The end of the text comes into view with the cursor.
  await field.press('ControlOrMeta+End');
  await page.keyboard.type(' // end');
  await expect(page.locator('.token.comment')).toBeInViewport();
});

test('copy puts the code on the clipboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/#code-editor');
  await page.getByRole('button', { name: 'css', exact: true }).click();
  const editor = page.locator('.sd-code-editor');
  await editor.getByRole('button', { name: 'Sao chép mã' }).click();
  await expect(editor.getByRole('button', { name: 'Đã sao chép!' })).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text.replaceAll('\r', '')).toBe('.greeting {\n  color: #0f766e;\n  font-weight: 600;\n}');
});

test('a field of the request gets its source in the drawer', async ({ page }) => {
  await page.goto('/#api-contract-builder');
  await step(page, /Request/);
  await contracts(page)
    .getByRole('button', { name: /^x-user-id/ })
    .click();
  const drawer = page.getByRole('dialog');
  await expect(drawer).toBeVisible();
  expect(await violations(page)).toEqual([]);
  const source = drawer.getByRole('combobox', { name: 'Biểu thức nguồn' });
  await source.click();
  await page.locator('.ant-select-item-option', { hasText: 'input.keyword' }).click();
  await expect(page.locator('.feedback')).toContainText('onModelChange × 0');
  await drawer.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(drawer).toBeHidden();
  await expect(contracts(page).getByRole('button', { name: /^x-user-id/ })).toContainText('← input.keyword');
  await expect(contracts(page).getByRole('button', { name: /^x-user-id/ })).toBeFocused();
  await expect(page.locator('.feedback')).toContainText('onModelChange × 1');
});

test('the review leads from a problem to its step', async ({ page }) => {
  await page.goto('/#api-contract-builder');
  await page.getByRole('button', { name: 'Có lỗi' }).click();
  await expect(page.locator('.feedback')).toContainText('Chưa hợp lệ');
  await step(page, /Kiểm tra/);
  const problem = contracts(page).locator("[data-code^='req.'] button").first();
  await problem.focus();
  await page.keyboard.press('Enter');
  const current = contracts(page).getByRole('button', { name: /Request/ });
  await expect(current).toHaveAttribute('aria-current', 'step');
  await expect(current).toBeFocused();
});

test('pasted JSON replaces the contract and gets its order', async ({ page }) => {
  await page.goto('/#api-contract-builder');
  await step(page, /Kiểm tra/);
  const json = contracts(page).getByRole('textbox');
  await json.fill('{ "contractVersion": 1');
  await expect(contracts(page).locator('[data-code="contract.invalid"]')).toBeVisible();
  await expect(page.locator('.feedback')).toContainText('Chưa hợp lệ');
  await expect(page.locator('.feedback')).toContainText('onModelChange × 0');
  await json.fill(
    '{"output":{"schema":{"type":"string","value":"x"}},"name":"N","code":"demo","res":{"status":200},"req":{"url":"/a","method":"GET"},"input":{"schema":{"type":"object","properties":{}}},"contractVersion":1}',
  );
  await expect(page.locator('.feedback')).toContainText('Hợp lệ');
  await json.blur();
  await expect(json).toHaveValue(/^\{\n {2}"contractVersion": 1,\n {2}"code": "demo"/);
});
