import { expect, test } from '@playwright/test';

test('wrapped demo results stay below the data entry area', async ({ page, isMobile }) => {
  for (const width of isMobile ? [320, 390] : [1366]) {
    await page.setViewportSize({ width, height: 844 });
    for (const route of ['operator', 'date-range']) {
      await page.goto('/#' + route);
      const stage = page.locator('.stage');
      if (route === 'operator') {
        await stage.getByRole('textbox', { name: 'Địa chỉ' }).fill('Thành phố Hồ Chí Minh '.repeat(6));
        await expect(stage.getByRole('status')).toContainText('Hồ Chí Minh');
      } else {
        await stage.locator('.sd-date-range input').first().focus();
      }
      const example = (await stage.locator('.stage-inner').boundingBox())!;
      const feedback = (await stage.locator('.feedback').boundingBox())!;
      expect(feedback.y - example.y - example.height).toBeGreaterThanOrEqual(8);
      expect(feedback.x).toBeGreaterThanOrEqual(0);
      expect(feedback.x + feedback.width).toBeLessThanOrEqual(width);
    }
  }
});
