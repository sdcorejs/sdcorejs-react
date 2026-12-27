import { expect, test, type Locator, type Page } from '@playwright/test';
import { violations } from './accessibility.js';

const feedback = (page: Page) => page.locator('.feedback');
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const choose = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
/** Nothing loads any more. */
const loaded = async (page: Page, component: string) => {
  await expect(page.locator(component).first()).toBeVisible();
  await expect(page.locator(`${component} [role=progressbar], ${component} [aria-busy=true]`)).toHaveCount(0);
};
const middle = async (target: Locator) => {
  const { x, y, width, height } = (await target.boundingBox())!;
  return { x: x + width / 2, y: y + height / 2, width, height };
};
/** Away from the bar of the page, which covers what is at the top. */
const show = (target: Locator) =>
  target.evaluate((element) => element.scrollIntoView({ block: 'center', inline: 'nearest' }));
async function drag(page: Page, from: Locator, to: { x: number; y: number }) {
  await show(from);
  const start = await middle(from);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 5, start.y + 5);
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}
/** One finger. `hold` is the time before it moves. */
async function finger(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  hold: number,
) {
  const session = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number }[]) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  await send('touchStart', [from]);
  await page.waitForTimeout(hold);
  for (let step = 1; step <= 8; step++) {
    await send('touchMove', [
      { x: from.x + ((to.x - from.x) * step) / 8, y: from.y + ((to.y - from.y) * step) / 8 },
    ]);
    await page.waitForTimeout(30);
  }
  await send('touchEnd', []);
  await session.detach();
}

for (const theme of ['light', 'dark']) {
  const pages: Record<string, (page: Page, check: (what: string) => Promise<void>) => Promise<void>> = {
    async calendar(page, check) {
      for (const view of ['month', 'week', 'day', 'agenda']) {
        await loaded(page, '.sd-calendar');
        const choice = page.locator(`.sd-calendar [data-view-option=${view}]`);
        // Seven days have no room on a phone.
        if (view === 'week' && !(await choice.count())) continue;
        await choice.click();
        await loaded(page, '.sd-calendar');
        await check(view);
      }
    },
    async scheduler(page, check) {
      for (const view of ['week', 'month', 'day']) {
        await loaded(page, '.sd-scheduler');
        await page.locator(`.sd-scheduler [data-view-option=${view}]`).click();
        await loaded(page, '.sd-scheduler');
        await check(view);
      }
      await choose(page, 'Bảng công');
      await loaded(page, '.sd-scheduler');
      await check('sheet');
    },
    async 'dispatch-board'(page, check) {
      await loaded(page, '.sd-dispatch-board');
      await check('board');
    },
    async kanban(page, check) {
      await expect(page.locator('[data-card-id="DH-1070"]')).toBeVisible();
      await check('items');
      await choose(page, 'Nạp từng trang');
      await expect(page.locator('.sd-kanban [data-card-id="DH-1200"]')).toBeVisible();
      await check('pages');
    },
    async timeline(_page, check) {
      await check('history');
    },
    async 'org-chart'(_page, check) {
      await check('chart');
    },
    async 'map-panel'(page, check) {
      await page.locator('.sd-map-panel').getByRole('option').first().click();
      await check('map');
      await choose(page, 'Bị lỗi');
      await check('broken map');
      await choose(page, 'Tắt');
      await check('no map');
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
        expect.soft(await violations(page), what).toEqual([]);
        expect.soft(await fits(page), what).toBeLessThanOrEqual(0);
      });
      expect(errors).toEqual([]);
    });
}

test('an appointment moves with the mouse and goes back when the backend refuses', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The phone has its own test');
  await page.goto('/#calendar');
  const event = page.locator('[data-event-id=a1]');
  await expect(event).toBeVisible();
  await show(event);
  const first = await middle(event);
  const hour = first.height / 1.5;
  await drag(page, event, { x: first.x, y: first.y + hour });
  await expect(event).toHaveAttribute('data-pending', 'true');
  await expect(feedback(page)).toContainText(/Đã dời Đo nhà anh Quân: .* 10:00:00/);
  await expect(event).toHaveAttribute('data-start', /10:00:00$/);

  await choose(page, 'Từ chối');
  await show(event);
  const second = await middle(event);
  await drag(page, event, { x: second.x + second.width, y: second.y });
  await expect(feedback(page)).toContainText('Không dời được Đo nhà anh Quân (rejected)');
  await expect(event).toHaveAttribute('data-start', /10:00:00$/);
  await expect(page.locator('[data-band]')).toContainText('Không dời được sự kiện.');

  await choose(page, 'Đồng ý');
  const edge = page.locator('[data-event-id=a4] [data-resize-handle]');
  await show(edge);
  const end = await middle(edge);
  await drag(page, edge, { x: end.x, y: end.y + hour });
  await expect(page.locator('[data-event-id=a4]')).toHaveAttribute('data-end', /12:30:00$/);
});

test('an occurrence asks how far a change goes', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone has its own test');
  await page.goto('/#calendar');
  const event = page.locator('[data-event-id=a6]');
  await event.focus();
  await page.keyboard.press('Alt+ArrowDown');
  const question = page.getByRole('alertdialog');
  await expect(question).toContainText('Kiểm kho');
  await expect(question.getByRole('button').first()).toBeFocused();
  expect(await violations(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(question).toHaveCount(0);
  await expect(event).toBeFocused();
  await expect(event).toHaveAttribute('data-start', /13:30:00$/);
  await page.keyboard.press('Alt+ArrowDown');
  await question.getByRole('button', { name: 'Tất cả' }).click();
  await expect(feedback(page)).toContainText('Đã dời Kiểm kho');
});

test('a finger scrolls the calendar, creates with a tap and lifts after a press', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Phone only');
  await page.goto('/#calendar');
  await page.locator('.sd-calendar [data-view-option=day]').click();
  const grid = page.locator('.sd-calendar [data-region=time-grid]');
  const scroller = page.locator('.sd-calendar [data-region=scroller]');
  await loaded(page, '.sd-calendar');
  await show(scroller);
  const area = await middle(scroller);
  const top = () => scroller.evaluate((element) => element.scrollTop);
  /** A swipe goes on for a while after the finger has left. */
  const still = () =>
    scroller.evaluate(async (element) => {
      for (let last = NaN, same = 0; same < 10;) {
        await new Promise(requestAnimationFrame);
        same = element.scrollTop === last ? same + 1 : 0;
        last = element.scrollTop;
      }
    });
  const before = await top();
  await finger(page, area, { x: area.x, y: area.y + 120 }, 0);
  await expect.poll(top).toBeLessThan(before);
  await expect(feedback(page)).toContainText('Chưa có thay đổi');
  await still();

  // An hour of the evening is free on every day.
  await scroller.evaluate((element) => (element.scrollTop = element.scrollHeight));
  await still();
  const field = (await grid.boundingBox())!;
  const hour = field.height / 24;
  await page.touchscreen.tap(area.x + 40, field.y + hour * 20.2);
  const made = page.locator('[data-event-id^="new-"]').first();
  await expect(made).toHaveAttribute('data-start', /20:00:00$/);
  await expect(made).not.toHaveAttribute('data-pending', /./);
  // The chosen appointment has a wide edge below to change its end. It covers all of a short one.
  const start = (await made.boundingBox())!;
  const press = { x: start.x + start.width / 2, y: start.y + 8 };
  await finger(page, press, { x: press.x, y: press.y + hour }, 550);
  await expect(made).toHaveAttribute('data-end', /21:30:00$/);
  await finger(page, press, { x: press.x, y: press.y + hour }, 550);
  await expect(feedback(page)).toContainText(/Đã dời Hẹn mới: .* 21:00:00/);
});

test('a trip goes to a vehicle that can carry it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone has its own test');
  await page.goto('/#scheduler');
  const trip = page.locator('[data-event-id=x2]');
  const track = (id: string) => page.locator(`[data-track][data-resource-id=${id}]`);
  await expect(trip).toBeVisible();
  await show(trip);
  const from = await middle(trip);
  await drag(page, trip, { x: from.x, y: (await middle(track('v3'))).y });
  await expect(feedback(page)).toContainText('Đã dời DH-1044 Long Biên: 30H-551.09');
  await expect(track('v3').locator('[data-event-id=x2]')).toBeVisible();

  // The small truck does not take 1.2 tonnes: the trip passes it.
  const heavy = page.locator('[data-event-id=x1]');
  await show(heavy);
  const place = await middle(heavy);
  await drag(page, heavy, { x: place.x, y: (await middle(track('v2'))).y });
  await expect(track('v1').locator('[data-event-id=x1]')).toBeVisible();
  await heavy.focus();
  await page.keyboard.press('Alt+ArrowDown');
  await expect(feedback(page)).toContainText('Đã dời DH-1041 Hoàng Mai: 30H-551.09');
  await expect(track('v3').locator('[data-event-id=x1]')).toBeFocused();
});

test('a group folds and a cell of the sheet is chosen with the keys', async ({ page }) => {
  // Tuesday to Friday have something in the sheet.
  await page.clock.setFixedTime(new Date(2026, 5, 10, 10));
  await page.goto('/#scheduler');
  await loaded(page, '.sd-scheduler');
  await page.getByRole('button', { name: 'Xe tải, 3 tài nguyên' }).click();
  await expect(page.locator('[data-row][data-resource-id=v1]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Xe tải, 3 tài nguyên' }).click();
  await expect(page.locator('[data-row][data-resource-id=v1]')).toBeVisible();
  await choose(page, 'Bảng công');
  await loaded(page, '.sd-scheduler');
  await page.locator('.sd-scheduler [role=grid]').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(feedback(page)).toHaveText('Lê Thị Hạnh, 2026/06/11');
});

test('an order is planned with a suggestion and with two clicks, and goes back', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The phone has its own test');
  test.slow();
  // The queue stands beside the plan when the board has 900px.
  await page.setViewportSize({ width: 1500, height: 1000 });
  await page.goto('/#dispatch-board');
  const board = page.locator('.sd-dispatch-board');
  const job = (id: string) => board.locator(`[data-job-id="${id}"]`);
  const track = (id: string) => board.locator(`[data-track][data-resource-id=${id}]`);
  await loaded(page, '.sd-dispatch-board');

  await job('DH-1061').hover();
  await job('DH-1061').getByRole('button').last().click();
  await expect(page.getByRole('menuitem').first()).toBeVisible();
  await expect(page.getByRole('menuitem', { name: /Tiện đường/ })).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.getByRole('menuitem', { name: /Tiện đường/ }).click();
  await expect(feedback(page)).toContainText(/Đã xếp DH-1061 .* 10:00:00/);
  await expect(job('DH-1061')).toHaveCount(0);
  await expect(track('v1').locator('[data-event-id="DH-1061"]')).toBeVisible();

  // Pick up with a click: a truck that is too small says why.
  await job('DH-1063').getByRole('button').first().click();
  await expect(feedback(page)).toContainText('Đang xếp DH-1063');
  await expect(board).toContainText('xe chở 1 tấn, đơn nặng 3 tấn');
  expect(await violations(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(feedback(page)).toContainText('Không xếp đơn nào');

  await job('DH-1062').getByRole('button').first().click();
  await expect(feedback(page)).toContainText('Đang xếp DH-1062');
  const place = await middle(track('v2'));
  await page.mouse.click(place.x, place.y);
  await expect(track('v2').locator('[data-event-id="DH-1062"]')).toBeVisible();
  await expect(feedback(page)).toContainText('Đã xếp DH-1062');

  // Back to the queue, after a question.
  await track('v2').locator('[data-event-id="DH-1062"]').focus();
  await page.keyboard.press('Delete');
  const question = page.getByRole('dialog');
  await expect(question).toContainText('DH-1062');
  await question.getByRole('button', { name: 'Trả về hàng chờ' }).click();
  await expect(job('DH-1062')).toBeVisible();
  await expect(track('v2').locator('[data-event-id="DH-1062"]')).toHaveCount(0);
});

test('on a phone the queue opens over the plan and an order is placed with two taps', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Phone only');
  await page.clock.setFixedTime(new Date(2026, 5, 10, 10));
  await page.goto('/#dispatch-board');
  const board = page.locator('.sd-dispatch-board');
  await loaded(page, '.sd-dispatch-board');
  await board.getByRole('button', { name: /Hàng chờ \(5\)/ }).tap();
  const job = board.locator('[data-job-id="DH-1062"]');
  await expect(job).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await job.getByRole('button').first().tap();
  await expect(feedback(page)).toContainText('Đang xếp DH-1062');
  // The first truck has no order at the right edge of the screen, about 10:30.
  const track = board.locator('[data-track][data-resource-id=v1]');
  await show(track);
  const box = (await track.boundingBox())!;
  const area = (await board.boundingBox())!;
  await page.touchscreen.tap(area.x + area.width - 40, box.y + box.height / 2);
  await expect(feedback(page)).toContainText('Đã xếp DH-1062');
});

test('a card changes its column with the mouse, the keys and its menu', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone has its own test');
  await page.goto('/#kanban');
  const card = (id: string) => page.locator(`[data-card-id="${id}"]`);
  const column = (id: string) => page.locator(`[data-column-id=${id}]`);
  await expect(card('DH-1070')).toBeVisible();
  await show(card('DH-1070'));
  await drag(page, card('DH-1070'), await middle(column('making')));
  await expect(feedback(page)).toContainText('Đã chuyển DH-1070 sang Đang đóng');
  await expect(column('making').locator('[data-card-id="DH-1070"]')).toBeVisible();

  await column('making').locator('[data-card-id="DH-1070"] [data-kanban-card-main]').focus();
  await page.keyboard.press('Alt+ArrowRight');
  await expect(feedback(page)).toContainText('Đã chuyển DH-1070 sang Sơn và kiểm tra');
  await expect(column('paint').locator('[data-card-id="DH-1070"] [data-kanban-card-main]')).toBeFocused();

  await choose(page, 'Từ chối');
  await card('DH-1069').hover();
  await card('DH-1069')
    .getByRole('button', { name: /Tùy chọn di chuyển/ })
    .click();
  await expect(page.getByRole('menuitem').first()).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.getByRole('menuitem', { name: 'Chuyển đến Đã giao' }).click();
  await expect(feedback(page)).toContainText('Không chuyển được DH-1069 (rejected)');
  await expect(column('new').locator('[data-card-id="DH-1069"]')).toContainText('Thao tác chuyển bị từ chối');

  await choose(page, 'Đồng ý');
  await page
    .getByRole('switch', { name: 'Có thứ tự trong cột' })
    .or(page.getByLabel('Có thứ tự trong cột'))
    .first()
    .click();
  await column('new').locator('[data-card-id="DH-1068"] [data-kanban-card-main]').focus();
  await page.keyboard.press('Alt+ArrowUp');
  await expect(column('new').locator('[data-card-id]').first()).toHaveAttribute('data-card-id', 'DH-1068');
});

test('a card is found, a column folds and its next page loads', async ({ page }) => {
  await page.goto('/#kanban');
  await page.getByRole('textbox', { name: 'Tìm thẻ' }).fill('hiên nhà');
  await expect(page.locator('[data-column-id=new] [data-card-id]')).toHaveCount(1);
  await page.getByRole('textbox', { name: 'Tìm thẻ' }).fill('');
  await page.getByRole('button', { name: 'Thu gọn Mới nhận' }).click();
  await expect(page.locator('[data-column-id=new] [data-card-id]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Mở rộng Mới nhận' })).toBeFocused();
  await page.getByRole('button', { name: 'Mở rộng Mới nhận' }).click();
  await choose(page, 'Nạp từng trang');
  const cards = page.locator('[data-column-id=new] [data-card-id]');
  await expect(cards).toHaveCount(6);
  await page
    .locator('[data-column-id=new]')
    .getByRole('button', { name: /Xem thêm/ })
    .click();
  await expect(cards).toHaveCount(12);
});

test('a finger scrolls the board and lifts a card after a press', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Phone only');
  await page.goto('/#kanban');
  const card = page.locator('[data-column-id=new] [data-card-id="DH-1069"]');
  const board = page.locator('.sd-kanban__board');
  await expect(card).toBeVisible();
  await show(card);
  const left = () => board.evaluate((element) => element.scrollLeft);
  const start = await middle(card);
  await finger(page, start, { x: start.x - 90, y: start.y }, 0);
  await expect.poll(left).toBeGreaterThan(20);
  await expect(feedback(page)).toContainText('Chưa có thay đổi');
  await board.evaluate((element) => (element.scrollLeft = 0));
  await page.waitForTimeout(300);
  const held = await middle(card);
  const target = (await page.locator('[data-column-id=making]').boundingBox())!;
  await finger(page, held, { x: target.x + 25, y: held.y }, 550);
  await expect(feedback(page)).toContainText('Đã chuyển DH-1069 sang');
});

test('the history loads older pages and shows a long change on request', async ({ page }) => {
  await page.goto('/#timeline');
  const timeline = page.locator('.sd-timeline');
  await expect(timeline).toContainText('đã sửa đơn');
  await expect(timeline).toContainText('Hôm nay');
  await timeline.getByRole('button', { name: '+1 thay đổi khác' }).click();
  await expect(timeline).toContainText('Gỗ sồi, sơn mờ');
  await choose(page, 'Nạp từng trang');
  await timeline.getByRole('button', { name: /Xem thêm/ }).click();
  await expect(timeline).toContainText('Trao đổi số 1 với khách.');
});

test('a branch of the org chart closes and opens', async ({ page }) => {
  await page.goto('/#org-chart');
  const chart = page.locator('.sd-org-chart');
  await expect(chart).toContainText('Phạm Minh Đức');
  await chart.getByRole('button', { name: /Nguyễn Văn Sơn/ }).click();
  await expect(feedback(page)).toContainText('Thu gọn Nguyễn Văn Sơn');
  await expect(chart).not.toContainText('Phạm Minh Đức');
  await chart.getByRole('button', { name: /Nguyễn Văn Sơn/ }).click();
  await expect(chart).toContainText('Phạm Minh Đức');
});

test('the list and the map choose the same vehicle', async ({ page, isMobile }) => {
  // The list stands beside the map when there is room.
  if (!isMobile) await page.setViewportSize({ width: 1500, height: 1000 });
  await page.goto('/#map-panel');
  const option = (name: string) => page.getByRole('option', { name: new RegExp(name) });
  await option('29C-207.15').click();
  await expect(option('29C-207.15')).toHaveAttribute('aria-selected', 'true');
  await expect(feedback(page)).toContainText('Đã chọn 29C-207.15 từ danh sách');
  await expect(page.getByText('Tài xế: Vũ Đình Nam')).toBeVisible();
  if (isMobile) await page.locator('.sd-map-panel').getByText('Bản đồ', { exact: true }).click();
  const marker = page.locator('.sketch-map').getByRole('button', { name: '29C-207.15' });
  await expect(marker).toHaveAttribute('data-active', '');
  await expect(marker).toHaveAttribute('data-stale', '');
  await page.locator('.sketch-map').getByRole('button', { name: '30H-551.09' }).click();
  await expect(feedback(page)).toContainText('Đã chọn 30H-551.09 từ bản đồ');
  await expect(page.getByText('Tài xế: Ngô Quang Huy')).toBeVisible();
});
