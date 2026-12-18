import { expect, test } from '@playwright/test';

for (const mode of ['light', 'dark']) {
  test(`scan input protects typed codes and keeps a single keyboard focus in ${mode} mode`, async ({
    page,
    isMobile,
  }) => {
    await page.goto('/#scan-input');
    if (mode === 'dark') await page.getByRole('button', { name: 'Chế độ tối' }).click();
    const field = page.getByRole('textbox', { name: 'Mã kiện hàng' });
    const frame = page.locator('.sd-scan-input__bar');
    const toggle = page.getByRole('button', { name: 'Luôn sẵn sàng quét' });
    await expect(field).toHaveAttribute('autocapitalize', 'off');
    await expect(field).toHaveAttribute('autocorrect', 'off');
    await toggle.focus();
    await page.keyboard.press('Shift+Tab');
    await expect(field).toBeFocused();
    await expect(field).toHaveCSS('outline-style', 'none');
    await expect(frame).toHaveCSS('outline-style', 'none');
    await expect(frame).not.toHaveCSS('box-shadow', 'none');
    if (isMobile) expect((await frame.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const focusColor = await frame.evaluate((element) => getComputedStyle(element).borderTopColor);
    await field.fill('ab-007');
    await field.press('Tab');
    await expect(toggle).toBeFocused();
    await expect(frame).toHaveCSS('box-shadow', 'none');
    await expect(toggle).toHaveCSS('outline-style', 'solid');
    await expect(toggle).toHaveCSS('outline-color', focusColor);
    await expect(field).toHaveValue('ab-007');
    await toggle.press('Space');
    await expect(field).toBeFocused();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await field.press('Enter');
    await expect(field).toHaveAttribute('data-value', 'ab-007');
    await expect(field).toHaveValue('');
  });
}
