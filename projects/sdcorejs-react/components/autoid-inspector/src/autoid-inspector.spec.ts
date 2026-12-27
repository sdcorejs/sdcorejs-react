import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { auditAutoids } from './autoid-audit.js';
import { REQUIRED_SELECTOR } from './autoid-components.js';
import { autoidStates, serializeAutoids } from './autoid-export.js';
import { AutoidHighlight } from './autoid-highlight.js';
import type { AutoidElement, AutoidStep } from './autoid-inspector.model.js';
import { scanAutoids } from './autoid-scanner.js';
import { observeScope, resolveScope } from './autoid-scope.js';

let page: HTMLElement;
beforeEach(() => {
  // jsdom has no layout.
  HTMLElement.prototype.checkVisibility = function () {
    return !this.closest('[style*="display: none"]');
  };
  page = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
  document.body.replaceChildren();
  document.title = '';
});

const region = { id: 'page', kind: 'page', title: 'Trang' } as const;
const result = (html: string, required = '') => {
  page.innerHTML = html;
  return scanAutoids([{ el: page, region }], required);
};
const scan = (html: string, required = '') => result(html, required).rows.map((row) => row.element);

it('lists elements in order with an XPath and the component around them', () => {
  const items = scan(`
    <div class="sd-input"><input data-autoid="forms-input-email" placeholder="Email" value="a@b.c"></div>
    <div class="sd-input sd-input-number"><input data-autoid="n"></div>
    <div class="sd-input sd-selection"><input data-autoid="s"></div>
    <div class="sd-input sd-selection"><div class="ant-select-auto-complete"><input data-autoid="a"></div></div>
    <div class="sd-input sd-chip-field"><div class="sd-chip-calendar__trigger" data-autoid="c"></div></div>
    <fieldset class="sd-time" data-autoid="r"><div class="sd-input"><input data-autoid="r-from"></div></fieldset>
    <button class="sd-button other" data-autoid="b">Save</button>
    <button data-autoid='x"y' data-other>Plain</button>`);
  expect(items.map(({ stt, tag }) => [stt, tag])).toEqual([
    [1, 'sd-input'],
    [2, 'sd-input-number'],
    [3, 'sd-select'],
    [4, 'sd-autocomplete'],
    [5, 'sd-chip-calendar'],
    [6, 'sd-time-range'],
    [7, 'sd-time-range'],
    [8, 'sd-button'],
    [9, 'button'],
  ]);
  expect(items[0]).toMatchObject({
    name: 'Email',
    text: 'a@b.c',
    visible: true,
    xpath: '//*[@data-autoid="forms-input-email"]',
  });
  expect(items[8]!.xpath).toBe(`//*[@data-autoid='x"y']`);
});

it('names an element as a screen reader would', () => {
  const name = (html: string) => scan(html)[0]!.name;
  expect(name('<label for="x.y">Address</label><input id="x.y" data-autoid="a" aria-label="Other">')).toBe(
    'Address',
  );
  expect(name('<b id="t">Order</b><b id="u">7</b><div data-autoid="a" aria-labelledby="t u"></div>')).toBe(
    'Order 7',
  );
  expect(name('<input data-autoid="a" aria-label="" placeholder="Search">')).toBe('Search');
  expect(name('<div data-autoid="a" title="Hint">x</div>')).toBe('Hint');
});

it('keeps long text short and a password out', () => {
  expect(scan(`<div data-autoid="a">${'x'.repeat(120)}</div>`)[0]!.text).toHaveLength(80);
  expect(scan('<input type="password" data-autoid="a" value="secret">')[0]!.text).toBe('');
});

it('reads the state that components write', () => {
  const [item] = scan(`<input data-autoid="a" data-disabled="true" data-loading="false" data-empty="true"
    data-value="v" data-required="true" data-maxlength="100" data-minlength="5" data-pattern="VN_PHONE"
    data-error-message="Wrong" data-type="success" data-title="T" data-message="M">`);
  expect(item!.state).toEqual({
    disabled: 'true',
    loading: 'false',
    empty: 'true',
    dataValue: 'v',
    required: 'true',
    maxlength: '100',
    minlength: '5',
    pattern: 'VN_PHONE',
    errorMessage: 'Wrong',
    type: 'success',
    title: 'T',
    message: 'M',
  });
});

it('groups the elements of a table after the page', () => {
  const { rows, regions } = result(
    `<div class="sd-table" data-autoid="orders"><input data-autoid="search"></div><i data-autoid="outside"></i>
     <div class="sd-table" data-autoid="orders"><input data-autoid="search"></div>`,
  );
  expect(regions.map(({ kind, scope }) => [kind, scope])).toEqual([
    ['page', undefined],
    ['table', 'orders'],
    ['table', 'orders'],
  ]);
  expect(new Set(regions.map(({ id }) => id)).size).toBe(3);
  expect(rows.map(({ element }) => [element.autoid, element.tableScope])).toEqual([
    ['orders', undefined],
    ['outside', undefined],
    ['orders', undefined],
    ['search', 'orders'],
    ['search', 'orders'],
  ]);
});

it('finds fields and buttons without a data-autoid', () => {
  const missing = scan(
    `<button class="sd-button">One</button>
     <button class="sd-button" data-autoid="two">Two</button>
     <div class="sd-table" data-autoid="t"><button class="sd-button">Three</button></div>
     <div class="sd-input sd-input--view">Shown as text</div>
     <div class="sd-date-range"><div class="sd-input"><input></div></div>
     <div class="custom"></div>
     <div class="sd-autoid-inspector"><button class="sd-button">Inspector</button></div>`,
    REQUIRED_SELECTOR + ',.custom',
  ).filter((item) => item.missingAutoid);
  expect(missing.map(({ tag, xpath, tableScope }) => [tag, xpath, tableScope])).toEqual([
    ['sd-button', '(//*[contains(concat(" ", normalize-space(@class), " "), " sd-button ")])[1]', undefined],
    [
      'sd-date-range',
      '(//*[contains(concat(" ", normalize-space(@class), " "), " sd-date-range ")])[1]',
      undefined,
    ],
    ['div', expect.stringMatching(/^\(\/\/div\)\[\d+\]$/), undefined],
    ['sd-button', '(//*[contains(concat(" ", normalize-space(@class), " "), " sd-button ")])[3]', 't'],
  ]);
  expect(missing[0]!.warning).toContain('autoid');
  // The paths lead back to the elements.
  const found = (path: string) =>
    document.evaluate(path, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE).singleNodeValue;
  expect(found(missing[3]!.xpath)?.textContent).toBe('Three');
  expect(found(missing[2]!.xpath)).toBe(page.querySelector('.custom'));
});

it('counts repeated and missing ids', () => {
  const { rows } = result(
    `<i data-autoid="constructor"></i><i data-autoid="constructor"></i><i data-autoid="once" style="display: none"></i>
     <main id="m"><button class="sd-button a b">${'x'.repeat(200)}</button></main>`,
    REQUIRED_SELECTOR,
  );
  const audit = auditAutoids(rows);
  expect(audit).toMatchObject({
    total: 4,
    duplicates: { constructor: 2 },
    duplicateCount: 1,
    missingCount: 1,
  });
  expect(audit.missing[0]).toMatchObject({ tag: 'sd-button', selector: 'main#m > button.sd-button.a' });
  expect(audit.missing[0]!.outerHtmlPreview).toHaveLength(160);
  expect(autoidStates(rows[2]!.element)).toEqual(['ẩn']);
});

const names = () => resolveScope({}, document).roots.map((root) => [root.region.kind, root.region.title]);
it('gives every open layer a group, the newest first', () => {
  document.title = 'Orders';
  page.innerHTML = '<i data-autoid="page"></i>';
  document.body.insertAdjacentHTML(
    'beforeend',
    `<div><div class="ant-modal-wrap"><div role="dialog" aria-labelledby="t"><b id="t">Edit order</b>
       <div class="sd-popup" role="dialog" aria-label="Calendar"><i data-autoid="day"></i></div></div></div></div>
     <div class="ant-modal-wrap" style="display: none"><i data-autoid="closed"></i></div>
     <div class="ant-drawer"><i data-autoid="closed-too"></i></div>
     <div class="sd-core sd-notify"><i></i></div>
     <div class="ant-dropdown"><i data-autoid="menu-item"></i></div>
     <div class="ant-popover"><i></i></div>`,
  );
  expect(names()).toEqual([
    ['overlay', 'Lớp nổi 1'],
    ['overlay', 'menu-item'],
    ['overlay', 'Calendar'],
    ['overlay', 'Edit order'],
    ['page', 'Trang'],
  ]);
  const { roots, tabName, path } = resolveScope({}, document);
  expect([tabName, path]).toEqual(['Orders', '/']);
  const { rows } = scanAutoids(roots);
  expect(rows.map(({ element }) => element.autoid)).toEqual(['menu-item', 'day', 'page']);
  const bare = resolveScope({ includeOverlays: false }, document).roots;
  expect(scanAutoids(bare).rows.map(({ element }) => element.autoid)).toEqual(['page']);
});

it('scans the open tab of the tab router, and counts the others', () => {
  page.innerHTML = `<nav><i data-autoid="menu"></i></nav><div class="sd-tab-router">
    <i id="tab-two"><b data-icon="star"></b><b class="sd-tab-router__name">Customers</b></i>
    <div id="one" class="sd-tab-router__pane" data-active="false"><i data-autoid="save"></i></div>
    <div id="two" class="sd-tab-router__pane" data-active="true" aria-labelledby="tab-two"><i data-autoid="save"></i></div>
    <div id="three" class="sd-tab-router__pane" data-active="false"><i data-autoid="wrong-tab"></i></div></div>`;
  const scope = resolveScope({ root: page, includeShell: true }, document);
  expect(scope).toMatchObject({ tabName: 'Customers', tabIcon: 'star', otherTabs: 2 });
  expect(scope.roots[0]!.el.id).toBe('two');
  const { rows } = scanAutoids(scope.roots);
  expect(rows.map(({ element }) => element.autoid)).toEqual(['save', 'menu']);
  expect(auditAutoids(rows).duplicateCount).toBe(0);
});

it('scans a part of the page, with or without the rest', () => {
  page.innerHTML = '<nav><i data-autoid="menu"></i></nav><main><i data-autoid="content"></i></main>';
  const root = page.querySelector('main');
  const at = (includeShell: boolean) =>
    scanAutoids(resolveScope({ root, includeShell }, document).roots).rows.map(({ element }) => [
      element.autoid,
      element.region.split(':')[0],
    ]);
  expect(at(false)).toEqual([['content', 'page']]);
  expect(at(true)).toEqual([
    ['content', 'page'],
    ['menu', 'shell'],
  ]);
});

it('tells when a layer opens, hides or goes away, and when the address changes', async () => {
  const onChange = vi.fn();
  const stop = observeScope(document, onChange);
  const settled = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    const { calls } = onChange.mock;
    onChange.mockClear();
    return calls.flat();
  };
  page.append(document.createElement('p'));
  expect(await settled()).toEqual([]);
  document.body.insertAdjacentHTML('beforeend', '<div class="ant-dropdown"><i></i></div>');
  expect(await settled()).toEqual([true]);
  const menu = document.querySelector<HTMLElement>('.ant-dropdown')!;
  menu.style.display = 'none';
  expect(await settled()).toEqual([true]);
  menu.style.display = '';
  expect(await settled()).toEqual([true]);
  menu.remove();
  expect(await settled()).toEqual([true]);
  window.history.replaceState(null, '', '/orders');
  page.append(document.createElement('p'));
  expect(await settled()).toEqual([false]);
  window.history.replaceState(null, '', '/');
  stop();
  menu.style.display = 'none';
  expect(await settled()).toEqual([]);
});

it('marks elements and puts their styles back', () => {
  const { rows } = result(
    `<div class="sd-input" id="field" style="outline: 1px solid red;"><input data-autoid="a"></div>
     <div class="sd-table"><button id="cell" data-autoid="twice"></button></div><i data-autoid="twice"></i>
     <button class="sd-button" id="missing"></button>`,
    REQUIRED_SELECTOR,
  );
  const before = page.innerHTML;
  const highlight = new AutoidHighlight();
  highlight.apply(rows);
  const mark = (id: string) => document.getElementById(id)!.getAttribute('data-sd-autoid-highlight');
  expect([mark('field'), mark('cell'), mark('missing')]).toEqual(['ok', 'duplicate', 'missing']);
  const field = document.getElementById('field')!;
  const outline = field.style.outline;
  highlight.applyActive(field);
  highlight.applyActive(field);
  expect(field.style.outline).toContain('--sd-primary');
  highlight.applyActive(document.getElementById('cell')!);
  expect(field.style.outline).toBe(outline);
  highlight.apply(rows);
  highlight.clear();
  expect(page.innerHTML).toBe(before);
});

const element = (extra: Partial<AutoidElement>): AutoidElement => ({
  region: 'page',
  visible: true,
  stt: 1,
  name: 'Name | alias',
  autoid: 'a',
  tag: 'sd-input',
  text: '',
  xpath: '//*[@data-autoid="a"]',
  duplicate: false,
  state: {},
  ...extra,
});
const step: AutoidStep = {
  id: '1',
  label: 'Orders',
  tabName: 'Orders tab',
  meta: {
    pageUrl: '/orders?x=1',
    pageTitle: 'Orders',
    timestamp: '',
    url: 'http://localhost/orders?x=1',
    pathname: '/orders',
    search: '?x=1',
    queryParams: { x: '1' },
    params: { id: '7' },
  },
  regions: [
    { id: 'dialog', kind: 'overlay', title: 'Edit' },
    { id: 'page', kind: 'page', title: 'Trang' },
    { id: 'orders', kind: 'table', title: 'Bảng', scope: 'orders' },
    { id: 'empty', kind: 'shell', title: 'Khung app' },
  ],
  elements: [
    element({
      region: 'dialog',
      state: { required: 'true', maxlength: '9', invalid: 'true', errorMessage: 'No' },
    }),
    element({ duplicate: true, autoid: 'b', text: 'say "hi"\nthere', visible: false }),
    element({ duplicate: true, autoid: 'b', region: 'orders', state: { dataValue: '5', count: '3' } }),
    element({ autoid: '', missingAutoid: true, xpath: '(//i)[1]', name: '' }),
  ],
};
const bundle = {
  steps: [step],
  requirement: ' AC1 ',
  generatedAt: new Date(2026, 0, 2, 3, 4).toISOString(),
  origin: 'http://localhost',
};

it('writes the bundle for an AI', () => {
  expect(serializeAutoids(bundle, 'md').split('\n')).toEqual([
    '# Ngữ cảnh màn hình để sinh test case',
    '',
    '- Ứng dụng: http://localhost',
    '- Xuất lúc: 02/01/2026 03:04',
    '- Số bước: 1 · 4 phần tử',
    '- Locator: `//*[@data-autoid="<autoid>"]`. Phần tử thiếu autoid ghi xpath theo vị trí.',
    '',
    '## Yêu cầu',
    '',
    'AC1',
    '',
    '## Bước 1 · Orders',
    '',
    '- Tab: Orders tab',
    '- URL: `/orders?x=1`',
    '- Route params: id=7',
    '',
    '### Hộp thoại · Edit',
    '',
    '| # | Tên | Loại | autoid | Ràng buộc | Trạng thái | Giá trị |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    '| 1 | Name \\| alias | sd-input | `a` | bắt buộc · tối đa 9 | invalid: No | — |',
    '',
    '### Trang',
    '',
    '| # | Tên | Loại | autoid | Ràng buộc | Trạng thái | Giá trị |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    '| 1 | Name \\| alias | sd-input | `b` | — | trùng ×2; ẩn | say "hi" there |',
    '| 1 | — | sd-input | THIẾU · `(//i)[1]` | — | thiếu autoid | — |',
    '',
    '### Bảng `orders`',
    '',
    '| # | Tên | Loại | autoid | Ràng buộc | Trạng thái | Giá trị |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    '| 1 | Name \\| alias | sd-input | `b` | — | trùng ×2; 3 dòng | 5 |',
    '',
    '## Cảnh báo autoid',
    '- Bước 1 · Trang: sd-input "—" thiếu autoid, đang dùng `(//i)[1]`',
    '- Bước 1: `b` xuất hiện 2 lần',
  ]);
});

it('writes the bundle as JSON and CSV', () => {
  const json = JSON.parse(serializeAutoids(bundle, 'json')) as {
    version: number;
    meta: object;
    steps: { tab: string; params: object; regions: { kind: string; elements: object[] }[] }[];
  };
  expect(json.version).toBe(2);
  expect(json.meta).toEqual({
    origin: 'http://localhost',
    generatedAt: bundle.generatedAt,
    requirement: 'AC1',
  });
  expect(json.steps[0]).toMatchObject({
    index: 1,
    tab: 'Orders tab',
    url: '/orders?x=1',
    params: { id: '7' },
  });
  expect(json.steps[0]!.regions.map(({ kind, elements }) => [kind, elements.length])).toEqual([
    ['overlay', 1],
    ['page', 2],
    ['table', 1],
    ['shell', 0],
  ]);
  expect(json.steps[0]!.regions[2]!.elements[0]).toEqual({
    name: 'Name | alias',
    tag: 'sd-input',
    autoid: 'b',
    xpath: '//*[@data-autoid="a"]',
    duplicate: true,
    state: { dataValue: '5', count: '3' },
    value: '5',
    visible: true,
  });
  const csv = serializeAutoids(bundle, 'csv');
  expect(csv.split('\n')[0]).toBe(
    'step,region,stt,name,tag,autoid,xpath,required,maxlength,pattern,state,value,visible',
  );
  expect(csv).toContain(
    '1,"Trang",1,"Name | alias","sd-input","b","//*[@data-autoid=""a""]","","","","trùng ×2; ẩn","say ""hi""\nthere",false',
  );
});
