import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const { version } = JSON.parse(readFileSync('projects/sdcorejs-react/package.json', 'utf8')) as {
  version: string;
};

test('GitHub Pages serves the beta guide and demos under the project path', async ({ page, request }) => {
  const prefix = '/sdcorejs-reactjs/';
  const failures: string[] = [];
  // Mount the real preview files under the repository path and reject root-relative requests.
  await page.route('**/*', async (route) => {
    const { pathname } = new URL(route.request().url());
    if (!pathname.startsWith(prefix)) {
      failures.push(pathname);
      return route.abort();
    }
    const response = await request.get('/' + pathname.slice(prefix.length));
    if (!response.ok()) failures.push(pathname);
    await route.fulfill({ response });
  });

  await page.goto(prefix + '#start');
  const badge = page.locator('header .version');
  await expect(badge).toBeVisible();
  await expect(badge).toHaveText('v' + version);
  await expect(page.getByText(`@sdcorejs/react@${version}`, { exact: true })).toBeVisible();
  await expect(page.locator('pre').filter({ hasText: `sdcorejs-react-${version}.tgz` })).toBeVisible();
  await expect
    .poll(() => page.locator('header img').evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await page.getByRole('link', { name: 'Thử SdButton' }).click();
  await expect(page).toHaveURL(prefix + '#button');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Lưu thay đổi' })).toBeVisible();
  expect(failures).toEqual([]);
});
