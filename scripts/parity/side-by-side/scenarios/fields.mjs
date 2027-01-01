// Fields that choose or switch: switch, segments, select, autocomplete, tree select, and long texts and spans of time.
import { both, same, withScreen, written } from '../screen.mjs';

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

/** The same but for one place in an answer. */
const but = (at, angular, react) => same(angular.toSpliced(at, 1), react.toSpliced(at, 1));

export function accept(result) {
  result.accept(
    'switch',
    'A switch that is off is an answer, so a required one is valid. In Angular its value stays null until it is touched.',
    both(
      (angular, react, step) =>
        step === 'form' && same(angular, [{ mail: null }, false]) && react[1] === true,
    ),
  );
  result.accept(
    'select',
    'A value that is not in the list says so. Angular says it only for a list from the server, and leaves the field empty for this one.',
    both(
      (angular, react, step) =>
        step === 'unknown' &&
        same(angular[0][1], ['']) &&
        same(react[0][1], ['Không tìm thấy']) &&
        same(angular[1], react[1]),
    ),
  );
  result.accept(
    'select',
    'ArrowDown opens the list. In Angular it changes the value of the closed field.',
    both(
      (angular, react, step) =>
        step === 'ArrowDown' && !angular[0].length && react[0].length === 4 && !react[1].length,
    ),
  );
  const failed =
    'A name that did not load says so at once, with a button to try again. Angular shows an empty field or a row that says it.';
  const asks = 'The list of an autocomplete loads when it opens. Angular loads it with the page.';
  result.accept(
    'selectSearch',
    failed,
    both(
      (angular, react, step) =>
        step.endsWith('no network: at first') &&
        react[0][0] === angular[0][0] + ' Không thể tải dữ liệu Thử lại' &&
        same(react[1], angular[1].slice(0, 1)),
    ),
  );
  result.accept(
    'selectSearch',
    failed,
    both(
      (angular, react, step) =>
        step === 'SdSelect, no network: open' &&
        same(angular[0], ['Chưa tải được tên, selected']) &&
        !react[0].length &&
        same(angular[1], react[1]),
    ),
  );
  result.accept(
    'selectSearch',
    asks,
    both((angular, react, step) => {
      if (!step.startsWith('SdAutocomplete') || !same(angular[0], react[0])) return false;
      const search = JSON.stringify(['asked', { searchText: '', type: 'SEARCH' }]);
      const [more, less] = step.endsWith('open') ? [react[1], angular[1]] : [angular[1], react[1]];
      return (
        same(
          more.filter((event) => JSON.stringify(event) !== search),
          less,
        ) && more.length === less.length + 1
      );
    }),
  );
  result.accept(
    'autocomplete',
    'A value that is not in the list shows its key. Angular shows nothing and fails, because the key is a number.',
    both(
      (angular, react, step) =>
        step === 'unknown' &&
        same(angular[0][1], ['Thành phố']) &&
        same(react[0][1], ['9']) &&
        same(angular[1], react[1]),
    ),
  );
  result.accept(
    'autocomplete',
    'The chosen item is in the list only when it fits what was typed.',
    both(
      (angular, react, step) =>
        step === 'nothing found' && same(angular[0], ['Huế, selected']) && same(react, [[], []]),
    ),
  );
  result.accept(
    'autocomplete',
    'The button to clear leaves the focus in the field. In Angular it goes away with the button.',
    both(
      (angular, react, step) =>
        step === 'cleared' &&
        but(3, angular, react) &&
        angular[3] === null &&
        react[3].startsWith('combobox '),
    ),
  );
  result.accept(
    'autocomplete',
    'The button for a new item stands beside the field, and the list says that nothing was found.',
    both(
      (angular, react, step) =>
        step === 'can be added' && /New item$/.test(angular) && /Không có lựa chọn phù hợp$/.test(react),
    ),
  );
  result.accept(
    'autocomplete',
    'In Angular the button is part of a disabled choice, so a mouse cannot press it.',
    both((angular, react, step) => step === 'added' && !angular.length && same(react, ['sdAdd'])),
  );
  result.accept(
    'treeSelect',
    'The field is a combobox and its arrow a button. The window stands under the field, without a title of its own, and counts.',
    both((angular, react, step) => {
      if (step.endsWith('open')) {
        const calm = ([nodes, words]) => [
          nodes.map(([name, ...rest]) => [name.replace(/, \d+\/\d+$/, ''), ...rest]),
          words.replace('Chọn mục cây Tìm kiếm cây ', '').replace(/ Đã chọn \d+\/\d+| \d+\/\d+/g, ''),
        ];
        return same(calm(angular), calm(react));
      }
      if (step.endsWith('applied'))
        return but(3, angular, react) && react[3] === angular[3].replace('textbox', 'combobox');
      const lines = angular[1].map((line) => line.replace('textbox', 'combobox'));
      return (
        same(angular[0], react[0]) &&
        same(
          lines,
          react[1].filter((line) => !line.startsWith('button Chọn mục cây')),
        )
      );
    }),
  );
  result.accept(
    'timeRange',
    'The two fields have their own label, their own button to clear and more exact names. A value to read is a group with a name.',
    both((angular, react) => {
      const place = angular.findIndex(
        (one) => Array.isArray(one) && typeof one[0] === 'string' && one[0].startsWith('Giờ làm'),
      );
      const calm = ([words, values]) => [
        words.replace('Giờ làm *', 'Giờ làm').replace(/^Giờ làm(?: →(?! \d)| Từ Đến)/, 'Giờ làm'),
        values,
      ];
      const names = (all) =>
        all
          .filter((line) => line !== 'button Xóa giờ' && line !== 'group Giờ làm')
          .map((line) => line.replace(/ · Giờ làm: (Từ|Đến)/, ''));
      const rest = (all) => (place ? all.slice(0, place) : [names(all[1])]);
      return place >= 0 && same(calm(angular[place]), calm(react[place])) && same(rest(angular), rest(react));
    }),
  );
  result.accept(
    'timeRange',
    'The message about a missing end waits until the focus leaves the two fields. In Angular it shows between them.',
    both((angular, react, step) => {
      return (
        ['from', 'nothing'].includes(step) &&
        but(2, angular, react) &&
        angular[2][0].endsWith(' Nhập đủ hai đầu hoặc bật khoảng thời gian mở') &&
        react[2][0] === 'Giờ làm Từ Đến' &&
        same(angular[2][1], react[2][1])
      );
    }),
  );
  result.accept(
    'timeRange',
    'Letters get a message about the time that was typed. Angular leaves the message of the value before.',
    both(
      (angular, react, step) =>
        step.endsWith('words') &&
        but(2, angular, react) &&
        react[2][0].endsWith('Vui lòng nhập giờ hợp lệ theo định dạng HH:mm') &&
        same(angular[2][1], react[2][1]),
    ),
  );
}

/** Shows one component again and again, and says what can be seen and heard. */
const looks =
  ({ show, step, text, aria }) =>
  async (is, cases, common = {}) => {
    for (const [label, props] of Object.entries(cases)) {
      await show('piece', { is, ...common, ...props });
      await step(label, [await text(), await aria()]);
    }
  };
const cities = [
  { id: 1, name: 'Hà Nội' },
  { id: 2, name: 'Đà Nẵng' },
  { id: 3, name: 'Hồ Chí Minh', closed: true },
  { id: 4, name: 'Huế' },
];
const many = Array.from({ length: 14 }, (_, i) => ({ id: i + 1, name: 'Mục ' + (i + 1) }));
const fields = { valueField: 'id', displayField: 'name', disabledField: 'closed', label: 'Thành phố' };
const options = (page) =>
  page
    .getByRole('option')
    .evaluateAll((all) =>
      all
        .filter((one) => one.getBoundingClientRect().height > 0 && one.getAttribute('aria-hidden') !== 'true')
        .map((one) =>
          [
            one.textContent.replace(/\s+/g, ' ').trim(),
            one.getAttribute('aria-selected') === 'true' && 'selected',
            one.getAttribute('aria-disabled') === 'true' && 'disabled',
          ]
            .filter(Boolean)
            .join(', '),
        ),
    );
/** What the form of the page holds. */
const held = (page) =>
  page.evaluate(() => {
    const form = window.parityForm ?? window.sd.form?.();
    return form ? [form.value, form.valid] : null;
  });
const touch = (page) => page.evaluate(() => (window.parityForm ?? window.sd.form()).markAllAsTouched());

/** The words around a field, and what it shows as its value. */
const withFields = (steps) =>
  Object.fromEntries(
    Object.entries(steps).map(([name, run]) => [
      name,
      (tools) =>
        run({
          ...tools,
          text: async (root) =>
            root ? tools.text(root) : [await tools.text(undefined, written), await tools.shown()],
        }),
    ]),
  );
const steps = {
  async switch(tools) {
    const { page, show, step, events, text, aria, wait } = tools;
    await looks(tools)(
      'SdSwitch',
      {
        off: { model: false },
        on: { model: true },
        nothing: { model: null },
        disabled: { model: true, disabled: true },
        required: { model: false, required: true },
        viewed: { model: true, viewed: true },
        'viewed, off': { model: false, viewed: true },
        'no label': { label: undefined, model: true },
      },
      { label: 'Nhận thư' },
    );
    await show('piece', {
      is: 'SdSwitch',
      label: 'Nhận thư',
      name: 'mail',
      model: false,
      form: true,
      required: true,
      tell: ['modelChange', 'sdChange'],
    });
    await step('form', await held(page));
    const field = page.getByRole('switch');
    await field.click();
    await wait(100);
    await step('on', [await events(), await held(page)]);
    await page.keyboard.press('Space');
    await wait(100);
    await step('Space', [await events(), await held(page), await text()]);
    await touch(page);
    await wait(100);
    await step('checked', [await text(), await aria()]);
    await page.getByText('Nhận thư').first().click();
    await wait(100);
    await step('its label', await events());
  },
  async segmented(tools) {
    const { page, show, step, events, text, aria, wait, focus } = tools;
    const items = [
      { value: 'day', label: 'Ngày' },
      { value: 'week', label: 'Tuần' },
      { value: 'month', label: 'Tháng', disabled: true },
      { value: 'year', label: 'Năm' },
    ];
    await looks(tools)(
      'SdSegmentedComponent',
      {
        nothing: {},
        chosen: { model: 'week' },
        disabled: { model: 'week', disabled: true },
        readonly: { model: 'week', readonly: true },
        loading: { model: 'week', loading: true },
        several: { model: ['day', 'year'], option: { multiple: true } },
        required: { required: true },
        'an error': { model: 'day', inlineError: 'Không hợp lệ' },
        'no items': { items: [] },
        unknown: { model: 'else' },
        'only icons': {
          items: [{ value: 'a', label: 'Bảng', prefixIcon: 'check', iconOnly: true }],
          model: 'a',
        },
      },
      { items, label: 'Kỳ' },
    );
    for (const option of [
      {},
      { allowEmpty: true },
      { multiple: true },
      { multiple: true, allowEmpty: true },
    ]) {
      const name = JSON.stringify(option) + ' ';
      await show('piece', {
        is: 'SdSegmentedComponent',
        items,
        option,
        label: 'Kỳ',
        name: 'span',
        form: true,
        model: option.multiple ? [] : null,
        tell: ['modelChange', 'sdChange'],
      });
      for (const label of ['Ngày', 'Tuần', 'Tuần', 'Tháng']) {
        await page.locator('#stage').getByText(label, { exact: true }).click({ force: true });
        await wait(60);
        await step(name + label, [await events(), await held(page)]);
      }
      for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'Home', 'End', 'Space', 'Enter']) {
        await page.keyboard.press(key);
        await wait(60);
        await step(name + key, [await events(), await focus()]);
      }
    }
    await show('piece', {
      is: 'SdSegmentedComponent',
      items,
      label: 'Kỳ',
      name: 'span',
      form: true,
      required: true,
    });
    await touch(page);
    await wait(100);
    await step('checked', [await text(), await aria(), await held(page)]);
  },
  async textarea(tools) {
    const { page, show, step, events, text, wait, patch, focus } = tools;
    await looks(tools)(
      'SdTextarea',
      {
        empty: {},
        filled: { model: 'Dòng 1\nDòng 2' },
        placeholder: { placeholder: 'Viết ở đây' },
        required: { required: true },
        disabled: { model: 'Có', disabled: true },
        readonly: { model: 'Có', readonly: true },
        viewed: { model: 'Dòng 1\nDòng 2', viewed: true },
        'viewed, empty': { viewed: true },
        'viewed inline': { model: 'Có', viewed: 'inline' },
        counted: { model: 'abc', maxlength: 10 },
        'too long': { model: 'abcdefghijk', maxlength: 10 },
        'an error': { inlineError: 'Không hợp lệ' },
        'label above': { labelPlacement: 'top', helperText: 'Tối đa 3 dòng', required: true },
      },
      { label: 'Ghi chú' },
    );
    await show('piece', {
      is: 'SdTextarea',
      label: 'Ghi chú',
      name: 'note',
      form: true,
      required: true,
      minlength: 3,
      maxlength: 6,
      pattern: '^[a-z\\s]*$',
      model: '',
      tell: ['modelChange', 'sdChange'],
    });
    const field = page.locator('#stage textarea');
    for (const value of ['ab', 'abc', 'abcdefgh', 'ABC', '   ', '']) {
      await field.fill(value);
      await wait(60);
      await field.blur();
      await wait(100);
      await step(`"${value}"`, [await text(), await held(page), await events()]);
    }
    await field.fill('ab');
    await field.press('Enter');
    await wait(60);
    await step('Enter', [await field.inputValue(), await events()]);
    await patch({ model: 'xyz' });
    await step('from outside', [await field.inputValue(), await events(), await held(page)]);
    await show('piece', {
      is: 'SdTextarea',
      label: 'Ghi chú',
      model: 'a',
      autoHeight: true,
      rows: 2,
      tell: ['modelChange'],
    });
    const height = () => field.evaluate((one) => Math.round(one.getBoundingClientRect().height));
    const before = await height();
    await field.fill('a\n'.repeat(9));
    await wait(150);
    await step('grows', (await height()) > before + 60);
    await step('focus', await focus());
  },
  async select(tools) {
    const { page, show, step, events, text, wait, patch, focus } = tools;
    const look = looks(tools);
    await look(
      'SdSelect',
      {
        empty: {},
        chosen: { model: 2 },
        unknown: { model: 9 },
        zero: { model: 0, items: [{ id: 0, name: 'Không' }] },
        several: { model: [1, 4], multiple: true },
        required: { required: true },
        placeholder: { placeholder: 'Chọn một' },
        disabled: { model: 2, disabled: true },
        viewed: { model: 2, viewed: true },
        'viewed, several': { model: [1, 4], multiple: true, viewed: true },
        'viewed, empty': { viewed: true },
        'viewed, link': { model: 2, viewed: true, hyperlink: 'https://a.example/x' },
        'an error': { inlineError: 'Không hợp lệ', model: 1 },
        'label above': { labelPlacement: 'top', helperText: 'Nơi giao', required: true },
        'plain values': {
          items: ['a', 'b'],
          valueField: undefined,
          displayField: undefined,
          disabledField: undefined,
          model: 'b',
        },
        operators: { model: 2, operators: ['EQUAL', 'NOT_EQUAL'], operator: 'EQUAL' },
      },
      { items: cities, ...fields },
    );
    const base = {
      is: 'SdSelect',
      items: cities,
      ...fields,
      name: 'city',
      form: true,
      tell: ['modelChange', 'sdChange', 'sdSelection'],
    };
    const field = page.locator('#stage').getByRole('combobox');
    await show('piece', { ...base, model: null, required: true });
    await field.click();
    await wait(400);
    await step('open', await options(page));
    await page.getByRole('option', { name: 'Hồ Chí Minh' }).click({ force: true });
    await wait(200);
    await step('one that is closed', await events());
    await page.getByRole('option', { name: 'Đà Nẵng' }).click();
    await wait(400);
    await step('chosen', [await events(), await held(page), await text(), await focus()]);
    await field.press('ArrowDown');
    await wait(400);
    await step('ArrowDown', [await options(page), await events()]);
    await page.keyboard.press('Escape');
    await wait(300);
    await step('Escape', [(await options(page)).length, await events(), await focus()]);
    await patch({ model: 4 });
    await wait(100);
    await step('from outside', [await text(), await events(), await held(page)]);
    await patch({ required: false });
    await page.locator('#stage').getByRole('button', { name: 'Xóa' }).click();
    await wait(300);
    await step('cleared', [await events(), await held(page), await text()]);

    await show('piece', { ...base, model: [2], multiple: true, showSelectAll: true });
    await field.click();
    await wait(400);
    await step('several: open', await options(page));
    await page.getByRole('option', { name: 'Huế' }).click();
    await wait(200);
    await step('several: one more', [await events(), (await options(page)).length > 0]);
    await page.getByRole('option', { name: 'Đà Nẵng' }).click();
    await wait(200);
    await step('several: one less', await events());
    await page.keyboard.press('Escape');
    await wait(400);
    await step('several: closed', [await text(), await held(page), await events()]);

    await show('piece', { ...base, items: many, model: null, disabledField: undefined });
    await field.click();
    await wait(400);
    await step('many', (await options(page)).length);
    await page.keyboard.type('mục 1');
    await wait(700);
    await step('looked up', await options(page));
    await page.keyboard.press('Escape');
    await wait(300);

    await show('piece', { ...base, model: null, required: true });
    await touch(page);
    await wait(100);
    await step('checked', [await text(), await held(page)]);
  },
  async selectSearch({ page, show, step, text, wait, events, focus }) {
    for (const is of ['SdSelect', 'SdAutocomplete']) {
      const field = page.locator('#stage').getByRole('combobox');
      for (const fails of [false, true]) {
        const name = `${is}${fails ? ', no network' : ''}: `;
        await page.evaluate(() => (window.parityWorks = false));
        await show(
          'piece',
          (data) => ({
            is: data.is,
            ...data.fields,
            model: 2,
            tell: ['modelChange', 'sdSelection'],
            items: (request) => {
              window.sd.events.push(['asked', request]);
              if (data.fails && !window.parityWorks) return Promise.reject(new Error('Mất mạng'));
              const wanted = [request.value].flat();
              const word = String(request.text ?? request.searchText ?? '').toLowerCase();
              return new Promise((resolve) =>
                setTimeout(
                  () =>
                    resolve(
                      request.type === 'VALUE'
                        ? data.items.filter((one) => wanted.includes(one.id))
                        : data.items.filter((one) => one.name.toLowerCase().includes(word)),
                    ),
                  50,
                ),
              );
            },
          }),
          { is, fails, fields, items: many },
        );
        await wait(700);
        await step(name + 'at first', [await text(), await events()]);
        await field.click();
        await wait(900);
        await step(name + 'open', [await options(page), await events()]);
        if (fails) {
          await page.evaluate(() => (window.parityWorks = true));
          const again = page.getByRole('button', { name: /Thử lại/ }).last();
          await step(name + 'offers another try', await again.count());
          if (await again.count()) await again.click();
          await wait(900);
          await step(name + 'again', [await options(page), await events()]);
        } else {
          await page.keyboard.press('ControlOrMeta+a');
          await page.keyboard.type('mục 12');
          await wait(1200);
          await step(name + 'looked up', [await options(page), await events()]);
          await page.getByRole('option', { name: 'Mục 12' }).click();
          await wait(400);
          await step(name + 'chosen', [await events(), await focus()]);
        }
        await page.keyboard.press('Escape');
        await wait(300);
      }
    }
  },
  async autocomplete(tools) {
    const { page, show, step, events, text, shown, wait, patch, focus } = tools;
    await looks(tools)(
      'SdAutocomplete',
      {
        empty: {},
        chosen: { model: 2 },
        unknown: { model: 9 },
        required: { required: true },
        placeholder: { placeholder: 'Gõ để tìm' },
        disabled: { model: 2, disabled: true },
        viewed: { model: 2, viewed: true },
        'viewed, empty': { viewed: true },
        'an error': { inlineError: 'Không hợp lệ', model: 1 },
        addable: { addable: true },
      },
      { items: cities, ...fields },
    );
    const base = {
      is: 'SdAutocomplete',
      items: cities,
      ...fields,
      name: 'city',
      form: true,
      tell: ['modelChange', 'sdChange', 'sdSelection', 'sdAdd'],
    };
    const field = page.locator('#stage').getByRole('combobox');
    await show('piece', { ...base, model: null, required: true });
    await field.click();
    await wait(500);
    await step('open', [await options(page), await events()]);
    await page.keyboard.type('hu');
    await wait(700);
    await step('looked up', [await options(page), await events()]);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await wait(400);
    await step('chosen with the keyboard', [await events(), await held(page), await shown()]);
    await field.fill('zzz');
    await wait(700);
    await step('nothing found', [await options(page), await events()]);
    await field.blur();
    await wait(500);
    await step('left', [await events(), await held(page), await text()]);
    await patch({ model: 1 });
    await wait(200);
    await step('from outside', [await shown(), await events(), await held(page)]);
    await patch({ required: false });
    const clear = page.locator('#stage').getByRole('button', { name: 'Xóa' });
    await clear.click();
    await wait(400);
    await step('cleared', [await field.inputValue(), await events(), await held(page), await focus()]);
    await show('piece', { ...base, model: null, addable: true });
    await field.click();
    await page.keyboard.type('mới');
    await wait(700);
    await step('can be added', await text('body'));
    // In Angular the button is inside a choice that is disabled, so nobody can find it by its role.
    await page
      .getByRole('button', { name: /Thêm/ })
      .or(page.locator('.sd__option--add-btn'))
      .last()
      .click({ force: true });
    await wait(300);
    await step('added', await events());
  },
  async timeRange(tools) {
    const { page, show, step, events, text, wait, patch } = tools;
    await looks(tools)(
      'SdTimeRange',
      {
        empty: {},
        filled: { model: { from: '08:00', to: '17:30' } },
        'only from': { model: { from: '08:00', to: null } },
        'wrong order': { model: { from: '18:00', to: '08:00' } },
        required: { required: true },
        disabled: { model: { from: '08:00', to: '17:30' }, disabled: true },
        readonly: { model: { from: '08:00', to: '17:30' }, readonly: true },
        viewed: { model: { from: '08:00', to: '17:30' }, viewed: true },
        'viewed, empty': { viewed: true },
        'viewed, only from': { model: { from: '08:00', to: null }, viewed: true },
        'an error': { inlineError: 'Không hợp lệ' },
      },
      { label: 'Giờ làm' },
    );
    for (const allowOpenEnded of [false, true]) {
      const name = allowOpenEnded ? 'open: ' : '';
      await show('piece', {
        is: 'SdTimeRange',
        label: 'Giờ làm',
        name: 'work',
        form: true,
        model: null,
        min: '06:00',
        max: '20:00',
        step: 15,
        allowOpenEnded,
        tell: ['modelChange', 'sdChange'],
      });
      const [from, to] = [0, 1].map((at) => page.locator('#stage input').nth(at));
      const write = async (field, value) => {
        await field.click();
        await field.fill(value);
        await field.press('Tab');
        await wait(150);
        await page.keyboard.press('Escape');
        await wait(100);
      };
      for (const [label, field, value] of [
        ['from', from, '08:00'],
        ['to', to, '07:00'],
        ['to later', to, '17:30'],
        ['too early', from, '05:00'],
        ['between the steps', from, '08:10'],
        ['words', from, 'sáng'],
        ['nothing', from, ''],
      ]) {
        await write(field, value);
        await step(name + label, [await held(page), await events(), await text()]);
      }
    }
    await patch({ model: { from: '09:00', to: '10:00' } });
    await step('from outside', [await held(page), await events()]);
  },
  async treeSelect(tools) {
    const { page, show, step, events, text, wait, focus } = tools;
    const node = (id, name, children) => ({ id: String(id), label: name, data: { id, name }, children });
    const items = [
      node(1, 'Miền Bắc', [node(11, 'Hà Nội'), node(12, 'Hải Phòng')]),
      node(2, 'Miền Nam', [node(21, 'Cần Thơ')]),
      node(3, 'Khác'),
    ];
    const common = {
      items,
      valueField: 'id',
      displayField: 'name',
      label: 'Khu vực',
    };
    await looks(tools)(
      'SdTreeSelect',
      {
        empty: {},
        chosen: { model: 11 },
        unknown: { model: 99 },
        several: { model: [11, 3], multiple: true },
        required: { required: true },
        disabled: { model: 11, disabled: true },
        readonly: { model: 11, readonly: true },
        viewed: { model: 11, viewed: true },
        'an error': { inlineError: 'Không hợp lệ' },
      },
      common,
    );
    const dialog = page.getByRole('dialog');
    const nodes = () =>
      dialog.getByRole('treeitem').evaluateAll((all) =>
        all
          .filter((one) => one.getBoundingClientRect().height > 0)
          .map((one) => {
            const name =
              one.getAttribute('aria-label') ??
              one.textContent.replace(/chevron_right|expand_more|folder(_open)?|\s+/g, ' ').trim();
            return [
              name,
              one.getAttribute('aria-level'),
              one.getAttribute('aria-expanded'),
              one.getAttribute('aria-disabled'),
            ];
          }),
      );
    for (const multiple of [false, true]) {
      const name = multiple ? 'several: ' : '';
      await show('piece', {
        is: 'SdTreeSelect',
        ...common,
        multiple,
        name: 'area',
        form: true,
        model: multiple ? [11] : 11,
        held: true,
        tell: ['modelChange', 'sdChange'],
      });
      await tools.call('open');
      await wait(700);
      await step(name + 'open', [await nodes(), await text('[role=dialog]')]);
      // Angular chooses with the mark alone, React with the whole line.
      await dialog
        .getByRole('treeitem', { name: 'Khác' })
        .getByRole(multiple ? 'checkbox' : 'radio')
        .click();
      await wait(200);
      await step(name + 'another', await events());
      await tools.call('applySelection');
      await wait(700);
      await step(name + 'applied', [await events(), await held(page), await dialog.count(), await focus()]);
      await tools.call('open');
      await wait(700);
      await tools.call('cancel');
      await wait(700);
      await step(name + 'cancelled', [await events(), await dialog.count()]);
      await tools.call('clear');
      await wait(300);
      await step(name + 'cleared', [await events(), await held(page), await text()]);
    }
  },
  async fieldTemplates({ page, show, step, text, wait, events }) {
    await show('selectTemplates', { model: 2 });
    await step('chosen', await text());
    await page.locator('#stage').getByRole('combobox').click();
    await wait(500);
    await step('open', [await options(page), await text('body')]);
    await page.getByRole('button', { name: 'Tạo mới' }).click();
    await wait(200);
    await step('a button below the choices', await events());
    await page.keyboard.press('Escape');
    await show('selectTemplates', { model: 2, viewed: true });
    await step('viewed', await text());
    await show('segmentedTemplate', { model: 'a' });
    await step('segments', await text());
    await page.getByText('b!').click();
    await step('another segment', [await events(), await text()]);
  },
};
export const scenarios = withScreen(withFields(steps));
