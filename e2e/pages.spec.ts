import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const { version } = JSON.parse(readFileSync('projects/sdcorejs-react/package.json', 'utf8')) as {
  version: string;
};
const deployed = process.env.SDCOREJS_PAGES_LIVE === '1';
// The repository rename changes the public project path. Keep both destinations fixed.
const prefix =
  process.env.GITHUB_REPOSITORY === 'sdcorejs/sdcorejs-react' ? '/sdcorejs-react/' : '/sdcorejs-reactjs/';
const site = deployed ? 'https://sdcorejs.github.io' + prefix : prefix;

test('GitHub Pages serves the beta guide and demos under the project path', async ({
  page,
  request,
  isMobile,
}) => {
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
  const height = isMobile ? 44 : 32;
  const day = page.locator('.booking .sd-date .sd-input__control');
  const time = page.locator('.booking .sd-time .sd-input__control');
  await expect(day).toHaveCSS('height', height + 'px');
  await expect(time).toHaveCSS('height', height + 'px');
  if (!isMobile) expect((await time.boundingBox())!.y).toBeCloseTo((await day.boundingBox())!.y, 1);
  await page.goto(site + '#customers');
  const add = page.getByRole('button', { name: 'Thêm khách hàng' });
  const filter = page.locator('.record-search .sd-input__control');
  await expect(add).toBeEnabled();
  await expect(filter).toHaveCSS('height', height + 'px');
  await expect(add).toHaveCSS('height', height + 'px');
  if (!isMobile) expect((await add.boundingBox())!.y).toBeCloseTo((await filter.boundingBox())!.y, 1);
  await page.goto(site + '#scan-input');
  await expect(page.getByRole('textbox', { name: 'Mã kiện hàng' })).toBeVisible();
  await page.goto(site + '#operator');
  const field = page.locator('.stage .sd-input__field');
  await expect(field.locator('.sd-label--field label')).toHaveText('Địa chỉ');
  await field.getByRole('textbox').click();
  const label = (await field.locator('label').boundingBox())!;
  expect(label.y + label.height).toBeLessThan((await field.locator('.sd-input__control').boundingBox())!.y);
  await page.goto(site + '#table');
  const search = page.locator('.sd-table .sd-search-field').first();
  await search.locator('input').click();
  await expect(search.locator('input')).toHaveCSS('outline-style', 'none');
  await expect(search).not.toHaveCSS('box-shadow', 'none');
  expect(failures).toEqual([]);
});
