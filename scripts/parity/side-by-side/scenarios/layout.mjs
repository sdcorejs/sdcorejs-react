// The layout: what each sidebar shows, where its menu goes, and what it keeps for the next visit.

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

/** Words that differ on purpose. What is left must be the same. */
const mend = (json, react) => {
  const state = JSON.parse(json);
  // One text can be cut into parts.
  if (Array.isArray(state) && state.every((text) => typeof text === 'string'))
    return JSON.stringify(state.join(' ').replace('Thêm menu', 'Thêm').split(' '));
  if (!Array.isArray(state?.controls)) return json;
  const names = react
    ? { 'Nhà Mộc': 'Trang chủ', 'Xóa nội dung tìm kiếm': null, Đóng: null }
    : { 'Tìm trong tất cả menu': 'Tìm trong menu', 'Thêm menu': 'Thêm', 'Đóng menu': null, Đóng: null };
  state.controls = state.controls
    .map((control) => (control in names ? names[control] : control))
    .filter((control) => control !== null);
  return JSON.stringify(state);
};
const sorted = (json) => {
  const state = JSON.parse(json);
  if (Array.isArray(state) && typeof state[0] === 'string') return JSON.stringify(state.sort());
  // The rail of React is complete before its panel, and says which module is open.
  state.controls = state.controls
    ?.map((control) =>
      control.replace(/^([^|]*) \| pressed=true$/, (all, name) => (name.startsWith('Bỏ ghim') ? all : name)),
    )
    .sort();
  return JSON.stringify(state);
};

/** Texts of one line that belong together, as [text, left, middle]. */
const lines = (json) =>
  JSON.parse(json).reduce((out, [text, x, y, width, height]) => {
    const last = out.at(-1);
    if (last && last.y === y && Math.abs(last.end - x) <= 6)
      Object.assign(last, { text: last.text + text, end: x + width });
    else out.push({ text, x, y, end: x + width, middle: y + height / 2 });
    return out;
  }, []);
/** The same texts in the same order, at most so many pixels away. */
const near = (a, r, across, down) => {
  const [from, to] = [lines(a), lines(r)];
  const bare = ({ text }) => text.replace(/\s/g, '');
  return (
    from.length === to.length &&
    from.every((one) => {
      const other = to.find((item) => bare(item) === bare(one) && Math.abs(item.x - one.x) <= across);
      return other && Math.abs(other.middle - one.middle) <= down;
    })
  );
};

export function accept(result) {
  const looks = {
    page: [8, 140, 'a section of React is higher, and there are 16px between two of them'],
    look: [12, 60, 'the rows of versions 1 to 3 are a little lower in React'],
    lookPhone: [12, 90, 'the rows of versions 1 to 3 have another height in React'],
  };
  result.accept('pageList', 'the header of the table has another height, up to 12 pixels', (_, a, r) => {
    const parts = (json) => {
      const { list, table, area, ...rest } = JSON.parse(json) ?? {};
      return { sizes: [list, table, area].flat(), rest: JSON.stringify(rest) };
    };
    if (!a.startsWith('{"list"') || !r.startsWith('{"list"')) return false;
    const [from, to] = [parts(a), parts(r)];
    return from.rest === to.rest && from.sizes.every((size, index) => Math.abs(size - to.sizes[index]) <= 12);
  });
  for (const [name, [across, down, reason]] of Object.entries(looks))
    result.accept(name, reason, (_, a, r) => a.startsWith('[[') && near(a, r, across, down));
  const reason =
    'React names the link of the logo after the application, closes with a press outside instead of a button, and can clear every search; the search of version 3 is only translated in React';
  for (const name of Object.keys(scenarios)) {
    if (/^(v|phone|account|change|context)/.test(name))
      result.accept(name, reason, (_, a, r) => mend(a, false) === mend(r, true));
  }
  for (const name of ['v1', 'account1', 'change', 'context', 'contextTabs'])
    result.accept(
      name,
      'in version 1 React says which module is open; a panel follows its button in the order of Tab',
      (_, a, r) => sorted(mend(a, false)) === sorted(mend(r, true)),
    );
  result.accept(
    'change',
    'Angular forgets the pins and the recent pages of entries that are missing for a while, for example before the permissions are loaded. React keeps them',
    (step, a, r) =>
      (step === 'stored' && r.includes('id:count') && !a.includes('id:count')) ||
      (step === 'all entries again' && r.includes('Bỏ ghim Kiểm kê') && !a.includes('Bỏ ghim')),
  );
  const own = (json) => json.replace(/\b([0-9a-f]{8}-[0-9a-f-]{27}|menu(-\d+)+)\b/g, 'ID');
  result.accept(
    'functions',
    'a group without any name gets the same id each time in React, and a new one in Angular',
    (_, a, r) => own(a) === own(r),
  );
  result.accept(
    'functions',
    'of two entries with one id the first counts in React. Angular takes the last in this function and the first in the others',
    (step) => step.startsWith('selectPrimaryMenuGroups'),
  );
  result.accept(
    'phone1',
    'on a page outside the menu, the phone names the application in React, and it leaves the open module of a wide window as it was. Angular names the last module',
    (step, a, r) =>
      (step === 'stored' && r === '[]') ||
      (/ \/(elsewhere)?$/.test(step) &&
        r.replaceAll('"Nhà Mộc"', '"X"') ===
          a
            .replace(/^(\[)?"(Tổng quan|Bán hàng)"/, '$1"X"')
            .replace(/("\/\w*",)"(Tổng quan|Bán hàng)"/, '$1"X"')),
  );
  result.accept(
    'phone1',
    'the card of the open page is open in React, on every level',
    (step, a, r) => step === 'drawer at /price/whole' && r.replace(/"Đơn hàng".*"Giá sỉ",/, '') === a,
  );
  result.accept(
    'v2',
    'Escape gives the focus back to the group of the rail in React. Angular loses it',
    (step, a, r) => step === 'focus' && a === '"nothing"' && r === '"Bán hàng"',
  );
  result.accept(
    'v2lock',
    'the preview of a group closes in React when the pointer goes from the rail straight to the page. In Angular it stays until the pointer was on it',
    (step, a, r) => step === 'away' && a.includes('Đóng menu') && !r.includes('expanded'),
  );
  result.accept(
    'v3',
    'the results take the place of the pins and the recent pages in React, as in version 4',
    (step, a, r) =>
      (step === 'search' &&
        JSON.parse(mend(r, true)).controls.every((control) =>
          JSON.parse(mend(a, false)).controls.includes(control),
        )) ||
      (step === 'nothing found' && a.includes('Không tìm thấy menu') && r.includes('Không có menu khớp')),
  );
  result.accept(
    'v4',
    'the panel of a group follows its button in React, also in the order of Tab',
    (step, a, r) => step === 'flyout' && sorted(a) === sorted(r),
  );
  result.accept(
    'v3',
    'the folded sidebar marks the open page in React',
    (step, a, r) => mend(a, false) === mend(r, true).replace('"Dự báo | current=page"', '"Dự báo"'),
  );
}

const menus = [
  { id: 'overview', title: 'Tổng quan', path: '/overview', icon: 'home', permission: true },
  {
    id: 'sales',
    title: 'Bán hàng',
    icon: 'shopping_cart',
    section: 'Vận hành',
    children: [
      {
        id: 'orders',
        title: 'Đơn hàng',
        path: '/orders',
        permission: 'ORDER',
        badge: { value: 3, color: 'primary' },
      },
      { id: 'returns', title: 'Trả hàng', path: '/orders/returns', permission: true },
      { id: 'secret', title: 'Bí mật', path: '/secret', permission: 'NEVER' },
      {
        id: 'price',
        title: 'Bảng giá',
        children: [
          { id: 'retail', title: 'Giá lẻ', path: '/price/retail', permission: true },
          { id: 'whole', title: 'Giá sỉ', path: '/price/whole', permission: true },
        ],
      },
    ],
  },
  {
    id: 'stock',
    title: 'Kho',
    icon: 'inventory',
    section: 'Vận hành',
    children: [
      { id: 'move', title: 'Chuyển kho', path: '/stock/move', permission: true, badge: { value: 12 } },
      {
        id: 'count',
        title: 'Kiểm kê',
        path: '/stock/count',
        permission: true,
        status: { label: 'Đang chạy', tone: 'success', live: true },
      },
    ],
  },
  {
    id: 'forecast',
    title: 'Dự báo',
    path: '/forecast',
    icon: 'bar_chart',
    permission: true,
    section: 'Phân tích',
    comingSoon: true,
  },
  { id: 'guide', title: 'Hướng dẫn', path: 'https://example.com/guide', icon: 'help', permission: true },
  {
    id: 'settings',
    title: 'Cài đặt',
    icon: 'settings',
    placement: 'bottom',
    defaultCollapsed: true,
    children: [{ id: 'members', title: 'Thành viên', path: '/settings/members', permission: true }],
  },
];
const userInfo = {
  fullName: 'Nguyễn Văn An',
  email: 'an@example.com',
  username: 'an',
  role: { text: 'Quản lý', icon: 'badge', color: 'success' },
};

/** Parts that a user can press, by what a user reads. */
const CONTROLS = 'a, button, [role=button], [role=menuitem], [role=option], input:not([aria-hidden=true])';
const inside = `
  const icons = 'mat-icon, .material-icons-outlined, .material-symbols-outlined, svg';
  const words = (node) => {
    const copy = node.cloneNode(true);
    for (const part of copy.querySelectorAll(icons + ', sd-avatar, .sd-avatar, [class*=initial], [role=tooltip], script, style')) part.remove();
    const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
    const parts = [];
    while (walker.nextNode()) parts.push(walker.currentNode.data);
    return parts.join(' ').replace(/\\s+/g, ' ').trim();
  };
  const name = (node) =>
    (node.getAttribute('aria-label') || words(node) || node.getAttribute('placeholder') || '').replace(/\\s+/g, ' ').trim();
  const seen = (node) => {
    const { width, height, left, right } = node.getBoundingClientRect();
    return right > 0 && left < innerWidth && width > 1 && height > 1 && node.checkVisibility({ visibilityProperty: true }) && !node.closest('[inert]');
  };
  /** Nothing lies over it. */
  const free = (node) => {
    const { x, y, width, height } = node.getBoundingClientRect();
    const top = document.elementFromPoint(x + width / 2, y + height / 2);
    return !top || node.contains(top);
  };
  const controls = [...document.querySelectorAll(${JSON.stringify(CONTROLS)})].filter(seen);
`;

const kit = ({ page, step }) => {
  const wait = (ms) => page.waitForTimeout(ms);
  const events = () => page.evaluate(() => window.sd.events.splice(0));
  const show = async (demo, props) => {
    await page.evaluate(([demo, props]) => window.sd.show(demo, props), [demo, props]);
    await wait(400);
  };
  const patch = async (props) => {
    await page.evaluate((props) => window.sd.patch(props), props);
    await wait(400);
  };
  const read = (body, data) =>
    page.evaluate(([code, data]) => new Function('data', code)(data), [inside + body, data]);
  /** What is on the screen: the address, and every control with its state. */
  const screen = () =>
    read(`return {
      url: location.pathname + location.search,
      controls: controls.map((node) => {
        const state = ['current', 'expanded', 'pressed', 'disabled', 'selected']
          .map((key) => [key, node.getAttribute('aria-' + key)])
          .filter(([, value]) => value !== null && value !== 'false')
          .map((pair) => pair.join('='));
        return [name(node), ...state].join(' | ');
      }),
    };`);
  const texts = () =>
    read(`const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const parts = [];
      while (walker.nextNode()) {
        const node = walker.currentNode.parentElement;
        const text = walker.currentNode.data.replace(/\\s+/g, ' ').trim();
        if (text && !node.closest(icons + ', script, style, title') && seen(node)) parts.push(text);
      }
      return parts;`);
  const find = async (label, nth = 0) => {
    // Version 3 of Angular has one text for its search that is not translated.
    const labels = [label].flat().concat(label === 'Tìm trong menu' ? 'Tìm trong tất cả menu' : []);
    const index = await read(
      `const all = [...document.querySelectorAll(${JSON.stringify(CONTROLS)})];
       return all.indexOf(controls.filter((node) => data[0].includes(name(node)) && free(node))[data[1]]);`,
      [labels, nth],
    );
    if (index < 0) throw new Error('No control ' + label);
    return page.locator(CONTROLS).nth(index);
  };
  /** Press the nth control with this name. */
  const press = async (label, nth, ms = 350) => {
    await (await find(label, nth)).click();
    await wait(ms);
  };
  const hover = async (label, nth, ms = 450) => {
    await (await find(label, nth)).hover();
    await wait(ms);
  };
  /** The pin of an entry shows when the pointer is on the entry. */
  const pin = async (label, nth) => {
    await hover(label, nth);
    await press('Ghim ' + label);
  };
  const type = async (label, value) => {
    await (await find(label)).fill(value);
    await wait(350);
  };
  const focus = () =>
    read(`const node = document.activeElement; return node === document.body ? 'nothing' : name(node);`);
  /**
   * What stays for the next visit, without the time. Angular also writes what is empty or the default; that says the
   * same as nothing.
   */
  const stored = () =>
    page.evaluate(() =>
      Object.entries(localStorage)
        .flatMap(([key, value]) => {
          // What was removed leaves a note for the other tabs.
          if (JSON.parse(value).kind !== 'value') return [];
          const { root, nodes } = JSON.parse(JSON.parse(value).payload);
          const open = (part) => {
            if (!part || typeof part !== 'object' || !('$ref' in part)) return part;
            const node = nodes[part.$ref];
            if (node.type === 'date') return 'date';
            if (node.type === 'array') return node.values.map(open);
            return Object.fromEntries(node.entries.map(([name, item]) => [name, open(item)]));
          };
          const { data } = open(root);
          const text = JSON.stringify(data);
          const name = key.slice(20, 28);
          // Angular never reads the last one.
          const empty = ['[]', '""', '{"2":{"locked":false}}'].includes(text) || name === '6e7302d3';
          return empty ? [] : [[name, data]];
        })
        .sort(([a], [b]) => a.localeCompare(b)),
    );
  const go = async (url) => {
    await page.evaluate((url) => window.tabs.go(url), url);
    await wait(300);
  };
  const start = async (sidebar, { size, menus: own = menus, ...more } = {}) => {
    if (size) await page.setViewportSize(size);
    // The pages of the menu that lie outside.
    await page.context().route('https://example.com/**', (route) => route.fulfill({ body: 'outside' }));
    await page.evaluate(
      async ([sidebar, userInfo, more]) => {
        const say = (name) => () => void window.sd.events.push(name);
        const service = window.sd.pagePermission({ loadPermissions: () => ['ORDER'] });
        await service.loadPermissions();
        window.sd.pageLayout({
          sidebar,
          userInfo,
          signout: say('signout'),
          changePassword: say('password'),
          updateProfile: say('profile'),
          setting: say('setting'),
          notification: { count: 120, action: say('notification') },
          homeUrl: '/start',
          contextRuntime: more.real
            ? undefined
            : {
                reload: say('reload'),
                onStorage: () => () => {},
                readMarker: () => null,
                writeMarker: () => true,
              },
          ...more,
        });
        document.body.style.margin = '0';
      },
      [sidebar, userInfo, more],
    );
    await show('layout', { menus: own });
  };
  /** Visit the page again. */
  const again = async (...args) => {
    await go('/');
    await page.reload();
    await page.locator('html[data-ready=true]').waitFor({ state: 'attached' });
    await start(...args);
  };
  /** Press an entry that lies outside the application. */
  const leave = async (label, nth) => {
    const next = page.context().waitForEvent('page');
    await press(label, nth);
    const other = await next;
    await other.waitForLoadState();
    const { opener, url } = await other.evaluate(() => ({ opener: !!window.opener, url: location.href }));
    await other.close();
    return { opener, url };
  };
  /** Where every text is and how it looks: [text, left, top, width, height, size, weight, color]. */
  const places = () =>
    read(`const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const parts = [];
      const range = document.createRange();
      while (walker.nextNode()) {
        const node = walker.currentNode.parentElement;
        const text = walker.currentNode.data.replace(/\\s+/g, ' ').trim();
        if (!text || node.closest(icons + ', script, style, title') || !seen(node)) continue;
        range.selectNodeContents(walker.currentNode);
        const { x, y, width, height } = range.getBoundingClientRect();
        const { fontSize, fontWeight, color } = getComputedStyle(node);
        parts.push([text, ...[x, y, width, height].map(Math.round), fontSize, fontWeight, color]);
      }
      return parts;`);
  /** The service that an application uses from outside. */
  const service = (method, value) =>
    page.evaluate(([method, value]) => window.sd.layoutService()[method](value) ?? null, [method, value]);
  const tell = async (label) => step(label, { ...(await screen()), events: await events() });
  return {
    screen,
    places,
    service,
    show,
    texts,
    press,
    hover,
    pin,
    leave,
    type,
    focus,
    stored,
    go,
    start,
    again,
    tell,
    find,
    step,
    wait,
    events,
    page,
    patch,
    read,
  };
};

const phone = { width: 390, height: 800 };
const context = {
  label: 'Cửa hàng',
  items: [
    { id: 'hn', title: 'Hà Nội', subtitle: 'Tràng Tiền' },
    { id: 'hcm', title: 'Sài Gòn', subtitle: 'Bến Thành' },
    { id: 'dn', title: 'Đà Nẵng' },
  ],
};

/** The steps that every sidebar shares. */
async function visit({ step, tell, texts, stored, go, page }) {
  await tell('start');
  await step('texts', await texts());
  await page.getByLabel('Ghi chú').fill('giữ lại');
  await go('/orders/returns');
  await tell('a page of the menu');
  await go('/orders/returns/5?tab=a');
  await tell('a page below it');
  await go('/price/whole');
  await tell('a page two levels down');
  await go('/elsewhere');
  await tell('a page outside the menu');
  await step('the page stays', await page.getByLabel('Ghi chú').inputValue());
  await step('stored', await stored());
}
/** The account menu, and what each entry does. */
async function account(k, label) {
  await k.press(label);
  await k.tell('account');
  await k.step('texts of the account', await k.texts());
  for (const item of ['Chỉnh sửa hồ sơ', 'Thiết lập', 'Thông báo 99+', 'Đổi mật khẩu', 'Đăng xuất']) {
    await k.press(item);
    await k.step(item, await k.events());
    await k.press(label);
  }
  await k.page.keyboard.press('Escape');
  await k.wait(350);
  await k.step('focus after Escape', await k.focus());
}
const sidebar = (version, more) => ({ version, defaultTitle: 'Nhà Mộc', pin: { enabled: true }, ...more });

export const scenarios = {
  async v1(tools) {
    const k = kit(tools);
    await k.start(sidebar(1));
    await visit(k);
    await k.press('Kho');
    await k.tell('module');
    await k.go('/price/whole');
    await k.press('Bảng giá');
    await k.tell('group');
    await k.press('Bảng giá');
    await k.press('Giá lẻ');
    await k.tell('page');
    await k.pin('Giá lẻ');
    await k.press('Đã ghim');
    await k.tell('pins');
    await k.step('an address outside', await k.leave('Hướng dẫn'));
    await k.tell('outside');
    await k.step('stored at the end', await k.stored());
    await k.press('Thu gọn hoặc mở rộng thanh điều hướng');
    await k.page.mouse.move(900, 400);
    await k.wait(700);
    await k.tell('folded');
    await k.again(sidebar(1));
    await k.tell('the next visit');
    await k.step('stored then', await k.stored());
  },
  async v2(tools) {
    const k = kit(tools);
    await k.start(sidebar(2));
    await visit(k);
    for (const label of ['Bán hàng', 'Kho', 'Kho', 'Bán hàng']) {
      await k.press(label);
      await k.tell('group ' + label);
    }
    await k.type('Tìm trong nhóm', 'gia le');
    await k.tell('search');
    await k.press('Giá lẻ');
    await k.tell('page');
    await k.press('Bán hàng');
    await k.pin('Giá lẻ');
    await k.tell('pin');
    await k.page.keyboard.press('Escape');
    await k.wait(300);
    await k.tell('closed');
    await k.step('focus', await k.focus());
    await k.step('stored at the end', await k.stored());
  },
  async v2lock(tools) {
    const k = kit(tools);
    await k.start(sidebar(2, { interaction: 'hover-lock', primaryMenuIds: ['stock', 'sales'] }));
    await k.tell('start');
    await k.hover('Kho');
    await k.tell('hover');
    await k.page.mouse.move(900, 400);
    await k.wait(400);
    await k.tell('away');
    await k.press('Kho');
    await k.page.mouse.move(900, 400);
    await k.wait(400);
    await k.tell('locked');
    await k.step('stored', await k.stored());
    await k.again(sidebar(2, { interaction: 'hover-lock' }));
    await k.tell('the next visit');
  },
  async v3(tools) {
    const k = kit(tools);
    await k.start(sidebar(3));
    await visit(k);
    await k.press('Giá lẻ');
    await k.press('Kiểm kê');
    await k.pin('Giá lẻ', 1);
    await k.tell('recent and pinned');
    await k.press('Bán hàng');
    await k.tell('closed group');
    await k.type('Tìm trong menu', 'gia');
    await k.tell('search');
    await k.type('Tìm trong menu', 'zzz');
    await k.step('nothing found', await k.texts());
    await k.type('Tìm trong menu', '');
    await k.press('Dự báo');
    await k.tell('coming soon');
    await k.press('Thu gọn sidebar');
    await k.tell('folded');
    await k.step('stored at the end', await k.stored());
    await k.again(sidebar(3));
    await k.tell('the next visit');
    await k.press('Bán hàng');
    await k.tell('a group of the rail');
  },
  async v4(tools) {
    const k = kit(tools);
    await k.start(sidebar(4));
    await visit(k);
    await k.press('Giá lẻ');
    await k.press('Kiểm kê Đang chạy');
    await k.tell('recent');
    await k.pin('Giá lẻ');
    await k.tell('recent and pinned');
    await k.press('Bán hàng');
    await k.press('Cài đặt');
    await k.tell('groups');
    await k.type('Tìm menu', 'gia');
    await k.tell('search');
    await k.step('texts of the search', await k.texts());
    await k.type('Tìm menu', 'zzz');
    await k.step('nothing found', await k.texts());
    await k.type('Tìm menu', '');
    await k.press('Thu gọn sidebar');
    await k.page.mouse.move(900, 400);
    await k.wait(400);
    await k.tell('folded');
    await k.press('Kho');
    await k.tell('flyout');
    await k.press('Chuyển kho 12');
    await k.tell('page of the flyout');
    await k.step('stored at the end', await k.stored());
    await k.again(sidebar(4));
    await k.tell('the next visit');
  },
  async phone1(tools) {
    const k = kit(tools);
    await k.start(sidebar(1), { size: phone });
    for (const url of ['/', '/price/whole', '/elsewhere']) {
      await k.go(url);
      await k.step('header at ' + url, await k.texts());
      await k.press(['Mở menu', '']);
      await k.step('drawer at ' + url, await k.texts());
      await k.press(['Đóng', '']);
    }
    await k.step('stored', await k.stored());
  },
  async phone2(tools) {
    const k = kit(tools);
    await k.start(sidebar(2, { primaryMenuIds: ['stock', 'sales'] }), { size: phone });
    await visit(k);
    await k.press('Bán hàng');
    await k.tell('sheet');
    await k.press('Giá lẻ');
    await k.tell('page');
  },
  async phone3(tools) {
    const k = kit(tools);
    await k.start(sidebar(3), { size: phone });
    await visit(k);
    await k.press('Mở menu');
    await k.tell('drawer');
    await k.press('Giá lẻ');
    await k.tell('page');
  },
  async phone4(tools) {
    const k = kit(tools);
    await k.start(
      sidebar(4, { mobile: { bottomBar: ['overview', 'orders', 'stock', 'forecast', 'move'] } }),
      {
        size: phone,
      },
    );
    await visit(k);
    await k.press('Mở menu');
    await k.tell('drawer');
    await k.press('Giá lẻ');
    await k.tell('page');
  },
  async account1(tools) {
    const k = kit(tools);
    await k.start(sidebar(1));
    await account(k, 'Nguyễn Văn An');
  },
  async account3(tools) {
    const k = kit(tools);
    await k.start(sidebar(3));
    await account(k, 'Nguyễn Văn An an@example.com');
  },
  /** The sidebar and the user change while the page is open. */
  async change(tools) {
    const k = kit(tools);
    await k.start(sidebar(1));
    await k.go('/stock/move');
    await k.page.getByLabel('Ghi chú').fill('giữ lại');
    for (const version of [2, 3, 4, 1]) {
      await k.service('sidebar', sidebar(version));
      await k.wait(400);
      await k.tell('version ' + version);
      await k.step('the page stays', await k.page.getByLabel('Ghi chú').inputValue());
    }
    await k.service('sidebar', sidebar(3));
    await k.service('userInfo', { username: 'binh' });
    await k.wait(300);
    await k.step('another user', await k.texts());
    await k.press('Chuyển kho');
    await k.pin('Kiểm kê');
    await k.patch({ menus: menus.slice(0, 2) });
    await k.tell('fewer entries');
    await k.step('stored', await k.stored());
    await k.patch({ menus });
    await k.tell('all entries again');
    await k.service('clear');
    await k.step('stored after clear', await k.stored());
  },
  /** The name of the switcher differs in nothing but the version around it. */
  async context(tools) {
    const k = kit(tools);
    const switcher = ['Hà Nội, Đổi Cửa hàng', 'Sài Gòn, Đổi Cửa hàng'];
    await k.start(sidebar(4, { context }));
    await k.step('first visit', [await k.events(), await k.stored(), await k.service('context')]);
    await k.again(sidebar(4, { context }));
    await k.tell('second visit');
    await k.step('texts', await k.texts());
    await k.press(switcher);
    await k.tell('open');
    await k.step('texts of the list', await k.texts());
    await k.press('H Hà Nội Tràng Tiền');
    await k.tell('the same one');
    await k.press(switcher);
    await k.press('S Sài Gòn Bến Thành');
    await k.tell('another one');
    await k.step('stored', [await k.stored(), await k.service('context')]);
    for (const version of [1, 2, 3]) {
      await k.again(sidebar(version, { context }));
      await k.tell('version ' + version);
      await k.press(switcher);
      await k.tell('list of version ' + version);
      await k.step('texts of version ' + version, await k.texts());
    }
    await k.again(sidebar(3, { context: { ...context, items: context.items.slice(2) } }));
    await k.tell('the chosen one is gone');
    await k.again(sidebar(3, { context: { ...context, items: context.items.slice(2) } }));
    await k.tell('only one');
    await k.again(sidebar(3, { context: { items: [{ id: ' ', title: 'x' }] } }));
    await k.tell('none');
  },
  async contextPhone(tools) {
    const k = kit(tools);
    await k.start(sidebar(4, { context }), { size: phone });
    await k.step('first visit', [await k.events(), await k.stored()]);
    for (const version of [4, 3, 2]) {
      await k.again(sidebar(version, { context: { ...context, searchable: true } }));
      await k.press(version === 2 ? ['Thêm menu', 'Thêm'] : 'Mở menu');
      await k.press('Hà Nội, Đổi Cửa hàng');
      await k.step('list of version ' + version, await k.texts());
    }
  },
  /** With the real browser: a choice loads the page again, and another tab says that it changed. */
  async contextTabs(tools) {
    const { page, step } = tools;
    const ready = async (which) => {
      await which.waitForTimeout(700);
      await which.locator('html[data-ready=true]').waitFor({ state: 'attached' });
    };
    const options = [sidebar(4, { context }), { real: true }];
    const k = kit(tools);
    await k.start(...options).catch(() => {});
    await ready(page);
    await step('the page is new', await page.evaluate(() => document.querySelector('#where') === null));
    await k.start(...options);
    await k.tell('second visit');
    const second = await page.context().newPage();
    await second.goto(page.url());
    const other = kit({ page: second, step });
    await ready(second);
    await other.start(...options);
    await other.press('Hà Nội, Đổi Cửa hàng');
    const chosen = await other.find('S Sài Gòn Bến Thành');
    await chosen.click();
    await ready(second);
    await other.start(...options);
    await other.tell('the other tab');
    await k.tell('this tab');
    await step('texts of this tab', await k.texts());
    await second.close();
    await k.step(
      'controls',
      (await k.screen()).controls.filter((name) => name.startsWith('Tải')),
    );
    await tools.page.evaluate(() =>
      [...document.querySelectorAll('button')]
        .find((node) => node.textContent.includes('Tải lại trang'))
        .click(),
    );
    await ready(page);
    await k.start(...options);
    await k.tell('after loading again');
  },
  /** The functions behind the menu, with menus of many forms. */
  async functions({ page, step }) {
    const answers = await page.evaluate(() => {
      const { layout } = window.sd;
      let seed = 7;
      const next = (count) => (seed = (seed * 48271) % 2147483647) % count;
      const pick = (...values) => values[next(values.length)];
      const menu = (depth) => {
        const result = {
          ...(next(3) && { id: pick('a', 'b', 'c', ' d ', 'e', '', 'f') }),
          ...(next(5) && { title: pick('Đơn hàng', 'Bán lẻ', 'Kho', 'Báo cáo', '  ', 'Giá Sỉ') }),
          ...(!next(6) && { tooltipTitle: 'Gợi ý' }),
          ...(!next(3) && { section: pick('A', 'B', ' ', 'A ') }),
          ...(!next(4) && {
            badge: pick(
              { value: 3 },
              { value: 0 },
              { value: ' ' },
              { value: NaN },
              { value: 2, color: 'primary' },
              { value: 'x', type: 'round' },
              { value: 1, color: 'pink' },
            ),
          }),
          ...(!next(5) && {
            status: pick(
              { label: 'Chạy', tone: 'success' },
              { label: ' ', tone: 'error' },
              { label: 'x', tone: 'y', live: true },
            ),
          }),
          ...(!next(8) && { comingSoon: pick(true, false, 'yes') }),
        };
        if (depth && !next(3)) result.children = Array.from({ length: next(4) }, () => menu(depth - 1));
        else {
          result.path = pick(
            '/orders',
            '/orders/',
            'orders',
            '/orders/1',
            '/',
            '/kho?x=1',
            '/kho#y',
            'https://a.example/x',
            'javascript:alert(1)',
            'data:text/html,x',
            '//evil.example',
            '',
            '/Bao-Cao',
          );
          if (next(6)) result.permission = pick(true, false, 'YES', 'NO', ['NO', 'YES'], [], '', undefined);
        }
        return result;
      };
      const out = [];
      const say = (label, run) => {
        let value;
        try {
          value = run();
        } catch (error) {
          value = 'throws ' + error.name;
        }
        out.push([
          label,
          JSON.stringify(value, (_, item) =>
            item === undefined ? 'undefined' : Number.isNaN(item) ? 'NaN' : item,
          ),
        ]);
      };
      const paths = [
        '/orders',
        '/orders/',
        '/orders/1',
        '/orders/1?x=2',
        '/orders#a',
        '/ordersx',
        '/',
        '',
        '/kho',
        '/kho/2',
        'orders',
        '/bao-cao',
        '/Bao-Cao/3',
        'https://a.example/x',
      ];
      for (const path of paths) {
        say('normalizeMenuPath ' + path, () => layout.normalizeMenuPath(path));
        for (const other of paths)
          say('isMenuPathMatch ' + path + ' ' + other, () => layout.isMenuPathMatch(path, other));
      }
      for (let round = 0; round < 150; round++) {
        const menus = Array.from({ length: next(5) }, () => menu(3));
        const tag = ' ' + round + ' ' + JSON.stringify(menus).slice(0, 300);
        // An entry without an id gets a new one each time in Angular when it has neither page nor group.
        const seen = layout.filter(menus, ['YES']);
        say('filter' + tag, () => seen);
        for (const list of [menus, seen]) {
          say('flattenMenuLeaves' + tag, () => layout.flattenMenuLeaves(list));
          say('groupMenusBySection' + tag, () => layout.groupMenusBySection(list));
          say('stable keys' + tag, () => list.map((item) => layout.getMenuStableKey(item)));
          say('trailing' + tag, () => list.map((item) => layout.resolveMenuTrailing(item)));
          say('resolveMenuKeys' + tag, () =>
            layout.resolveMenuKeys(list, ['id:a', 'path:/orders', 'id:b', 'id:a', 'x', 'group:kho']),
          );
          for (const query of ['', ' ', 'don', 'gia si', 'bao CAO', 'zz']) {
            say('searchMenuLeaves ' + query + tag, () => layout.searchMenuLeaves(list, query));
            say('searchAvailableMenuLeaves ' + query + tag, () =>
              layout.searchAvailableMenuLeaves(list, query),
            );
          }
          for (const ids of [undefined, [], ['a'], ['b', 'zz', 'a', 'c', 'e']])
            say('selectPrimaryMenuGroups ' + ids + tag, () => layout.selectPrimaryMenuGroups(list, ids));
          for (const path of paths)
            say(
              'resolveActiveMenuPath ' + path + tag,
              () => layout.resolveActiveMenuPath(list, path) ?? null,
            );
        }
      }
      for (const value of [undefined, 0, -1, NaN, '800', 640, 640.5, Infinity])
        say('breakpoint ' + value, () => layout.normalizeLayoutMobileBreakpoint(value));
      return out;
    });
    for (const [label, value] of answers) await step(label, value);
  },
  async page(tools) {
    const k = kit(tools);
    const sections = ['Thông tin', 'Hàng hóa', '', 'Lịch sử'];
    const badges = [
      { title: 'Đã duyệt', color: 'success' },
      { title: '' },
      { title: 'Gấp', color: 'error' },
      { title: 'Ba', color: 'info' },
    ];
    const base = {
      title: 'Đơn 12',
      description: 'Tạo hôm qua',
      backLink: '/orders',
      badges,
      sections,
      height: 600,
    };
    const forms = {
      plain: { title: 'Đơn 12', sections },
      full: base,
      'no header': { ...base, noHeader: true, footer: true },
      toc: { ...base, toc: true, width: 'wide', footer: true },
      aside: { ...base, aside: 'end', width: 'wide' },
      'aside at the start': { ...base, aside: 'start', width: 'medium' },
      narrow: { ...base, width: 'narrow' },
    };
    await k.page.evaluate(() => void (document.body.style.margin = '0'));
    for (const width of [1400, 1000, 390]) {
      await k.page.setViewportSize({ width, height: 800 });
      for (const [name, props] of Object.entries(forms)) {
        await k.show('nothing', {});
        await k.show('sdPage', props);
        await k.step(name + ' at ' + width, await k.places());
      }
    }
    await k.page.setViewportSize({ width: 1400, height: 800 });
    await k.show('nothing', {});
    await k.show('sdPage', forms.toc);
    await k.tell('contents');
    await k.press('Lịch sử', 0, 900);
    await k.tell('the last part');
    await k.step('places', await k.places());
    await k.press('Thông tin', 0, 900);
    await k.tell('the first part');
    await k.press(['Quay lại']);
    await k.step('back', await k.page.evaluate(() => location.pathname));
    await k.show('sdPageForm', {});
    await k.step('form', await k.places());
  },
  async pageList(tools) {
    const k = kit(tools);
    await k.page.evaluate(() => void (document.body.style.margin = '0'));
    const option = { kind: 'local', paginate: { pageSize: 10, pages: [10, 25] } };
    const frame = () =>
      k.read(`const box = (selector) => {
          const node = [...document.querySelectorAll(selector)].find(seen);
          if (!node) return null;
          const { x, y, width, height } = node.getBoundingClientRect();
          return [x, y, width, height].map(Math.round);
        };
        const table = [...document.querySelectorAll('table')].find(seen);
        let area = table?.parentElement;
        while (area && !/auto|scroll/.test(getComputedStyle(area).overflowY)) area = area.parentElement;
        const rect = area?.getBoundingClientRect();
        return { list: box('sd-page-list, .sd-page-list'), table: box('sd-table, .sd-table'), area: rect && [rect.y, rect.height].map(Math.round), scroll: area?.scrollTop, texts: [...document.querySelectorAll('h1, .sd-page__title')].filter(seen).map(words) };`);
    for (const height of [900, 700, 500]) {
      await k.page.setViewportSize({ width: 1280, height: height + 20 });
      await k.show('nothing', {});
      await k.show('sdPageList', { option, height });
      await k.wait(400);
      await k.step('frame at ' + height, await frame());
    }
    await k.page.setViewportSize({ width: 1280, height: 820 });
    for (const detail of ['page', 'drawer', 'none']) {
      await k.page.evaluate(() => window.tabs?.go('/orders'));
      await k.show('nothing', {});
      await k.show('sdPageList', { option, detail, height: 800 });
      await k.wait(300);
      await k.press('Mở đơn 7');
      await k.step(detail + ' open', await frame());
      await k.step(detail + ' focus inside', await k.focus());
      await k.page.goBack();
      await k.wait(400);
      await k.step(detail + ' closed', await frame());
      await k.step(detail + ' focus', await k.focus());
    }
  },
  async pages(tools) {
    const k = kit(tools);
    await k.start(sidebar(3));
    await k.show('outlet', {});
    for (const [url, button] of [
      ['/forbidden', 'Quay lại trang chủ'],
      ['/lost', 'Quay trở lại'],
      ['/home'],
    ]) {
      await k.go(url);
      await k.wait(300);
      await k.step(
        url,
        (await k.texts()).map((text) => text.replace(/\\d.*/, 'date')),
      );
      if (!button) continue;
      await k.press(button);
      await k.step('home from ' + url, await k.page.evaluate(() => location.pathname));
    }
  },
  async look(tools) {
    const k = kit(tools);
    await k.start(sidebar(1));
    for (const version of [1, 2, 3, 4]) {
      await k.service('sidebar', sidebar(version));
      await k.go('/orders/returns');
      if (version === 2) await k.press('Bán hàng');
      await k.page.mouse.move(900, 600);
      await k.wait(300);
      await k.step('version ' + version, await k.places());
    }
  },
  async lookPhone(tools) {
    const k = kit(tools);
    await k.start(sidebar(1), { size: phone });
    for (const version of [1, 2, 3, 4]) {
      await k.service(
        'sidebar',
        sidebar(version, version === 4 ? { mobile: { bottomBar: ['overview', 'sales'] } } : {}),
      );
      // The card of the open page is open in React only.
      await k.go(version === 1 ? '/overview' : '/orders/returns');
      await k.step('bar of version ' + version, await k.places());
      await k.press(version === 2 ? 'Bán hàng' : ['Mở menu', '']);
      await k.step('menu of version ' + version, await k.places());
      await k.page.keyboard.press('Escape');
      await k.wait(300);
      if (version === 1) await k.press(['Đóng', '']).catch(() => {});
    }
  },
};
