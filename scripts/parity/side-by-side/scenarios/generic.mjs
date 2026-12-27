// The generic screens: what they show, what they ask from the backend and what they store.
import ExcelJS from 'exceljs';

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

const HIDDEN = '/generic/shop/hidden';
/** The parts of a step that differ on purpose. The values come as JSON. */
const refused = {
  address: (angular, react) => angular === HIDDEN && react.startsWith(HIDDEN + '/'),
  title: (angular, react) => angular.length === 1 && !react.length,
  buttons: (angular, react) => angular.length === 1 && !react.length,
};
export function accept(result) {
  result.accept(
    'custom',
    'Angular cancels the navigation to an address without permission. React stays there and says that it is not allowed.',
    (step, angular, react) => {
      const [, part] = /^hidden (?:create|detail): (.*)$/.exec(step) ?? [];
      return !!refused[part]?.(JSON.parse(angular), JSON.parse(react));
    },
  );
  result.accept(
    'importing',
    'React only shows the rows that were refused after the others are saved. Angular keeps them all.',
    (step, angular, react) => {
      const kept = JSON.parse(react).map(String);
      return step === 'saved: rows' && kept.length === 1 && JSON.parse(angular).map(String).includes(kept[0]);
    },
  );
}

const sorted = (events) => events.map((event) => JSON.stringify(event)).toSorted();
const ACTIONS = ['LIST', 'DETAIL', 'CREATE', 'UPDATE', 'DELETE', 'IMPORT', 'CONFIGURATION'];
const properties = [
  { key: 'id', label: 'Mã số', dataType: 'string', system: true },
  { key: 'code', label: 'Số đơn', dataType: 'string', updatable: false, validation: { required: true } },
  {
    ...{ key: 'customer', label: 'Khách', dataType: 'relation' },
    relation: { entity: 'customer', displayField: 'name', searchFields: ['name', 'phone'] },
  },
  {
    ...{ key: 'status', label: 'Trạng thái', dataType: 'enum', defaultValue: 'new' },
    enums: [
      { value: 'new', label: 'Mới', color: 'info' },
      { value: 'done', label: 'Xong', color: 'success', icon: 'check' },
    ],
  },
  { key: 'total', label: 'Tổng tiền', dataType: 'number', format: 'currency', validation: { min: 10 } },
  { key: 'due', label: 'Ngày giao', dataType: 'date' },
  { key: 'paid', label: 'Đã cọc', dataType: 'boolean' },
  { key: 'note', label: 'Ghi chú', dataType: 'text', insertable: false },
];
const make = (entity, label, props, rest = {}) => ({
  ...{ version: 1, module: 'shop', entity, general: { label, properties: props } },
  ...rest,
});
const customer = make('customer', 'Khách hàng', [
  { key: 'id', label: 'Mã số', dataType: 'string', system: true },
  { key: 'name', label: 'Tên', dataType: 'string' },
  { key: 'phone', label: 'Điện thoại', dataType: 'string', format: 'phone' },
]);
const order = (rest) => make('order', 'Đơn hàng', properties, rest);
const rows = {
  order: [
    {
      ...{ id: '1', code: 'DH1', customer: 'k1', status: 'new', total: 1500000, due: '2026-12-20' },
      ...{ paid: true, note: 'Giao sáng' },
    },
    { id: '2', code: 'DH2', customer: 'k2', status: 'done', total: 20, due: null, paid: false, note: '' },
    { id: '3', code: 'DH3', customer: 'lost', status: 'old', total: 0 },
  ],
  customer: [
    { id: 'k1', name: 'An', phone: '0901' },
    { id: 'k2', name: 'Bình', phone: '0902' },
  ],
};
rows.custom = rows.hidden = rows.order;
const schemas = {
  ...{ order: order(), customer },
  custom: make('custom', 'Đơn', properties),
  hidden: make('hidden', 'Đơn ẩn', properties),
};
const codes = (actions = ACTIONS, entities = Object.keys(schemas)) =>
  entities.flatMap((entity) => actions.map((action) => `SHOP_${entity.toUpperCase()}_C_GENERIC_${action}`));

function kit({ page, step }) {
  const seen = 'visible=true';
  let started = false;
  const own = {
    wait: (ms) => page.waitForTimeout(ms),
    events: () => page.evaluate(() => window.sd.events.splice(0)),
    /** Waits until the backend had nothing to do for a while. */
    idle: async () => {
      let count = -1;
      for (let turn = 0; turn < 20; turn++) {
        const now = await page.evaluate(() => window.sd.events.length);
        if (now === count) return;
        count = now;
        await own.wait(350);
      }
    },
    async start({ allowed = codes(), ...given } = {}) {
      // Permissions and schemas are read once, so another start needs a new page.
      if (started) {
        await page.goto(new URL('/', page.url()).href);
        await page.locator('html[data-ready=true]').waitFor({ state: 'attached' });
      }
      started = true;
      await page.evaluate(
        ([given, allowed]) => {
          window.sd.generic(given);
          window.sd.pagePermission({ loadPermissions: () => allowed });
          window.sd.show('outlet', {});
        },
        [{ schemas, rows, stored: {}, fail: {}, display: 'page', ...given }, allowed],
      );
      await own.wait(200);
    },
    async go(path) {
      await page.evaluate((url) => void window.tabs.go(url), '/generic/shop/' + path);
      await own.wait(600);
      await own.idle();
    },
    url: () => page.evaluate(() => location.pathname),
    button: (name) => page.getByRole('button', { name, exact: true }).locator(seen).first(),
    /** The clickable text in the first cell of a row: a link in Angular, a button in React. */
    cell: (name) =>
      page
        .locator('#stage tbody')
        .locator('a, button')
        .filter({ hasText: new RegExp('^\\s*' + name + '\\s*$') })
        .locator(seen),
    /** Clicks a button or such a cell. A message in the corner may lie over it, so no mouse is used. */
    async press(name) {
      const button = own.button(name).or(own.cell(name)).first();
      if ((await button.count()) && (await button.isEnabled()))
        await button.evaluate((node) => {
          node.focus();
          node.click();
        });
      else await step('no button ' + name, true);
      await own.wait(500);
      await own.idle();
    },
    /** Names of the buttons in the head and foot of the screen. */
    buttons: () =>
      page.evaluate(() =>
        [
          ...document.querySelectorAll(
            '.sd-page header button, .sd-page__header button, sd-page [headerRight] button, sd-page [headerLeft] button, .sd-side-drawer-active button, .ant-drawer button',
          ),
        ]
          .filter((node) => node.getClientRects().length && !node.closest('table, [data-element-id]'))
          .map((node) => {
            const copy = node.cloneNode(true);
            for (const icon of copy.querySelectorAll('mat-icon, sd-icon, .sd-glyph, svg')) icon.remove();
            return (node.getAttribute('aria-label') ?? '') || copy.textContent.trim();
          })
          .filter((name, index, all) => name && all.indexOf(name) === index),
      ),
    heading: () =>
      page.evaluate(() =>
        [...document.querySelectorAll('h1, [role=heading][aria-level="1"]')]
          .filter((node) => node.getClientRects().length)
          .map((node) => node.textContent.trim()),
      ),
    /**
     * The table: titles without the filters below them, and cells. Angular has empty lines between the rows and
     * writes numbers in English on this page, so numbers lose their separators.
     */
    table: () =>
      page.evaluate(() => {
        const plain = (cell) => {
          const copy = cell.cloneNode(true);
          for (const icon of copy.querySelectorAll('mat-icon, sd-icon, .sd-glyph, svg, input, [hidden]'))
            icon.remove();
          return copy.textContent
            .replace(/\s+/g, ' ')
            .replace(/(\d)[.,](?=\d)/g, '$1')
            .replace(/\s*(Từ\s*–?\s*đến|—)$/, '')
            .trim();
        };
        const lines = (selector, cells) =>
          [...document.querySelectorAll(selector)]
            .filter((line) => line.getClientRects().length)
            .map((line) => [...line.querySelectorAll(cells)].map(plain).filter(Boolean))
            .filter((line) => line.length);
        return [lines('#stage thead tr:first-child', 'th'), lines('#stage tbody tr', 'td')];
      }),
    /** The fields of the open form. */
    fields: () =>
      page.evaluate(() => {
        const words = (node) => (node?.innerText ?? '').replace(/\s+/g, ' ').trim();
        const nameOf = (node) =>
          node.getAttribute('aria-label') ??
          (words(node.labels?.[0]) ||
            (node.getAttribute('aria-labelledby') ?? '')
              .split(' ')
              .map((id) => words(document.getElementById(id)))
              .join(' '));
        return [...document.querySelectorAll('[data-element-id]')]
          .filter((cell) => cell.getClientRects().length && !cell.querySelector('[data-element-id]'))
          .map((cell) => {
            const inputs = [
              ...cell.querySelectorAll('input, textarea, [role=combobox], [role=switch]'),
            ].filter((node) => node.type !== 'file');
            if (!inputs.length) return words(cell);
            return [
              ...new Set(
                inputs.map((node) =>
                  [
                    nameOf(node)
                      .replace(/\s*\*$/, '')
                      .trim(),
                    node.type === 'checkbox'
                      ? node.checked
                      : node.value || words(node.closest('.ant-select') ?? node),
                    node.required || node.getAttribute('aria-required') === 'true' ? 'required' : '',
                    node.getAttribute('aria-invalid') === 'true' ? 'invalid' : '',
                  ].join('|'),
                ),
              ),
            ].join(' & ');
          });
      }),
    /** Texts of messages: in the page and in the corner. */
    messages: () =>
      page.evaluate(() =>
        [
          ...document.querySelectorAll(
            '.sd-inform, sd-inform, .cdk-overlay-container .sd-notify, [data-autoid^="services-notify"], .toast-message, .sd-notify',
          ),
        ]
          .filter((node) => node.getClientRects().length)
          // Angular keeps the last text for screen readers after the message is gone.
          .filter((node) => !node.matches('.toast-live-region, .sd-notify__live'))
          .filter((node, index, all) => !all.some((other) => other !== node && node.contains(other)))
          .map((node) => {
            const copy = node.cloneNode(true);
            for (const icon of copy.querySelectorAll('mat-icon, sd-icon, .sd-glyph, svg, button'))
              icon.remove();
            return copy.textContent.replace(/\s+/g, ' ').trim();
          })
          .filter((text, index, all) => text && all.indexOf(text) === index),
      ),
    says: async (text) => (await own.messages()).some((message) => message.includes(text)),
    field: (name, role = 'textbox') =>
      page
        .getByRole(role, { name: new RegExp('^' + name) })
        .locator(seen)
        .first(),
    async fill(name, value, role) {
      await own.field(name, role).fill(value);
      await own.wait(100);
    },
    async choose(name, option) {
      await own.field(name, 'combobox').click();
      await own.wait(400);
      await page
        .locator('mat-option, .ant-select-item-option')
        .locator(seen)
        .filter({ hasText: option })
        .first()
        .click();
      await own.wait(300);
    },
    /** What the screen is now. */
    async now(label) {
      await step(label + ': address', await own.url());
      await step(label + ': title', await own.heading());
      await step(label + ': buttons', (await own.buttons()).toSorted());
      await step(label + ': requests', await own.events());
    },
  };
  return own;
}

export const scenarios = {
  /** What the check of a stored configuration finds. It is one function, so many inputs are cheap. */
  async check({ page, step }) {
    const base = order({ list: { externalFilters: [{ key: 'status' }] } });
    const change = (path, value) => {
      const copy = structuredClone(order());
      let place = copy;
      const parts = path.split('.');
      for (const part of parts.slice(0, -1)) place = place[part] ??= {};
      const last = parts.at(-1);
      if (value === undefined) delete place[last];
      else place[last] = value;
      return copy;
    };
    const general = 'general.properties';
    const inputs = {
      ...{ same: order(), nothing: null, text: 'x', list: [], empty: {} },
      ...{ version: change('version', 2), module: change('module', 'x'), entity: change('entity', '') },
      ...{ 'no general': change('general', undefined), 'no label': change('general.label', '') },
      ...{ 'label number': change('general.label', 5), 'no properties': change(general, []) },
      ...{ 'properties text': change(general, 'x'), 'null property': change(general, [null]) },
      'two of one key': change(general, [...properties, properties[1]]),
      'no key': change(general + '.1.key', ''),
      'odd key': change(general + '.1.key', 'a b'),
      'other type': change(general + '.1.dataType', 'number'),
      'unknown type': change(general + '.1.dataType', 'colour'),
      'other format': change(general + '.1.format', 'currency'),
      'now a system property': change(general + '.1.system', true),
      'opened again': change(general + '.1.updatable', true),
      closed: change(general + '.1.insertable', false),
      'insertable text': change(general + '.1.insertable', 'yes'),
      'no enums': change(general + '.3.enums', undefined),
      'enum gone': change(general + '.3.enums', [{ value: 'new', label: 'Mới' }]),
      'enum new': change(general + '.3.enums', [{ value: 'x', label: 'X' }]),
      'enum twice': change(general + '.3.enums', [
        { value: 'new', label: 'A' },
        { value: 'new', label: 'B' },
      ]),
      'enum without label': change(general + '.3.enums.0.label', ''),
      'odd default': change(general + '.3.defaultValue', 'zzz'),
      'default of a number': change(general + '.4.defaultValue', 'zzz'),
      'default of a date': change(general + '.5.defaultValue', '2026-02-31'),
      'no relation': change(general + '.2.relation', undefined),
      'other entity': change(general + '.2.relation.entity', 'supplier'),
      'odd display': change(general + '.2.relation.display', '${name'),
      'odd search fields': change(general + '.2.relation.searchFields', 'name'),
      'odd pattern': change(general + '.1.validation', { pattern: '(' }),
      'min over max': change(general + '.4.validation', { min: 5, max: 1 }),
      'length of a number': change(general + '.4.validation', { minLength: 2 }),
      'list text': change('list', 'x'),
      'column gone': change('list.columns', [{ key: 'gone' }]),
      'column twice': change('list.columns', [{ key: 'code' }, { key: 'code' }]),
      'column null': change('list.columns', [null]),
      'odd width': change('list.columns', [{ key: 'code', width: -5 }]),
      'odd visible': change('list.columns', [{ key: 'code', visible: 1 }]),
      'own filters': change('list.externalFilters', [{ key: 'code' }]),
      'odd order': change('list.orders', [{ field: 'gone', direction: 'UP' }]),
      ...{ 'odd page size': change('list.pageSize', 0), 'page size 7': change('list.pageSize', 7) },
      'title with a key': change('detail.title', 'Đơn ${code}'),
      'title with a lost key': change('detail.title', 'Đơn ${gone}'),
      'open title': change('detail.title', 'Đơn ${code'),
      'layout with a lost key': change('detail.layout', {
        pages: [{ id: 'p', elements: [{ id: 'e', type: 'textfield', key: 'gone' }] }],
      }),
      'layout without pages': change('detail.layout', {}),
      'layout with a button': change('create.layout', {
        pages: [{ id: 'p', elements: [{ id: 'e', type: 'button', label: 'x' }] }],
      }),
      'layout with another field': change('create.layout', {
        pages: [{ id: 'p', elements: [{ id: 'e', type: 'number', key: 'code' }] }],
      }),
      'layout with a key twice': change('create.layout', {
        pages: [
          {
            id: 'p',
            elements: [
              { id: 'e', type: 'textfield', key: 'code' },
              { id: 'f', type: 'textfield', key: 'code' },
            ],
          },
        ],
      }),
      'import gone': change('import.columns', [{ key: 'gone' }]),
      'import system': change('import.columns', [{ key: 'id' }]),
      'odd match': change('import.columns', [{ key: 'customer', matchField: 5 }]),
      'match on a text': change('import.columns', [{ key: 'code', matchField: 'name' }]),
      ...{
        'upsert code': change('import.upsertKey', 'code'),
        'upsert gone': change('import.upsertKey', 'gone'),
      },
      'upsert relation': change('import.upsertKey', 'customer'),
      'unknown part': change('extra', { a: 1 }),
    };
    for (const [name, stored] of Object.entries(inputs))
      await step(
        name,
        await page.evaluate(
          ([stored, base]) =>
            window.sd
              .validateSdGenericSchema(stored, base)
              .map(({ code, severity, path, message }) => [code, severity, path, message]),
          [stored, base],
        ),
      );
  },

  async list(tools) {
    const { step, page } = tools;
    const k = kit(tools);
    await k.start();
    await k.go('order');
    await k.now('list');
    await step('table', await k.table());
    await k.press('DH1');
    await k.now('from the cell');
    await k.start({
      schemas: {
        ...schemas,
        order: order({
          list: {
            title: 'Đơn đang làm',
            columns: [
              { key: 'total', width: 200 },
              { key: 'id' },
              { key: 'customer', label: 'Người mua' },
              { key: 'note', visible: false },
              { key: 'status', sortable: false },
            ],
            externalFilters: [{ key: 'status', defaultValue: ['new'] }],
            orders: [{ field: 'total', direction: 'DESC' }],
            pageSize: 20,
          },
        }),
      },
    });
    await k.go('customer');
    await k.now('customer');
    await step('customers', await k.table());
    await k.go('order');
    await k.now('several default values');
    await k.start({ fail: { query: 'Kho đang bảo trì' } });
    await k.go('hidden');
    await k.now('failed list');
    await step('failed list: messages', await k.messages());
    await step('text', (await page.locator('#stage').innerText()).includes('Kho đang bảo trì'));
  },

  async configured(tools) {
    const { step } = tools;
    const k = kit(tools);
    await k.start({
      schemas: {
        ...schemas,
        order: order({
          list: {
            title: 'Đơn đang làm',
            columns: [
              { key: 'total', width: 200 },
              { key: 'id' },
              { key: 'customer', label: 'Người mua' },
              { key: 'note', visible: false },
              { key: 'status', sortable: false },
            ],
            externalFilters: [{ key: 'status', defaultValue: 'new' }],
            orders: [{ field: 'total', direction: 'DESC' }],
            pageSize: 20,
          },
        }),
      },
    });
    await k.go('order');
    await k.now('list');
    await step('table', await k.table());
    await k.press('Tạo mới');
    await k.now('create');
  },

  /** A configuration of an administrator, a broken one and a failed schema. */
  async stored(tools) {
    const { step } = tools;
    const k = kit(tools);
    const stored = order({ list: { title: 'Của tôi', columns: [{ key: 'note' }, { key: 'code' }] } });
    stored.general.properties = [
      { ...properties[1], label: 'Đơn số', updatable: true },
      { ...properties[7], label: 'Lời dặn' },
      { key: 'old', label: 'Cũ', dataType: 'string' },
    ];
    await k.start({ stored: { order: stored, customer: { version: 9 } } });
    await k.go('order');
    await k.now('list');
    await step('table', await k.table());
    await k.go('order/1/update');
    await step('update', await k.fields());
    await k.go('order/configuration');
    await step('configuration: messages', await k.messages());
    await k.go('customer');
    await k.now('broken');
    await step('broken: messages', await k.messages());
    await k.start({ stored: { customer: { version: 9 } }, allowed: codes(['LIST']) });
    await k.go('customer');
    await step('for a user without the permission', await k.messages());
    await k.start({ fail: { schema: 'Không đọc được schema' } });
    await k.go('hidden');
    await step('failed schema', await k.messages());
    await step('failed schema: buttons', await k.buttons());
  },

  async forms(tools) {
    const { step, page } = tools;
    const k = kit(tools);
    await k.start();
    await k.go('order');
    await k.events();
    await k.press('Tạo mới');
    await k.now('create');
    await step('create: fields', await k.fields());
    await k.press('Lưu');
    await step('nothing filled', await k.fields());
    await step('nothing filled: requests', await k.events());
    await k.fill('Số đơn', 'DH9');
    await k.fill('Tổng tiền', '5');
    await k.press('Lưu');
    await step('too small', [await k.fields(), await k.events()]);
    await k.fill('Tổng tiền', '5000');
    await k.choose('Khách', 'Bình');
    await step('search', await k.events());
    await k.press('Lưu');
    await step('saved: messages', await k.messages());
    await k.now('saved');
    await k.go('order/1/detail');
    await k.now('detail');
    await step('detail: fields', await k.fields());
    await k.press('Sửa');
    await k.now('edit');
    await step('edit: fields', await k.fields());
    await k.fill('Ghi chú', 'Giao chiều');
    await k.field('Đã cọc', 'checkbox').click({ force: true });
    await k.press('Lưu');
    await k.now('updated');
    await page.evaluate(() => window.sd.generic({ fail: { update: 'Đơn đã khóa' } }));
    await k.go('order/2/update');
    await k.events();
    await k.fill('Ghi chú', 'Không lưu được');
    await k.press('Lưu');
    await step('refused: messages', await k.says('Đơn đã khóa'));
    await step('refused: fields', await k.fields());
    await k.now('refused');
    await k.press('Hủy');
    await k.now('cancelled');
    await page.evaluate(() => window.sd.generic({ fail: { detail: 'Đơn không còn' } }));
    await k.go('order/2/update');
    await k.now('lost');
    await step('lost: messages', await k.messages());
    await step('lost: save', await k.button('Lưu').isEnabled());
  },

  async drawer(tools) {
    const { step, page } = tools;
    const k = kit(tools);
    await k.start({ display: 'side-drawer' });
    await k.go('order');
    await k.events();
    await k.press('Tạo mới');
    await k.now('create');
    await k.fill('Số đơn', 'DH9');
    await k.press('Lưu');
    await k.now('saved');
    await k.press('DH2');
    await k.now('detail');
    await step('detail: fields', await k.fields());
    await k.press('Sửa');
    await k.now('edit');
    await page.keyboard.press('Escape');
    await k.wait(700);
    await k.now('escape');
  },

  /** What the application adds to one entity. */
  async custom(tools) {
    const { step, page } = tools;
    const k = kit(tools);
    await k.start();
    await k.go('custom');
    await k.now('list');
    await k.press('Nút list');
    await step('ran', await k.events());
    await k.press('Nút broken');
    await step('broken', [await k.events(), await k.says('Nút này hỏng')]);
    await step(
      'row buttons',
      await page.locator('#stage tbody').getByRole('button', { name: 'Nút row' }).count(),
    );
    await page.locator('#stage tbody').getByRole('button', { name: 'Nút row' }).first().click();
    await k.wait(500);
    await k.idle();
    await step('row', await k.events());
    for (const index of [0, 1])
      await page.locator('#stage tbody input[type=checkbox]').nth(index).click({ force: true });
    await k.wait(300);
    await k.press('Nút bulk');
    await step('bulk', await k.events());
    await k.go('custom/1/detail');
    await k.now('detail');
    await k.press('Nút detail');
    // The list and the record are read together, in any order.
    await step('detail ran', sorted(await k.events()));
    await k.press('Sửa');
    await k.fill('Ghi chú', 'Mới');
    await k.events();
    await k.press('Lưu');
    await step('hooks', await k.events());
    await k.go('hidden');
    await k.now('hidden');
    await k.go('hidden/create');
    await k.now('hidden create');
    await k.go('hidden/1/detail');
    await k.now('hidden detail');
  },

  /** Each action alone, together with the list. */
  async permissions(tools) {
    const { step } = tools;
    const k = kit(tools);
    for (const action of ACTIONS.slice(1)) {
      await k.start({ allowed: codes(['LIST', action]) });
      await k.go('order');
      await step(action + ': buttons', (await k.buttons()).toSorted());
      await step(action + ': cell', await k.cell('DH1').count());
      for (const path of ['create', '1/detail', '1/update', 'configuration']) {
        await k.go('order/' + path);
        await step(action + ' ' + path + ': fields', (await k.fields()).length);
        await step(action + ' ' + path + ': save', await k.button('Lưu').count());
        await k.go('order');
      }
    }
  },

  async remove(tools) {
    const { step, page } = tools;
    const k = kit(tools);
    await k.start();
    await k.go('order');
    await k.events();
    const boxes = page.locator('#stage tbody input[type=checkbox]');
    const answer = async (name) => {
      await page.getByRole('dialog').getByRole('button', { name }).click();
      await k.wait(600);
      await k.idle();
    };
    await boxes.first().click({ force: true });
    await k.wait(300);
    await k.press('Xóa');
    await step(
      'question for one',
      (await page.getByRole('dialog').innerText())
        .replace(/\b(close|help|warning|info|error|delete)\b|\s+/g, ' ')
        .trim(),
    );
    await answer(/^(Hủy|Không|Đóng)/);
    await step('kept', await k.events());
    await k.press('Xóa');
    await answer(/^(Xóa|Xoá|Có|Đồng ý|Xác nhận)/);
    await step('deleted', [await k.events(), await k.messages()]);
    await boxes.nth(1).click({ force: true });
    await boxes.nth(2).click({ force: true });
    await k.wait(300);
    await page.evaluate(() => window.sd.generic({ fail: { delete: 'Đơn đang giao' } }));
    await k.press('Xóa');
    await answer(/^(Xóa|Xoá|Có|Đồng ý|Xác nhận)/);
    await step('refused', [await k.events(), await k.says('Đơn đang giao')]);
  },

  async configuration(tools) {
    const { step, page } = tools;
    const k = kit(tools);
    await k.start();
    await k.go('order');
    await k.events();
    await k.press('Cấu hình');
    await k.now('open');
    const part = (id) => page.locator(`[data-autoid="${id}"]`).locator('visible=true').first();
    const text = (id, name) =>
      part(id)
        .getByRole('textbox', { name: new RegExp('^' + name) })
        .first();
    const box = (id, name) => part(id).getByRole('checkbox', { name, exact: true });
    const fill = async (field, value) => {
      await field.fill(value);
      await field.blur();
      await k.wait(100);
    };
    await fill(text('generic-property-code', 'Nhãn'), 'Đơn số');
    await fill(text('generic-property-code', 'Giá trị mặc định'), 'DH');
    await fill(text('generic-property-total', 'Giá trị mặc định'), '15');
    await box('generic-property-total', 'Bắt buộc').click({ force: true });
    await box('generic-property-code', 'Cho phép tạo').click({ force: true });
    await step('locked', await box('generic-property-code', 'Cho phép sửa').isDisabled());
    await fill(text('generic-property-status', 'Nhãn lựa chọn'), 'Vừa nhận');
    await fill(text('generic-property-status', 'Màu'), 'warning');
    await fill(text('generic-property-customer', 'Mẫu hiển thị'), '${name} - ${phone}');
    await fill(text('generic-property-customer', 'Trường tìm kiếm'), 'phone, name,');
    const tab = async (name) => {
      await page.getByRole('tab', { name }).click();
      await k.wait(400);
    };
    await tab('Danh sách');
    await fill(k.field('Tiêu đề'), 'Đơn của xưởng');
    await fill(k.field('Số dòng mỗi trang').or(k.field('Số dòng mỗi trang', 'spinbutton')).first(), '25');
    await box('generic-column-due', 'Ngày giao').click({ force: true });
    await box('generic-column-note', 'Hiện mặc định').click({ force: true });
    await box('generic-column-total', 'Lọc').click({ force: true });
    await k.press('Chuyển Khách lên');
    await k.press('Chuyển Trạng thái xuống');
    await tab('Form');
    await fill(k.field('Tiêu đề'), 'Đơn ${code}');
    await tab('Nhập Excel');
    await box('generic-import-status', 'Trạng thái').click({ force: true });
    await fill(text('generic-import-customer', 'Trường so khớp'), 'phone');
    await step(
      'import',
      await page
        .locator('[data-autoid^="generic-import-"]')
        .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-autoid'))),
    );
    await k.choose('Khóa upsert', 'Tổng tiền');
    await k.press('Lưu');
    await step('messages', await k.messages());
    await k.now('saved');
    await step('table', await k.table());
    await k.go('order/1/detail');
    await k.now('detail');
    await step('fields', await k.fields());
    await k.go('order/configuration');
    await fill(text('generic-property-code', 'Nhãn'), '');
    await k.press('Lưu');
    await step('refused', [await k.messages(), await k.events()]);
  },

  async importing(tools) {
    const { step, page } = tools;
    const k = kit(tools);
    const book = async (all) => {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Data');
      for (const row of all) sheet.addRow(row);
      return Buffer.from(await workbook.xlsx.writeBuffer());
    };
    const head = [
      ['code', 'customer', 'status', 'total', 'due', 'paid'],
      ['Số đơn', 'Khách', 'Trạng thái', 'Tổng tiền', 'Ngày giao', 'Đã cọc'],
      ['', '', 'Mới, Xong', '', '', ''],
    ];
    const read = async (name, all) => {
      const chooser = page.waitForEvent('filechooser');
      await page.getByRole('button', { name }).locator('visible=true').first().click();
      await (
        await chooser
      ).setFiles({
        name: 'don.xlsx',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        buffer: await book([...head, ...all]),
      });
      await k.wait(1200);
    };
    const cells = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('[role=dialog] tbody tr')]
          .filter((row) => row.getClientRects().length)
          .map((row) =>
            [...row.querySelectorAll('td, th')].map((cell) => {
              const copy = cell.cloneNode(true);
              for (const icon of copy.querySelectorAll('mat-icon, sd-icon, .sd-glyph, svg')) icon.remove();
              return copy.textContent
                .replace(/\s+/g, ' ')
                .replace(/Lỗi: ?/g, 'Lỗi: ')
                .trim();
            }),
          ),
      );
    await k.start({
      schemas: { ...schemas, order: order({ import: { upsertKey: 'code' } }) },
    });
    await k.go('order');
    await k.events();
    await k.press('Nhập Excel');
    await read('Chọn tệp Excel', [
      ['DH1', 'An', 'Xong', 700, '25/12/2026', 'Có'],
      ['DH7', 'Bình', 'new', 800, '', ''],
      ['DH8', 'Ai đó', 'Mới', 900, '', ''],
    ]);
    await step('read', await cells());
    await page.getByRole('button', { name: 'Xác nhận & Lưu' }).click();
    await k.wait(1500);
    await step('saved: requests', sorted(await k.events()));
    await step('saved: rows', await cells());
    await step(
      'saved: message',
      (await k.messages()).filter((text) => text.includes('Đã tạo')),
    );
    await read('Đổi tệp', [
      ['', 'An', 'Mới', 700, '', ''],
      ['DH1', 'An', 'Lạ', 'x', '31/02/2026', 'có lẽ'],
    ]);
    await step('wrong', await cells());
    await step('wrong: requests', sorted(await k.events()));
  },
};
