// The pattern screens: the same sample data, rules, messages and flows in both versions.
import { both, same, withScreen } from '../screen.mjs';

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

const TITLE = 'h1, [role=heading][aria-level="1"]';
const DRAWER = ['.sd-side-drawer-active', '.ant-drawer'];
const cfg = (value) => `cfg=${encodeURIComponent(JSON.stringify(value))}`;

function kit({ page, step }) {
  const seen = 'visible=true';
  const own = {
    wait: (ms) => page.waitForTimeout(ms),
    /** A new page: the role, the data and the settings in the address are read once. */
    async start({ role = 'admin', path = 'product' } = {}) {
      await page.goto(new URL('/', page.url()).href);
      await page.locator('html[data-ready=true]').waitFor({ state: 'attached' });
      await page.evaluate((role) => {
        sessionStorage.clear();
        sessionStorage.setItem('sd-pattern.role', JSON.stringify(role));
        window.sd.show('outlet', {});
      }, role);
      await own.wait(200);
      await own.go(path);
    },
    async go(path) {
      await page.evaluate((url) => void window.tabs.go(url), '/pattern/' + path);
      await own.wait(900);
      // On a busy computer a screen can take longer. One that never gets a title counts as it is.
      const title = page.locator(TITLE).locator('visible=true').first();
      await title.waitFor({ timeout: 3000 }).catch(() => {});
    },
    address: () =>
      page.evaluate(() =>
        decodeURIComponent(location.pathname + location.search + location.hash).replace('/pattern', ''),
      ),
    heading: () =>
      page.evaluate(
        (title) =>
          [...document.querySelectorAll(title)]
            .filter((node) => node.getClientRects().length)
            .map((node) => node.textContent.trim()),
        TITLE,
      ),
    /** The cells of the rows on screen. Both pages write numbers in their own way, so numbers lose their separators. */
    rows: (root = '#stage', limit = 100) =>
      page.evaluate(
        ([root, limit]) => {
          const plain = (cell) => {
            const copy = cell.cloneNode(true);
            const hidden = 'mat-icon, sd-icon, .sd-glyph, svg, input, [hidden], button[aria-label]:empty';
            for (const node of copy.querySelectorAll(hidden)) node.remove();
            return copy.textContent
              .replace(/\s+/g, ' ')
              .replace(/(\d)[.,](?=\d)/g, '$1')
              .trim();
          };
          return [...document.querySelectorAll(`${root} tbody tr:not([aria-hidden=true])`)]
            .filter((row) => row.getClientRects().length)
            .map((row) => [...row.querySelectorAll('td')].map(plain).filter(Boolean))
            .filter((row) => row.length)
            .slice(0, limit);
        },
        [root, limit],
      ),
    /** The words of a part of the screen, without icons and without the separators of numbers. */
    words: (selector) =>
      page.evaluate(
        (selector) =>
          [...document.querySelectorAll(selector)]
            .filter((node) => node.getClientRects().length)
            .map((node) => {
              const copy = node.cloneNode(true);
              for (const icon of copy.querySelectorAll(
                'mat-icon, sd-icon, .sd-glyph, svg, [hidden], .cdk-visually-hidden',
              ))
                icon.remove();
              const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
              const parts = [];
              while (walker.nextNode()) parts.push(walker.currentNode.data);
              return parts
                .join(' ')
                .replace(/\s+/g, ' ')
                .replace(/(\d)[.,](?=\d)/g, '$1')
                .trim();
            }),
        selector,
      ),
    /** The fields that a person can fill in: name, value and whether the value is wrong. */
    fields: (roots = ['#stage', '.sd-side-drawer-active', '.ant-drawer']) =>
      page.evaluate((roots) => {
        const words = (node) => (node?.innerText ?? '').replace(/\s+/g, ' ').trim();
        const nameOf = (node) =>
          node.getAttribute('aria-label') ??
          (words(node.labels?.[0]) ||
            (node.getAttribute('aria-labelledby') ?? '')
              .split(' ')
              .map((id) => words(document.getElementById(id)))
              .join(' '));
        const inputs =
          'input:not([type=radio], [type=checkbox], [type=file]), textarea, [role=combobox], [role=switch]';
        const outside = 'sd-pattern-toolbar, .sd-pattern-toolbar, thead, sd-table-filter, .sd-table__search';
        return [
          ...new Set(
            [...document.querySelectorAll(roots.map((root) => `${root} :is(${inputs})`).join())]
              .filter((node) => node.checkVisibility({ visibilityProperty: true }) && !node.closest(outside))
              .map((node) => {
                // The fields of a line have no name in Angular.
                const line = node.closest('[data-line]')?.dataset.line;
                const name =
                  line == null
                    ? nameOf(node)
                        .replace(/\s*\*$/, '')
                        .trim()
                    : 'line ' + line;
                const select =
                  node.closest('.ant-select') ?? node.querySelector('.mat-mdc-select-value-text');
                const value = node.value || words(select);
                const wrong = node.getAttribute('aria-invalid') === 'true' ? '|invalid' : '';
                return `${name}|${value.replace(/(\d)[.,](?=\d)/g, '$1')}${wrong}`;
              }),
          ),
        ];
      }, roots),
    wrong: async () =>
      (await own.fields()).filter((field) => field.endsWith('|invalid')).map((field) => field.split('|')[0]),
    sees: async (text) => (await page.getByText(text).locator(seen).count()) > 0,
    dialog: () => page.locator('mat-dialog-container, .sd-modal [role=dialog]').locator(seen).last(),
    drawer: () => page.locator('.sd-side-drawer-active, .ant-drawer-open [role=dialog]').locator(seen).last(),
    field: (name, scope = page) =>
      scope.getByLabel(name).and(scope.locator('input, textarea, [role=combobox]')).locator(seen).first(),
    /** Clicks without the mouse: a message in the corner may lie over the button. */
    async press(name, scope = page) {
      // A button that opens another screen is a link.
      const exact = typeof name === 'string';
      const button = scope
        .getByRole('button', { name, exact })
        .or(scope.getByRole('link', { name, exact }))
        .locator(seen)
        .first();
      if ((await button.count()) && (await button.isEnabled()))
        await button.evaluate((node) => {
          node.focus();
          node.click();
        });
      else await step('no button ' + name, true);
      await own.wait(700);
    },
    async follow(name) {
      await page
        .getByRole('link', { name })
        .locator(seen)
        .first()
        .evaluate((node) => node.click());
      await own.wait(900);
    },
    async fill(name, value, scope = page) {
      const field = typeof name === 'string' ? own.field(name, scope) : name;
      await field.fill(value);
      await field.blur();
      await own.wait(150);
    },
    async pick(name) {
      await page
        .getByRole('radio', { name })
        .first()
        .evaluate((node) => node.click());
      await own.wait(400);
    },
    async screen(label) {
      await step(label + ': address', await own.address());
      await step(label + ': title', await own.heading());
    },
  };
  return own;
}

export function accept(result) {
  result.accept(
    'patternProduct',
    'a record that cannot be read says so in its own page; Angular opens the error page of the application',
    both((angular, react, step) => step === 'unknown' && !angular.length && /^Không tìm thấy/.test(react[0])),
  );
  result.accept(
    'patternImport',
    'an empty cell for a price that is no number; Angular writes NaN',
    both((angular, react, step) => {
      const filled = angular.map?.((row) => row.map((cell) => (cell === 'NaN' ? '--' : cell)));
      return step === 'rows' && same(filled, react);
    }),
  );
}

export const scenarios = withScreen({
  /** What each list shows first. */
  async patternLists(tools) {
    const { step } = tools;
    const own = kit(tools);
    await own.start();
    for (const path of ['product', 'order', 'customer', 'category', 'approval']) {
      await own.go(path);
      await own.screen(path);
      await step(path + ': rows', await own.rows());
    }
    await own.start({ path: `order?${cfg({ tabs: true, score: true })}` });
    await step('cards', await own.words('[data-autoid^="components-card-order-summary"]'));
    await own.go('customer');
    await step('segments', await own.words('[data-autoid^="components-card-customer-segment"]'));
  },
  /** The records, with every part of them. */
  async patternRecords(tools) {
    const { step } = tools;
    const own = kit(tools);
    await own.start();
    for (const id of ['1', '7', '36']) {
      await own.go(`product/${id}/detail`);
      await own.screen('product ' + id);
      await step(`product ${id}: status`, await own.sees(/^(Đang bán|Ngừng kinh doanh|Đang kinh doanh)$/));
    }
    for (const id of ['2400', '2399', '2398', '2408']) {
      await own.start({ path: `order/${id}/detail?${cfg({ detail: 'page' })}` });
      await own.screen('order ' + id);
      await step(`order ${id}: lines`, await own.rows());
    }
    await own.go('customer/12/360');
    await own.screen('profile');
    await step(
      'orders',
      await own.words(
        '[data-autoid="customer-360-card-orders"] tbody tr, [data-autoid="customer-360-card-orders"] a',
      ),
    );
    for (const tab of ['orders', 'debts', 'documents', 'activity']) {
      await own.go('customer/12/360?tab=' + tab);
      await step(tab, await own.rows());
    }
    await own.go('customer/12/sheet');
    await own.wait(800);
    for (const part of ['don-hang', 'cong-no', 'tai-lieu', 'hoat-dong'])
      await step('sheet ' + part, await own.rows('#' + part));
  },
  /** A new product: what is missing, a code in use, then its detail. */
  async patternProduct(tools) {
    const { step } = tools;
    const own = kit(tools);
    await own.start({ path: 'product/create' });
    await step('new', await own.fields());
    await own.press('Tạo sản phẩm');
    await step('nothing filled in', await own.wrong());
    await own.fill('Mã sản phẩm', 'sp-001');
    await own.fill('Tên sản phẩm', 'Sản phẩm thử');
    await own.press('Tạo sản phẩm');
    await step('code in use', await own.wrong());
    await step('its message', await own.sees(/đã được dùng/));
    await own.fill('Mã sản phẩm', 'sp-900');
    await own.press('Tạo sản phẩm');
    await own.screen('saved');
    await own.press('Cập nhật sản phẩm');
    await own.screen('update');
    await step('update: fields', await own.fields());
    await own.fill('Tên sản phẩm', 'Tên khác');
    await own.press(/^H(uỷ|ủy)$/);
    await step('asks', await own.sees('Rời trang khi chưa lưu?'));
    await own.press('Ở lại', own.dialog());
    await own.screen('stayed');
    await own.press(/^H(uỷ|ủy)$/);
    await own.press('Rời trang', own.dialog());
    await own.screen('left');
    await own.go('product/999/detail');
    await step('unknown', await own.words('sd-data-state, .sd-data-state'));
  },
  /** An order: what can change, the way of an approval, and a line over the stock. */
  async patternOrder(tools) {
    const { step } = tools;
    const own = kit(tools);
    const page = cfg({ detail: 'page' });
    await own.start({ path: 'order/2400/update' });
    await own.screen('update');
    await step('fields', await own.fields());
    await own.fill(
      tools.page.locator('[data-line="0"] input:not([role=combobox])').locator('visible=true').first(),
      '60',
    );
    await own.press('Lưu');
    await step('over the stock', await own.wrong());
    await own.start({ path: 'order/2399/update' });
    await own.screen('on its way');
    await step('says why', await own.sees(/không còn sửa được/));
    await own.start({ path: `order/2400/detail?${page}` });
    await own.press('Gửi duyệt');
    await own.press('Gửi duyệt', own.dialog());
    await step('sent', await own.sees('Chờ duyệt'));
    await own.press('Từ chối');
    const reason = own.dialog().locator('textarea, input').locator('visible=true');
    await step('needs a reason', await reason.count());
    await reason.first().fill('Sai đơn giá dòng 1.');
    await own.press('Từ chối', own.dialog());
    await step('refused', await own.sees('Bị từ chối'));
    await step('reason', await own.sees('Sai đơn giá dòng 1.'));
  },
  /** A customer and a category in drawers. */
  async patternDrawers(tools) {
    const { step } = tools;
    const own = kit(tools);
    await own.start({ path: 'customer' });
    await own.press('Tạo khách hàng');
    await step('new customer', await own.fields(DRAWER));
    await own.press('Tạo khách hàng', own.drawer());
    await step('missing', await own.wrong());
    await own.fill('Tên khách hàng', 'Khách thử', own.drawer());
    await own.fill('Email', 'nguyen.an@mail.vn', own.drawer());
    await own.fill('Điện thoại', '0901234567', own.drawer());
    await own.press('Tạo khách hàng', own.drawer());
    await step('e-mail in use', await own.wrong());
    await own.fill('Email', 'khach.thu@mail.vn', own.drawer());
    await own.press('Tạo khách hàng', own.drawer());
    await own.wait(500);
    await step('closed', await own.drawer().count());
    await own.go('category');
    await own.press(/^Thêm danh mục con/);
    await step('new category', await own.fields(DRAWER));
    await own.press('Tạo danh mục', own.drawer());
    await step('category: missing', await own.wrong());
  },
  /** The import step by step. */
  async patternImport(tools) {
    const { step } = tools;
    const own = kit(tools);
    await own.start({ path: 'import' });
    await own.press('Tiếp tục');
    await step('nothing', await own.wrong());
    await own.press('Dùng dữ liệu mẫu');
    await own.press('Tiếp tục');
    await step('read', await own.sees('Đọc được 6 dòng, 4 cột.'));
    await step('columns', await own.fields());
    await own.press('Tiếp tục');
    await step('found', await own.sees('3 dòng mới · 1 dòng trùng mã · 2 dòng lỗi (bỏ qua)'));
    await step('rows', await own.rows());
    await own.pick('Ghi đè sản phẩm đã có');
    await own.press('Tiếp tục');
    await own.press('Nhập dữ liệu');
    await own.press('Nhập dữ liệu', own.dialog());
    await step('done', await own.sees(/3 sản phẩm mới, 1 cập nhật, 2 bỏ qua/));
    await own.go('product');
    await step('first products', await own.rows('#stage', 5));
  },
  /** A new partner in steps. */
  async patternPartner(tools) {
    const { step } = tools;
    const own = kit(tools);
    await own.start({ path: 'partner/create' });
    await step('first', await own.fields());
    await own.fill('Mã đối tác', 'DT-001');
    await own.press('Tiếp tục');
    await step('code in use', await own.wrong());
    await own.pick('Doanh nghiệp');
    await own.fill('Mã đối tác', 'DT-500');
    await own.press('Tiếp tục');
    await own.fill('Tên doanh nghiệp', 'Công ty TNHH Thử Nghiệm');
    await own.fill('Mã số thuế', '0312345678');
    await own.press('Tiếp tục');
    await step('no representative', await own.wrong());
    await own.fill('Người đại diện', 'Nguyễn An');
    await own.press('Tiếp tục');
    await own.fill('Email', 'lienhe@thunghiem.vn');
    await own.fill('Điện thoại', '0909000111');
    await own.press('Tiếp tục');
    await step('summary', await own.sees('Công ty TNHH Thử Nghiệm'));
    await own.press('Tạo đối tác');
    await own.wait(500);
    await own.screen('saved');
  },
  /** The settings: a wrong value, then saved. */
  async patternSettings(tools) {
    const { step } = tools;
    const own = kit(tools);
    await own.start({ path: 'settings' });
    await own.screen('settings');
    await step('fields', await own.fields());
    await own.fill('Hết phiên sau', '3');
    await step('changed', await own.sees('Có thay đổi chưa lưu'));
    await own.press('Lưu');
    await step('wrong', await own.wrong());
    await step('message', await own.sees('Từ 5 đến 480 phút.'));
    await own.fill('Hết phiên sau', '45');
    await own.press('Lưu');
    await step('saved', await own.sees(/Đã lưu lúc/));
  },
  /** What each sample role may see and do. */
  async patternRoles(tools) {
    const { step } = tools;
    const own = kit(tools);
    const actions = [
      'Tạo mới',
      'Tạo đơn hàng',
      'Tạo khách hàng',
      'Tạo danh mục',
      'Cập nhật sản phẩm',
      'Cập nhật đơn hàng',
      'Lưu',
      'Gửi duyệt',
    ];
    for (const role of ['staff', 'viewer']) {
      await own.start({ role });
      for (const path of [
        'product',
        'product/1/detail',
        'order/2400/detail',
        'customer',
        'category',
        'settings',
      ]) {
        await own.go(path);
        const open = [];
        for (const name of actions)
          if (await tools.page.getByRole('button', { name, exact: true }).locator('visible=true').count())
            open.push(name);
        await step(`${role}: ${path}`, open);
      }
      await own.go('customer/12/360');
      await step(role + ': tabs', await own.words('[role=tab]'));
    }
  },
});
