import { expect, test, type Locator, type Page } from '@playwright/test';
import { violations as check } from './accessibility.js';

/** The sample keeps its address behind the `#`, so axe takes a link to a page for a broken jump inside this one. */
const violations = async (page: Page) => (await check(page)).filter(({ id }) => id !== 'skip-link');

/** The sample back office in the whole window. */
async function office(page: Page, version: 1 | 2 | 3 | 4, path = '/overview') {
  await page.goto(`/#office/${version}${path}`);
  await expect(page.getByRole('main')).toBeVisible();
  const menu = page.locator('.sd-layout > :first-child');
  return {
    menu,
    main: page.getByRole('main'),
    go: (name: string) => menu.getByRole('link', { name }).first().click(),
    openMenu: () => page.getByRole('button', { name: 'Mở menu' }).first().click(),
    dialog: page.getByRole('dialog'),
  };
}
const heading = (page: Page, name: string) =>
  page.getByRole('main').getByRole('heading', { name, level: 1, exact: true });
/** Neither the window nor the page beside the menu may move sideways. */
const still = (page: Page) =>
  page.evaluate(() => {
    const { scrollWidth, scrollHeight, clientWidth, clientHeight } = document.documentElement;
    return scrollWidth <= clientWidth && scrollHeight <= clientHeight;
  });

test('every menu opens pages and has no accessibility faults', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone has its own menus');
  for (const version of [1, 2, 3, 4] as const) {
    const { menu, go } = await office(page, version, '/orders');
    await expect(heading(page, 'Đơn hàng')).toBeVisible();
    if (version < 3) await menu.getByRole('button', { name: 'Kho hàng' }).click();
    await go('Chuyển kho');
    await expect(heading(page, 'Chuyển kho')).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`#office/${version}/transfer$`));
    if (version === 2) await menu.getByRole('button', { name: 'Kho hàng' }).click();
    await expect(menu.getByRole('link', { name: 'Chuyển kho' }).first()).toHaveAttribute(
      'aria-current',
      'page',
    );
    // "Kiểm kê" needs a permission, which the sample loads and the user has.
    await expect(menu.getByRole('link', { name: 'Kiểm kê' }).first()).toBeVisible();
    expect(await still(page)).toBe(true);
    expect(await violations(page)).toEqual([]);
    await page.goBack();
    await expect(heading(page, 'Đơn hàng')).toBeVisible();
  }
});

test('every phone menu opens over the page and closes with a page', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Phone only');
  for (const version of [1, 2, 3, 4] as const) {
    const { openMenu, dialog } = await office(page, version, '/orders');
    if (version === 2)
      await page.getByRole('navigation').last().getByRole('button', { name: 'Kho hàng' }).click();
    else await openMenu();
    await expect(dialog).toBeVisible();
    if (version === 1) await dialog.getByRole('button', { name: 'Kho hàng' }).click();
    expect(await violations(page)).toEqual([]);
    await dialog.getByRole('link', { name: 'Chuyển kho' }).first().click();
    await expect(dialog).toHaveCount(0);
    await expect(heading(page, 'Chuyển kho')).toBeVisible();
    expect(await still(page)).toBe(true);
    expect(await violations(page)).toEqual([]);
  }
});

test('the table fills the page and the list keeps its place behind a record', async ({ page, isMobile }) => {
  await office(page, 4, '/orders');
  const pager = page.getByRole('main').getByText('1–20 / 60');
  const last = page.getByRole('link', { name: 'DH-1041' });
  await expect(page.getByRole('link', { name: 'DH-1060' })).toBeVisible();
  // On a phone the cards scroll with the page, up to the pager.
  if (!isMobile) await expect(pager).toBeInViewport();
  await last.scrollIntoViewIfNeeded();
  expect(await still(page)).toBe(true);
  await last.click();
  await expect(heading(page, 'Đơn DH-1041')).toBeVisible();
  await expect(page.getByRole('link', { name: 'DH-1060' })).toHaveCount(0);
  expect(await violations(page)).toEqual([]);
  await page.getByRole('link', { name: 'Quay lại' }).click();
  await expect(last).toBeInViewport();
  await expect(last).toBeFocused();
  if (!isMobile) await expect(page.locator('thead').first()).toBeInViewport();
});

test('in a low window the table keeps five rows and its pager, and the page scrolls', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'cards do not fill the page');
  await page.setViewportSize({ width: 1280, height: 420 });
  await office(page, 4, '/orders');
  await expect(page.getByRole('link', { name: 'DH-1060' })).toBeVisible();
  const [table, pager, rows] = await page.locator('.sd-table[data-fill]').evaluate((node) => {
    const bottom = (selector: string) => node.querySelector(selector)!.getBoundingClientRect().bottom;
    return [node.getBoundingClientRect().bottom, bottom('.sd-table__pager'), bottom('.sd-table__scroll')];
  });
  expect(pager).toBeLessThanOrEqual(table!);
  expect(rows).toBeLessThanOrEqual(pager!);
  const fifth = page.locator('tbody tr:not([aria-hidden])').nth(4);
  await page.getByRole('main').getByText('1–20 / 60').scrollIntoViewIfNeeded();
  await expect(page.getByRole('main').getByText('1–20 / 60')).toBeInViewport();
  await expect(fifth).toBeInViewport({ ratio: 1 });
});

test('the search of version 4 works from everywhere', async ({ page, isMobile }) => {
  const { main } = await office(page, 4);
  const input = page.getByRole('combobox', { name: /menu/i });
  if (isMobile) await page.getByRole('button', { name: 'Tìm menu' }).click();
  else {
    await main.click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Control+k');
  }
  await expect(input).toBeFocused();
  await input.fill('don');
  await expect(page.getByRole('option')).toHaveCount(1);
  await input.fill('h');
  await expect(page.getByRole('option').first()).toHaveAttribute('aria-selected', 'true');
  expect(await violations(page)).toEqual([]);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(heading(page, 'Bảo hành')).toBeVisible();
});

test('the menu folds to a rail that stays', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone has no rail');
  const { menu } = await office(page, 4, '/items');
  const width = () => menu.evaluate((element) => element.getBoundingClientRect().width);
  expect(await width()).toBeGreaterThan(240);
  await menu.getByRole('button', { name: 'Thu gọn' }).click();
  await expect.poll(width).toBeLessThan(80);
  await page.reload();
  await expect(menu.getByRole('button', { name: 'Mở rộng' })).toBeVisible();
  await menu.getByRole('button', { name: 'Bán hàng' }).click();
  const flyout = page.getByRole('dialog', { name: 'Bán hàng' });
  await expect(flyout).toBeInViewport({ ratio: 1 });
  await page.mouse.move(900, 500);
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  expect(await violations(page)).toEqual([]);
  await flyout.getByRole('link', { name: 'Bảo hành' }).click();
  await expect(flyout).toHaveCount(0);
  await expect(menu.getByRole('button', { name: 'Bán hàng' })).toBeFocused();
});

test('the account menu and the choice of a store work with the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop only');
  const { menu } = await office(page, 3, '/items');
  const account = menu.getByRole('button', { name: /Nguyễn Thu Hà/ });
  await account.focus();
  await page.keyboard.press('Enter');
  const list = page.getByRole('menu');
  await expect(list).toBeInViewport({ ratio: 1 });
  expect(await violations(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(account).toBeFocused();
  await account.click();
  await list.getByRole('menuitem', { name: 'Đăng xuất' }).click();
  await expect(page.locator('.sd-notify')).toContainText('Đăng xuất');
  const store = menu.getByRole('button', { name: /^Long Biên/ });
  await store.press('Enter');
  const choice = page.getByRole('dialog', { name: /cửa hàng/i });
  await expect(choice).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await choice.getByRole('button', { name: /Cầu Giấy/ }).click();
  await expect(menu.getByRole('button', { name: /^Cầu Giấy/ })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('Cầu Giấy');
  await page.reload();
  await expect(menu.getByRole('button', { name: /^Cầu Giấy/ })).toBeVisible();
});

test('a form asks before it is left, and the built-in pages lead home', async ({ page }) => {
  await office(page, 4, '/orders/new');
  await page.getByLabel('Tên khách hàng').fill('Lan');
  await page.getByRole('link', { name: 'Quay lại' }).click();
  const question = page.getByRole('dialog', { name: 'Rời trang khi chưa lưu?' });
  await question.getByRole('button', { name: 'Ở lại' }).click();
  await expect(question).toHaveCount(0);
  await expect(page.getByLabel('Tên khách hàng')).toHaveValue('Lan');
  await page.getByRole('link', { name: 'Quay lại' }).click();
  await question.getByRole('button', { name: 'Rời trang' }).click();
  await expect(heading(page, 'Đơn hàng')).toBeVisible();
  for (const [path, title, back] of [
    ['/debt', 'Không được phép truy cập', 'Quay lại trang chủ'],
    ['/nowhere', '404 - Trang không tồn tại', 'Quay trở lại'],
  ] as const) {
    await office(page, 4, path);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await page.getByRole('button', { name: back }).click();
    await expect(heading(page, 'Tổng quan')).toBeVisible();
  }
});

test('the table of contents follows the page', async ({ page, isMobile }) => {
  await office(page, 4);
  const contents = page.getByRole('navigation', { name: 'Mục lục' });
  if (isMobile) return expect(contents).toBeHidden();
  const entry = contents.getByRole('button', { name: 'Ghi chú ca trước' });
  await expect(contents.getByRole('button').first()).toHaveAttribute('aria-current', 'true');
  await entry.click();
  await expect(entry).toHaveAttribute('aria-current', 'true');
  await expect(page.getByRole('main').getByText('Xe 29C-118.42')).toBeInViewport();
  expect(await violations(page)).toEqual([]);
});

/** The texts that leave the card around them. */
const outside = (stage: Locator) =>
  stage.locator('.sd-section').evaluateAll((cards) =>
    cards.flatMap((card) => {
      const { right } = card.getBoundingClientRect();
      const range = document.createRange();
      return [...card.querySelectorAll('*')]
        .filter((element) => {
          range.selectNodeContents(element);
          return !element.children.length && range.getBoundingClientRect().right > right + 0.5;
        })
        .map((element) => element.textContent);
    }),
  );

test('the samples of the documentation work inside its page', async ({ page }) => {
  // A second application inside the page also has a second header and main part.
  const inside = async () => (await violations(page)).filter(({ id }) => !id.startsWith('landmark-'));
  await page.goto('/#layout');
  const stage = page.locator('.docs .stage-inner');
  await expect(stage.getByRole('heading', { name: 'Tổng quan', level: 1 })).toBeVisible();
  for (const version of ['1', '2', '3', '4']) {
    await page.getByRole('group', { name: 'Phiên bản' }).getByRole('button', { name: version }).click();
    await expect(stage.locator(`.sd-layout[data-version='${version}']`)).toBeVisible();
    // The frame is narrower than the window, so the cards of the overview need its whole width.
    await expect(stage.getByRole('main').getByText('Trường THPT Lê Quý Đôn')).toBeVisible();
    expect(await outside(stage)).toEqual([]);
    // The styles of the documentation around it leave the page beside the menu alone.
    const main = (await stage.getByRole('main').boundingBox())!;
    expect(await stage.locator('.sd-page').boundingBox()).toMatchObject({
      x: main.x,
      y: main.y,
      width: main.width,
    });
  }
  expect(await inside()).toEqual([]);
  await page.goto('/#page-list');
  await stage.getByRole('link', { name: 'SP-203' }).click();
  await expect(page.locator('.feedback')).toContainText('/products/SP-203');
  await stage.getByRole('link', { name: 'Quay lại' }).click();
  await page.getByRole('group', { name: 'Mở chi tiết' }).getByRole('button', { name: 'Ngăn kéo' }).click();
  await stage.getByRole('link', { name: 'SP-203' }).click();
  await expect(stage.getByRole('heading', { name: 'Kệ sách 5 tầng' })).toBeVisible();
  await expect(stage.getByRole('heading', { name: 'Hàng hóa', level: 1 })).toBeVisible();
  expect(await inside()).toEqual([]);
  await page.goto('/#page');
  await expect(stage.getByRole('heading', { name: 'Hợp đồng HD-2026-118' })).toBeVisible();
  expect(await inside()).toEqual([]);
});
