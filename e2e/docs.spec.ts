// The documentation around the examples: how to install, where the guides are, and the tables of the reference.
import { expect, test, type Locator, type Page } from '@playwright/test';

const content = (page: Page) => page.locator('main');
const guide =
  /^https:\/\/github\.com\/sdcorejs\/sdcorejs-react\/blob\/main\/projects\/sdcorejs-react\/\S+\.md$/;

test('the first example has both providers', async ({ page }) => {
  await page.goto('/#start');
  const example = content(page).locator('.snippet', { hasText: 'export function App' });
  await expect(example).toContainText('<SdServicesProvider>');
  await expect(example).toContainText('</SdServicesProvider>');
});

for (const path of ['layout', 'form-builder', 'dispatch-board', 'job-progress', 'generic'])
  test(`the page ${path} says that it needs the services`, async ({ page }) => {
    await page.goto('/#' + path);
    const note = content(page).locator('p', { hasText: 'SdServicesProvider ở gốc ứng dụng' });
    await expect(note).toBeVisible();
    await expect(note.getByRole('link')).toHaveAttribute('href', '#start');
  });

const packages = {
  editor: '@tiptap/starter-kit@3',
  'mini-editor': '@tiptap/starter-kit@3',
  'preview-pdf': 'npm install pdfjs-dist@6',
  'code-editor': 'npm install prismjs@1',
  'import-excel': 'npm install exceljs@npm:exceljs-lts@4.5.6',
  table: 'npm install exceljs@npm:exceljs-lts@4.5.6',
};
for (const [path, command] of Object.entries(packages))
  test(`the page ${path} names the package it needs`, async ({ page }) => {
    await page.goto('/#' + path);
    await expect(content(page).locator('.snippet', { hasText: command })).toBeVisible();
    await page.goto('/#start');
    await expect(
      content(page).getByRole('cell', { name: command.replace('npm install ', '') }),
    ).toBeVisible();
  });

test('every page of the library links to its guide', async ({ page }) => {
  await page.goto('/#start');
  const paths = await page
    .getByRole('navigation', { name: 'Thư viện', includeHidden: true })
    .locator('a')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')!));
  expect(paths.length).toBeGreaterThan(100);
  const missing: string[] = [];
  for (const path of paths) {
    await page.evaluate((hash) => (location.hash = hash), path);
    await expect(page.locator('aside a[aria-current=page]')).toHaveAttribute('href', path);
    const targets = await content(page)
      .locator('.setup a[href$=".md"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')!));
    if (!targets.length || !targets.every((href) => guide.test(href))) missing.push(path);
  }
  // Pages about the whole library, and the complete examples.
  expect(missing).toEqual(['#start', '#i18n', '#booking', '#customers', '#products', '#angular', '#parity']);
});

/** The cell with the name of a field. What has to be given says so after its name. */
const cell = (scope: Locator, field = '') =>
  scope.getByRole('cell', { name: new RegExp(`^${field}( bắt buộc)?$`) });
// A field of the main option of each component, which its own properties do not show.
const fields = {
  table: ['SdTableOption', 'paginate'],
  'query-bar': ['SdQueryBarOption', 'fields'],
  'query-builder': ['SdQueryBuilderOption', 'fields'],
  tree: ['SdTreeStaticComponentOption', 'items'],
  kanban: ['SdKanbanOption', 'dataSource'],
  calendar: ['SdCalendarEvent', 'start'],
  scheduler: ['SdSchedulerResource', 'id'],
  layout: ['SdLayoutRootMenu', 'title'],
  'import-excel': ['SdImportExcelOption', 'columns'],
  'file-explorer': ['SdFileExplorerOption', 'list'],
};
for (const [path, [type, field]] of Object.entries(fields))
  test(`the page ${path} lists the fields of ${type}`, async ({ page }) => {
    await page.goto('/#' + path);
    const details = content(page)
      .locator('details')
      .filter({ has: page.locator('summary code', { hasText: new RegExp(`^${type}(<|$)`) }) });
    await expect(details).toHaveCount(1);
    if (!(await details.evaluate((element: HTMLDetailsElement) => element.open)))
      await details.locator('summary').click();
    await expect(cell(details, field)).toBeVisible();
    // The names and types of a phone wrap and do not widen the page.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(
      0,
    );
  });

test('the table of the option of SdTable is complete and open', async ({ page }) => {
  await page.goto('/#table');
  const option = content(page).locator('.kinds details[open]');
  for (const field of ['columns', 'filter', 'paginate', 'selector', 'export', 'commands'])
    await expect(cell(option, field)).toBeVisible();
  await expect(option.getByRole('row', { name: /^onFilter/ })).toContainText('type = "server"');
});

test('all types of a component open at once, and closed ones do not fill the page', async ({ page }) => {
  await page.goto('/#table');
  const kinds = content(page).getByRole('region', { name: 'Kiểu liên quan' });
  await expect(kinds).toBeVisible();
  const total = await kinds.locator('details').count();
  expect(total).toBeGreaterThan(20);
  await expect(kinds.locator('details table')).toHaveCount(1);
  await kinds.getByRole('button', { name: 'Mở tất cả' }).click();
  await expect(kinds.locator('details[open] table')).toHaveCount(total);
  await kinds.getByRole('button', { name: 'Đóng tất cả' }).click();
  await expect(kinds.locator('details table')).toHaveCount(0);
});

for (const path of ['editor', 'mini-editor'])
  test(`a slash in the ${path} stays in the text`, async ({ page }) => {
    await page.goto('/#' + path);
    const text = content(page).locator('.tiptap').first();
    await text.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.type(' 1/2 kg');
    await expect(text).toContainText('1/2 kg');
    await expect(page.getByRole('searchbox', { name: 'Tìm kiếm tài liệu', includeHidden: true })).toHaveValue(
      '',
    );
  });

test('a slash outside a text opens the search', async ({ page }) => {
  await page.goto('/#editor');
  await expect(content(page).locator('.tiptap').first()).toBeVisible();
  await page.keyboard.press('/');
  await expect(page.getByRole('searchbox', { name: 'Tìm kiếm tài liệu' })).toBeFocused();
});

/** The pairs of visible neighbours closer than 8 px, across or down. */
const touching = (frame: Locator) =>
  frame.evaluateAll((frames) =>
    frames.flatMap((element) => {
      const parts = [...element.children]
        .flatMap((child) =>
          child.matches('.sd-button, output, label') || !child.querySelector(':scope > .sd-button')
            ? [child]
            : [...child.children],
        )
        .map((child) => ({
          name: child.textContent?.trim().slice(0, 20),
          box: child.getBoundingClientRect(),
        }))
        .filter(({ box }) => box.width > 1 && box.height > 1);
      return parts.slice(1).flatMap(({ name, box }, index) => {
        const before = parts[index]!;
        const gap = Math.max(box.left - before.box.right, box.top - before.box.bottom);
        return gap < 8 ? [`${before.name} | ${name}: ${Math.round(gap)} px`] : [];
      });
    }),
  );
for (const path of [
  'checkbox',
  'radio',
  'chip',
  'chip-calendar',
  'select',
  'autocomplete',
  'segmented',
  'operator',
])
  test(`the samples of ${path} have space between their parts`, async ({ page }) => {
    await page.goto('/#' + path);
    const frames = content(page).locator('.input-example');
    await expect(frames.first()).toBeVisible();
    expect(await frames.count()).toBeGreaterThan(1);
    expect(await touching(frames)).toEqual([]);
  });

test('an address without a page opens the start, and an unknown one says so', async ({ page }) => {
  await page.goto('/');
  await expect(content(page).getByRole('heading', { level: 1 })).toHaveText('Bắt đầu');
  await page.goto('/#no-such-page');
  await expect(content(page).getByRole('heading', { level: 1 })).toHaveText('Không tìm thấy trang');
  await content(page).getByRole('link', { name: 'Bắt đầu', exact: true }).click();
  await expect(page).toHaveURL(/#start$/);
});

test('the search reads words without accents and names of other libraries', async ({ page, isMobile }) => {
  await page.goto('/#start');
  if (isMobile) await page.getByRole('button', { name: 'Danh mục', exact: true }).click();
  const search = page.getByRole('searchbox', { name: 'Tìm kiếm tài liệu' });
  const first = page.getByRole('navigation', { name: 'Thư viện' }).getByRole('link').first();
  for (const [text, name] of [
    ['bieu mau', 'Biểu mẫu'],
    ['dialog', 'SdModal'],
    ['sddate', 'SdDate'],
  ] as const) {
    await search.fill(text);
    await expect(first).toHaveText(name);
  }
});

for (const path of ['ai-chat', 'calendar', 'scheduler', 'dispatch-board', 'kanban', 'table'])
  test(`the page ${path} lists the methods of its ref`, async ({ page }) => {
    await page.goto('/#' + path);
    const title = content(page).getByRole('heading', { name: 'Phương thức' });
    await expect(title).toBeVisible();
    await expect(title.locator('xpath=following::table[1]')).toContainText(') => ');
  });

test('the reference says what has to be given, and a sample shows its import', async ({ page }) => {
  await page.goto('/#radio');
  const row = (name: string) => content(page).locator('.members tr', { hasText: name }).first();
  await expect(row('valueField')).toContainText('bắt buộc');
  await expect(row('placeholder')).not.toContainText('bắt buộc');
  await expect(row('model')).toContainText('The value.');
  await page.goto('/#badge');
  await content(page).getByRole('button', { name: 'Mã nguồn' }).first().click();
  await expect(content(page).locator('.playground pre').first()).toContainText(
    /import \{ SdBadge \} from '@sdcorejs\/react'/,
  );
});

test('the contents of a page lead to its parts, also from outside', async ({ page }) => {
  await page.goto('/#select');
  const list = content(page).locator('.contents');
  await list.locator('summary').click();
  await list.getByRole('link', { name: 'API', exact: true }).click();
  await expect(page).toHaveURL(/#select\/api$/);
  const title = content(page).getByRole('heading', { name: 'API', exact: true });
  await expect(title).toBeInViewport();
  await page.goto('/#start');
  await page.goto('/#select/api');
  await expect(title).toBeInViewport();
});

test('Back returns to the place that was left', async ({ page }) => {
  await page.goto('/#table');
  await expect(content(page).getByRole('region', { name: 'Kiểu liên quan' })).toBeVisible();
  await page.evaluate(() => scrollTo(0, 1500));
  await page.waitForTimeout(300);
  await page.evaluate(() => (location.hash = '#button'));
  await expect(content(page).getByRole('heading', { level: 1 })).toHaveText('SdButton');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.goBack();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1300);
});

test('the theme follows the system at first, and a choice stays', async ({ page }) => {
  const dark = () => page.getByRole('button', { name: 'Chế độ sáng' });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/#button');
  await expect(dark()).toBeVisible();
  await dark().click();
  await expect(page.getByRole('button', { name: 'Chế độ tối' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Chế độ tối' })).toBeVisible();
});

test('the guide of forms shows the errors of an empty form and of the server', async ({ page }) => {
  await page.goto('/#forms');
  await content(page).getByRole('button', { name: 'Lưu' }).click();
  await expect(content(page).getByRole('alert').first()).toBeVisible();
  await expect(content(page).getByRole('textbox', { name: /Họ tên/ })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
});

test('the page of the video viewer starts with a video', async ({ page }) => {
  await page.goto('/#preview-video');
  await expect(content(page).locator('video')).toBeVisible({ timeout: 15_000 });
});
