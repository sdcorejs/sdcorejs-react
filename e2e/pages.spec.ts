import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const { version } = JSON.parse(readFileSync('projects/sdcorejs-react/package.json', 'utf8')) as {
  version: string;
};
const deployed = process.env.SDCOREJS_PAGES_LIVE === '1';
const prefix = '/sdcorejs-reactjs/';
const site = deployed ? 'https://sdcorejs.github.io' + prefix : prefix;

test('GitHub Pages serves the beta guide and demos under the project path', async ({ page, request }) => {
  const failures: string[] = [];
  page.on('pageerror', (error) => failures.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) failures.push(response.url());
  });
  if (!deployed) {
    // Mount the real preview files under the repository path and reject root-relative requests.
    await page.route('**/*', async (route) => {
      const { pathname } = new URL(route.request().url());
      if (!pathname.startsWith(prefix)) {
        failures.push(pathname);
        return route.abort();
      }
      const response = await request.get('/' + pathname.slice(prefix.length));
      await route.fulfill({ response });
    });
  }

  const response = await page.goto(site + '#start');
  expect(response?.status()).toBe(200);
  const badge = page.locator('header .version');
  await expect(badge).toBeVisible();
  await expect(badge).toHaveText('v' + version);
  await expect(page.getByText(`@sdcorejs/react@${version}`, { exact: true })).toBeVisible();
  await expect(page.locator('pre').filter({ hasText: `sdcorejs-react-${version}.tgz` })).toBeVisible();
  await expect
    .poll(() => page.locator('header img').evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await page.getByRole('link', { name: 'Thử SdButton' }).click();
  await expect(page).toHaveURL(site + '#button');
  await page.reload();
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(page.getByRole('status')).toHaveText('onClick × 1');
  await page.getByRole('button', { name: 'Chế độ tối' }).click();
  await expect(page.locator('main>.sd-core')).toHaveAttribute('data-sd-theme', 'dark');
  await page.goto(site + '#booking');
  await expect(page.getByRole('form', { name: 'Lịch đào tạo' })).toBeVisible();
  expect(failures).toEqual([]);
});
