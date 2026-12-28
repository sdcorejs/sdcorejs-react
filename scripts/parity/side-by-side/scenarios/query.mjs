// The query bar, the query builder and the viewer of videos.
import { both, same, withScreen, written } from '../screen.mjs';

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

const NAMES = ['Lớn hơn', 'Trống', 'Bằng'];
/** The words of a query bar without the ":" of Angular. */
const plain = (words) => words.replace(/ :(?= |$)/g, '');
/** The buttons and fields of a query bar, without the pictures of Angular and the operators that React reads out. */
const parts = (list) =>
  list
    .filter((line) => !line.startsWith('img '))
    .map((line) => NAMES.reduce((rest, name) => rest.replace(` ${name}`, ''), plain(line)));
/** The queries to read data with. */
const applied = (events) => events.filter(([name]) => name === 'onApply').map(([, query]) => query);
const last = (list) => list.at(-1) ?? null;

export function accept(result) {
  const changes =
    'React tells every change with onQueryChange, which a controlled bar needs. Angular tells it together with onApply.';
  result.accept(
    'queryBar',
    'A chip of React has no ":" between its name and its value. Its button says the operator, also when only the value can be seen.',
    both(
      (angular, react) =>
        Array.isArray(angular[1]) &&
        typeof angular[1][0] === 'string' &&
        plain(angular[0]) === react[0] &&
        same(parts(angular[1]), parts(react[1])) &&
        same(angular[2], react[2]),
    ),
  );
  result.accept(
    'queryBar',
    'With mode "inline" a chip of React turns into a field after a press. In Angular the fields are there all the time, and a chip without a known field cannot be seen.',
    both((angular, react, step) => {
      const removes = (all) => all.filter((line) => /^button Xóa bộ lọc (?!unknown)/.test(line));
      return step === 'inline' && same(removes(angular[1]), removes(react[1])) && same(angular[2], react[2]);
    }),
  );
  result.accept(
    'queryBar',
    'The small window of React belongs to the bar and has buttons to apply and to cancel.',
    both(
      (angular, react, step) =>
        step.endsWith('a new condition') &&
        react[0].startsWith(plain(angular[0])) &&
        same(angular[1], react[1]),
    ),
  );
  result.accept(
    'queryBar',
    'Enter applies the value of a chip. In the small window of Angular the value waits until the window closes.',
    both(
      (angular, react, step) =>
        step.endsWith('its value') &&
        react[0] === 'Họ tên Bình' &&
        plain(angular[0]) === 'Họ tên' &&
        last(react[1])[1].filters[0].data === 'Bình',
    ),
  );
  result.accept(
    'queryBar',
    changes,
    both(
      (angular, react, step) =>
        /the word is searched|Backspace twice/.test(step) &&
        // The field of an inline chip in Angular holds the value, so it is no text.
        react[0].replace(step.startsWith('inline') ? ' Bình' : '', '') === plain(angular[0]) &&
        same(last(applied(angular[1])), last(applied(react[1]))),
    ),
  );
  result.accept(
    'queryBarMethods',
    changes,
    both((angular, react, step) => {
      if (step === 'its value') return same(angular, applied(react)) && last(react)[1].filters[1].data === 5;
      if (step === 'removed' || step === 'cleared')
        return plain(angular[0]) === react[0] && same(applied(angular[1]), applied(react[1]));
      return step === 'applied' && plain(angular[0]) === react[0] && same(angular[1], react[1]);
    }),
  );
  result.accept(
    'queryBarMethods',
    'Enter applies the value of a chip. In the small window of Angular the value waits until the window closes.',
    both(
      (angular, react, step) =>
        step === 'the required field' && angular[1].length === 1 && same(react[1], []),
    ),
  );
  result.accept(
    'previewVideo',
    'React says that there is no video. Angular leaves the place empty.',
    both((angular, react, step) => step === 'nothing' && same(react, ['Chưa có video', angular[1]])),
  );
  result.accept(
    'queryBuilder',
    'React tells only what a person changes. Angular also tells the value that it was given.',
    both(
      (angular, react) =>
        angular.length === 3 &&
        same(angular.slice(0, 2), react.slice(0, 2)) &&
        angular[2].length === 3 &&
        !react[2].length,
    ),
  );
}

const queryFields = [
  { key: 'name', label: 'Họ tên', type: 'string' },
  { key: 'age', label: 'Tuổi', type: 'number', operators: true },
  { key: 'active', label: 'Hoạt động', type: 'boolean' },
  { key: 'born', label: 'Ngày sinh', type: 'date' },
  {
    key: 'area',
    label: 'Khu vực',
    type: 'values',
    group: 'Nơi làm',
    option: {
      items: [
        { id: 'N', name: 'Miền Bắc' },
        { id: 'S', name: 'Miền Nam' },
      ],
      valueField: 'id',
      displayField: 'name',
    },
  },
];
const builderFields = [
  { key: 'name', label: 'Họ tên', type: 'string' },
  { key: 'other', label: 'Tên khác', type: 'string' },
  { key: 'age', label: 'Tuổi', type: 'number', min: 0, max: 120 },
  { key: 'active', label: 'Hoạt động', type: 'boolean', trueLabel: 'Bật', falseLabel: 'Tắt' },
  { key: 'born', label: 'Ngày sinh', type: 'date' },
  {
    key: 'area',
    label: 'Khu vực',
    type: 'values',
    values: [
      { value: 'N', display: 'Miền Bắc' },
      { value: 'S', display: 'Miền Nam' },
    ],
  },
];
/** The option of a query bar or a query builder, with its calls written down. */
const spied = (data) => {
  const say = (name) => (value) => window.sd.events.push(value === undefined ? name : [name, value]);
  const option = { ...data.option };
  for (const name of data.calls) option[name] = say(name);
  return { is: data.is, option, held: true };
};
const clean = (list) => list.map((one) => one.replace(/\s+/g, ' ').trim()).filter(Boolean);
/** The choices, without the name of the icon before them and the key behind them. */
const options = async (page) =>
  clean(await page.getByRole('option').filter({ visible: true }).allInnerTexts()).map((one) =>
    one.replace(/^[a-z_]+ (?=\p{Lu})/u, '').replace(/ Enter$/, ''),
  );

export const scenarios = withScreen({
  async queryBar({ page, show, step, text, aria, events, wait, focus }) {
    const calls = ['onQueryChange', 'onApply'];
    const bar = (option) =>
      show('piece', spied, {
        is: 'SdQueryBar',
        calls,
        option: { fields: queryFields, autoId: 'bar', ...option },
      });
    const filters = [
      { field: 'name', operator: 'CONTAIN', data: 'An' },
      { field: 'age', operator: 'GREATER_THAN', data: 30 },
      { field: 'active', operator: 'EQUAL', data: true },
      { field: 'born', operator: 'BETWEEN', data: { from: '2024-01-01', to: '2024-01-31' } },
      { field: 'area', operator: 'IN', data: ['N', 'S'] },
      { field: 'name', operator: 'NULL' },
      { field: 'unknown', operator: 'EQUAL', data: 1 },
    ];
    for (const [label, option] of Object.entries({
      empty: {},
      filled: { filters },
      'filled, with a search': { filters: filters.slice(0, 1), showSearch: true, search: 'bình' },
      'all operators': { filters, showOperatorOnChip: true },
      'operators when needed': { filters, showOperatorOnChip: 'auto' },
      or: { filters: filters.slice(0, 2), logic: 'OR', showLogicToggle: true },
      inline: { filters, mode: 'inline' },
      pinned: {
        fields: [
          { ...queryFields[0], pinned: true },
          { ...queryFields[1], pinned: true, required: true },
        ],
      },
      'own words': { searchPlaceholder: 'Tìm khách', showSearch: true },
      saves: { showSavedFilters: true, savedFiltersKey: 'parity' },
    })) {
      await bar(option);
      await wait(300);
      await step(label, [await text(), await aria(), await events()]);
    }
    for (const applyOn of ['search', 'commit'])
      for (const mode of ['popover', 'inline']) {
        const name = `${mode}, ${applyOn}: `;
        await bar({ mode, applyOn, showSearch: true });
        const input = page.locator('#stage').getByRole('combobox').first();
        await input.click();
        await wait(400);
        await step(name + 'fields', await options(page));
        await page.getByRole('option', { name: /Họ tên/ }).click();
        await wait(400);
        await step(name + 'a new condition', [await text(), await events()]);
        await page.keyboard.type('Bình');
        await page.keyboard.press('Enter');
        await wait(500);
        await step(name + 'its value', [await text(), await events(), await focus()]);
        await page.keyboard.press('Escape');
        await wait(300);
        await input.click();
        await page.keyboard.type('kh');
        await wait(400);
        await step(name + 'a word', await options(page));
        await page.keyboard.press('Enter');
        await wait(400);
        await step(name + 'the word is searched', [await text(), await events()]);
        await page.keyboard.press('Escape');
        await wait(200);
        await input.focus();
        await page.keyboard.press('Backspace');
        await wait(100);
        await page.keyboard.press('Backspace');
        await wait(300);
        await step(name + 'Backspace twice', [await text(), await events()]);
        const search = page.locator('#stage').getByRole('button', { name: /^Tìm/ });
        await step(name + 'a search button', await search.count());
        if (await search.count()) {
          await search.first().click();
          await wait(200);
          await step(name + 'searched', await events());
        }
      }
  },
  async queryBarMethods({ page, show, step, text, wait, events }) {
    const calls = ['onQueryChange', 'onApply'];
    await show('piece', spied, {
      is: 'SdQueryBar',
      calls,
      option: {
        fields: [{ ...queryFields[0], required: true, pinned: true }, ...queryFields.slice(1)],
        showSearch: true,
      },
    });
    const ask = (run, ...args) =>
      page.evaluate(
        ([run, args]) => new Function('bar', 'args', `return bar.${run}`)(window.sd.ref(), args) ?? null,
        [run, args],
      );
    await step('invalid', await ask('invalidFields()'));
    await ask('addFilter(args[0])', queryFields[1]);
    await wait(500);
    await step('a new chip', [await page.getByRole('dialog').count(), await ask('invalidFields()')]);
    await page.keyboard.type('5');
    await page.keyboard.press('Enter');
    await wait(500);
    await step('its value', await events());
    await ask('openField(args[0])', 'name');
    await wait(500);
    await page.keyboard.type('An');
    await page.keyboard.press('Enter');
    await wait(500);
    await step('the required field', [await events(), await ask('invalidFields()')]);
    await ask('applySearch()');
    await wait(200);
    await step('applied', [await text(), await events()]);
    await ask('removeFilter(args[0])', 1);
    await wait(200);
    await step('removed', [await text(), await events()]);
    await ask('clearAll()');
    await wait(200);
    await step('cleared', [await text(), await events()]);
  },
  async queryBuilder({ page, show, step, text, shown, wait, events, focus }) {
    const words = () => text(undefined, written);
    const calls = ['onValueChange', 'onFiltersChange', 'onRootLogicChange'];
    const builder = (option) =>
      show('piece', spied, { is: 'SdQueryBuilder', calls, option: { fields: builderFields, ...option } });
    const value = {
      operator: 'AND',
      data: [
        { field: 'name', operator: 'CONTAIN', data: 'An' },
        {
          operator: 'OR',
          data: [
            { field: 'age', operator: 'BETWEEN', data: { from: 18, to: 60 } },
            { field: 'area', operator: 'IN', data: ['N', 'S'] },
            { field: 'active', operator: 'EQUAL', data: false },
          ],
        },
        {
          field: 'born',
          operator: 'GREATER_OR_EQUAL',
          // The page of Angular stops when this kind is left out or the keys come in another order.
          dataType: 'date-relative',
          data: { amount: 7, direction: 'previous', unit: 'day' },
        },
        { field: 'born', operator: 'NOT_NULL' },
      ],
    };
    for (const [label, option] of Object.entries({
      empty: {},
      filled: { value },
      disabled: { value, disabled: true },
      viewed: { value, mode: 'view' },
      'viewed, empty': { mode: 'view' },
      filters: { filters: value.data.slice(0, 1), rootLogic: 'OR' },
      'compares fields': { value, comparisonMode: 'value-or-field' },
    })) {
      await builder(option);
      await wait(300);
      await step(label, [await words(), await shown(), await events()]);
    }
    await builder({ comparisonMode: 'value-or-field' });
    const stage = page.locator('#stage');
    const plus = stage.getByRole('button', { name: /Thêm/ });
    const add = async (name, at = 0) => {
      await plus.nth(at).click();
      await wait(400);
      await page.getByRole('menuitem', { name }).click();
      await wait(400);
    };
    await add(/Điều kiện/);
    await step('a condition', [await words(), await events()]);
    const pick = async (at, name) => {
      await stage.getByRole('combobox').nth(at).click();
      await wait(400);
      const all = await options(page);
      await page.getByRole('option', { name, exact: true }).click();
      await wait(400);
      return all;
    };
    await step('its fields', await pick(0, 'Họ tên'));
    await step('a field', [await words(), await shown(), await events()]);
    await stage.getByRole('textbox').last().fill('An');
    await wait(100);
    await page.keyboard.press('Tab');
    await wait(300);
    await step('a value', await events());
    await step('what it compares with', await pick(1, 'Chọn trường'));
    await step('the fields for it', await pick(2, 'Tên khác'));
    await step('compared with a field', [await words(), await shown(), await events()]);
    await add(/Nhóm/);
    await step('a group', [await words(), await events()]);
    await add(/Điều kiện/, 1);
    await step('a condition in it', [await words(), await events()]);
    await stage.getByRole('radio', { name: 'OR' }).first().click({ force: true });
    await wait(200);
    await step('or', await events());
    const remove = stage.getByRole('button', { name: /Xóa|Xoá|Gỡ/ });
    await remove.last().click();
    await wait(400);
    await step('removed', [await words(), await events(), await focus()]);
  },
  async previewVideo({ page, show, step, wait, events, text, aria }) {
    await show('piece', { is: 'SdPreviewVideo', source: null });
    await step('nothing', [await text(), await aria()]);
    await show('piece', {
      is: 'SdPreviewVideo',
      source: '/none.mp4',
      fileName: 'Giới thiệu.mp4',
      tell: ['download', 'loadError'],
    });
    await wait(1200);
    await step('a missing file', [await text(), (await events()).map((event) => event[0] ?? event)]);
    await step('buttons', await page.locator('#stage').getByRole('button').count());
  },
});
