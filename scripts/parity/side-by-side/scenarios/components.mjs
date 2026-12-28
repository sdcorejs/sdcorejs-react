// Components, used with the mouse and the keyboard.

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;
/** These use the clipboard, which the two pages share. */
export const apart = ['hoverCopy'];

const tabs = (...more) => [{ label: 'Một' }, { label: 'Hai' }, { label: 'Ba' }, ...more];

export const scenarios = {
  async view({ step, show, aria, text }) {
    const cases = [
      { label: 'Tên', display: 'An' },
      { label: 'Tên', display: '' },
      { label: 'Tên', display: null },
      { label: 'Tên', display: 0 },
      { label: 'Tên', display: false },
      { label: '', display: 'An' },
      { label: 'Tên', display: ['a', 'b'] },
      { label: 'Tên', display: 'An', value: 5 },
      { label: 'Trang', display: 'An', hyperlink: 'https://a.example/x' },
      { label: 'Trang', display: 'An', hyperlink: '/x' },
      { label: 'Trang', display: 'An', hyperlink: 'javascript:alert(1)' },
      { label: 'Trang', display: '', hyperlink: 'https://a.example/x' },
    ];
    for (const props of cases) {
      await show('view', props);
      await step(JSON.stringify(props), [await text(), await aria()]);
    }
    const selectedItems = [{ name: 'a' }, { name: 'b' }];
    for (const props of [
      { display: 'An', value: 'x' },
      { display: 'An', value: 'x', selectedItems },
      { display: 'An', value: 'x', selectedItems: [], hyperlink: 'https://a.example/x' },
    ]) {
      await show('viewSlots', props);
      await step('templates ' + JSON.stringify(props), [await text(), await aria()]);
    }
  },

  async section({ page, step, show, aria, events, focus }) {
    await show('section', { title: 'Đơn hàng', subTitle: 'Chi tiết' });
    await step('plain', aria());
    await show('section', { title: 'Đơn hàng', collapsible: true, actions: true });
    await step('can close', aria());
    await page.getByRole('button', { name: 'Thu gọn' }).click();
    await step('closed', [await aria(), await events()]);
    await page.getByText('Đơn hàng').click();
    await step('opened by the header', [await aria(), await events()]);
    await page.getByRole('button', { name: 'Sửa' }).click();
    await step('an action in the header', [await aria(), await events()]);
    await page.getByRole('button', { name: 'Thu gọn' }).focus();
    await page.keyboard.press('Enter');
    await step('Enter', [await events(), await focus()]);
    await page.keyboard.press('Space');
    await step('Space', [await events(), await focus()]);
    await page.getByText('Nội dung').click();
    await step('the body does nothing', events());
    await show('section', { title: 'Đơn hàng', collapsible: true, collapsed: true });
    await step('closed from outside', aria());
    await show('section', { title: 'Đơn hàng', collapsed: true });
    await step('closed but fixed', aria());
    await show('section', { title: 'Đơn hàng', hideHeader: true, collapsed: true, collapsible: true });
    await step('closed without a header', aria());
    await show('section', {});
    await step('without a title', aria());
  },

  async sectionItem({ page, step, show, text }) {
    for (const props of [
      { label: 'Tên' },
      {},
      { label: 'Tên', labelWidth: '200px' },
      { labelWidth: 'auto' },
      { label: 'T', labelWidth: null },
    ]) {
      await show('sectionItem', props);
      const x = await page
        .getByText('Giá trị')
        .evaluate((node) => Math.round(node.getBoundingClientRect().x));
      await step(JSON.stringify(props), [await text(), props.labelWidth === 'auto' ? 'auto' : x]);
    }
  },

  async breadcrumb({ page, step, show, aria, events }) {
    const items = [
      { label: 'Trang chủ', url: '/' },
      { label: 'Đơn hàng', url: '/orders' },
      { label: 'Chi tiết' },
    ];
    await show('breadcrumb', { items });
    await step('three', aria());
    await page.getByText('Đơn hàng').click();
    await step('click', events());
    await step('address', page.evaluate('location.pathname'));
    const many = [...'ABCDEFG'].map((label) => ({ label, url: '/' + label }));
    await show('breadcrumb', { items: many });
    await step('many', aria());
    for (const maxItems of [0, 1, 2, 3, -1, 7, 8, 'x']) {
      await show('breadcrumb', { items: many, maxItems });
      await step('at most ' + maxItems, aria());
    }
    await show('breadcrumb', { items: [{ label: 'Một' }] });
    await step('one', aria());
    for (const none of [[], null, undefined]) {
      await show('breadcrumb', { items: none });
      await step('none ' + none, aria());
    }
    await show('breadcrumb', {
      items: [
        { label: 'A', url: '/a', disabled: true },
        { label: 'B', clickable: true },
        { label: 'C', url: 'javascript:x' },
        { label: 'D', url: 'https://a.example' },
        { label: 'E' },
      ],
    });
    await step('kinds', aria());
  },

  async tabs({ page, step, show, patch, aria, events, focus, call, wait }) {
    const tab = (name) => page.getByRole('tab', { name });
    await show('tabs', { tabs: tabs({ label: 'Khóa', disabled: true }) });
    await step('start', aria());
    await tab('Hai').click();
    await wait(50);
    await step('click', [await aria(), await events()]);
    await page.getByLabel('Ô Hai').fill('abc');
    await tab('Một').click();
    await tab('Hai').click();
    await wait(50);
    await step('content after leaving', page.getByLabel('Ô Hai').inputValue());
    await events();
    await tab('Một').click();
    await step('focus after a click', focus());
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'End', 'Home', 'ArrowLeft']) {
      await page.keyboard.press(key);
      await step('key ' + key, [await focus(), await selected(page)]);
    }
    await events();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Space');
    await step('Enter and Space', [await selected(page), await events()]);
    await tab('Khóa').click({ force: true });
    await step('a disabled tab', [await selected(page), await events()]);
    await call('selectTab', 2);
    await step('from code', [await selected(page), await events()]);
    for (const index of [-1, 99, 3]) {
      await call('selectTab', index);
      await step('from code ' + index, [await selected(page), await events()]);
    }
    await patch({ selectedIndex: 0 });
    await step('from outside', [await selected(page), await events()]);
    await show('tabs', { tabs: tabs(), preserveContent: true });
    await page.getByLabel('Ô Một').fill('abc');
    await tab('Hai').click();
    await tab('Một').click();
    await wait(50);
    await step('kept content', page.getByLabel('Ô Một').inputValue());
    await show('tabs', {
      tabs: [
        { label: 'Tin', badge: 3 },
        { label: 'Đơn', badge: 0, ariaLabel: 'Đơn, 0 mới' },
        { label: 'X', badge: '' },
      ],
    });
    await step('badges', aria());
  },

  async tabClose({ page, step, show, aria, events, focus, wait }) {
    const close = (n) => page.getByRole('button', { name: 'Đóng' }).nth(n);
    await show('tabs', () => ({
      tabs: [
        { label: 'Một', closable: true },
        { label: 'Không', closable: true, beforeClose: () => false },
        {
          label: 'Chậm',
          closable: true,
          beforeClose: () => new Promise((done) => setTimeout(() => done(true), 150)),
        },
        {
          label: 'Lỗi',
          closable: true,
          beforeClose: () => {
            throw new Error('hỏng');
          },
        },
        { label: 'Cuối' },
      ],
      selectedIndex: 2,
    }));
    await step('start', aria());
    await close(1).click();
    await wait(50);
    await step('refused', [await selected(page), await events()]);
    await close(3).click();
    await wait(50);
    await step('failed', [await selected(page), await events()]);
    await close(0).click();
    await wait(100);
    await step('one before the selected', [await selected(page), await events()]);
    await close(1).click();
    await close(1).click();
    await wait(300);
    await step('the selected, slowly, twice', [await selected(page), await events(), await focus()]);
    await step('end', aria());
  },

  async steps({ page, step, show, patch, aria, events, focus, call, wait }) {
    const tab = (name) => page.getByRole('tab', { name });
    const steps = [{ label: 'Một' }, { label: 'Hai', optional: true }, { label: 'Ba' }];
    await show('steps', { steps });
    await step('start', aria());
    await tab('Ba').click();
    await wait(50);
    await step('click', [await aria(), await events()]);
    for (const key of [
      'ArrowLeft',
      'ArrowLeft',
      'ArrowLeft',
      'End',
      'Home',
      'ArrowRight',
      'Enter',
      'Space',
    ]) {
      await page.keyboard.press(key);
      await step('key ' + key, [await focus(), await selected(page), await events()]);
    }
    for (const [method, ...values] of [
      ['next'],
      ['next'],
      ['next'],
      ['previous'],
      ['previous'],
      ['previous'],
      ['goTo', 2],
      ['goTo', 9],
      ['goTo', -1],
      ['goTo', 1.5],
      ['reset'],
    ]) {
      await call(method, ...values);
      await wait(30);
      await step([method, ...values].join(' '), [await selected(page), await events()]);
    }
    await page.getByLabel('Ô Một').fill('abc');
    await call('next');
    await call('previous');
    await wait(50);
    await events();
    await step('content after leaving', page.getByLabel('Ô Một').inputValue());
    await patch({ steps: [{ label: 'Một', editable: false }, ...steps.slice(1)] });
    await call('goTo', 1);
    await wait(30);
    await events();
    await tab('Một').click({ force: true });
    await wait(30);
    await step('back to a step that is not editable', [await selected(page), await events()]);
    await call('previous');
    await wait(30);
    await step('previous to a step that is not editable', [await selected(page), await events()]);
    await show('steps', {
      steps: [
        { label: 'Một', state: 'error', errorMessage: 'Sai' },
        { label: 'Hai', state: 'completed' },
        { label: 'Ba' },
      ],
    });
    await step('states', aria());
    await show('steps', { steps, orientation: 'vertical' });
    await step('vertical', aria());
    await page.locator('#stage').getByText('Một', { exact: true }).click();
    for (const key of ['ArrowDown', 'ArrowUp', 'ArrowRight']) {
      await page.keyboard.press(key);
      await step('vertical ' + key, focus());
    }
  },

  async stepsLinear({ page, step, show, events, call, wait }) {
    const tab = (name) => page.getByRole('tab', { name });
    const start = (second = {}) =>
      show(
        'steps',
        ({ second, angular }) => {
          const { SdControl } = window.sd;
          const control = (invalid) => (angular ? SdControl(invalid) : { invalid });
          window.controls = [control(true), control(false)];
          return {
            linear: true,
            steps: [
              { label: 'Một', control: window.controls[0] },
              { label: 'Hai', ...second },
              { label: 'Ba', control: window.controls[1] },
            ],
          };
        },
        second,
      );
    await start();
    await tab('Ba').click({ force: true });
    await step('jump over', [await selected(page), await events()]);
    await tab('Hai').click({ force: true });
    await step('past an invalid step', [await selected(page), await events()]);
    await call('next');
    await wait(30);
    await step('next from an invalid step', [await selected(page), await events()]);
    await call('goTo', 2);
    await wait(30);
    await step('goTo from an invalid step', [await selected(page), await events()]);
    await page.evaluate(() => {
      const [first] = window.controls;
      if (first.setErrors) first.setErrors(null);
      else first.invalid = false;
      window.sd.patch({});
    });
    await wait(50);
    await call('next');
    await wait(30);
    await step('next from a valid step', [await selected(page), await events()]);
    await tab('Ba').click({ force: true });
    await wait(30);
    await step('on to the third', [await selected(page), await events()]);
    await tab('Một').click();
    await wait(30);
    await step('back', [await selected(page), await events()]);
  },

  async splitter({ page, step, show, aria, events, focus, call, wait }) {
    const sizes = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('[id^=panel-]')].map((node) => {
          const { width, height } = node.parentElement.getBoundingClientRect();
          return [node.id, Math.round(width), Math.round(height)];
        }),
      );
    const handles = page.getByRole('separator');
    const values = () =>
      handles.evaluateAll((nodes) =>
        nodes.map((node) =>
          [
            'aria-valuemin',
            'aria-valuemax',
            'aria-valuenow',
            'aria-orientation',
            'aria-disabled',
            'tabindex',
          ].map((name) => node.getAttribute(name)),
        ),
      );
    const drag = async (n, dx, dy = 0) => {
      const box = await handles.nth(n).boundingBox();
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx / 2, y + dy / 2);
      await page.mouse.move(x + dx, y + dy);
      await wait(50);
      await page.mouse.up();
      await wait(350);
    };
    const panels = [{ id: 'a' }, { id: 'b', size: 2 }];
    await show('splitter', { panels });
    await wait(350);
    await step('two', [await aria(), await sizes(), await values()]);
    await drag(0, 60);
    await step('drag', [await sizes(), (await events()).at(-1)]);
    await handles.first().focus();
    for (const key of [
      'ArrowRight',
      'ArrowLeft',
      'Shift+ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'PageUp',
      'PageDown',
      'Home',
      'End',
      'Enter',
      'Space',
    ]) {
      await page.keyboard.press(key);
      await wait(350);
      await step('key ' + key, [await sizes(), await events()]);
    }
    await call('resetLayout');
    await wait(350);
    await step('reset', [await sizes(), await events()]);
    await show('splitter', {
      panels: [
        { id: 'a', size: 200, unit: 'px', minSize: 100, maxSize: 300, collapsible: true },
        { id: 'b' },
        { id: 'c', size: 120, unit: 'px', resizable: false },
      ],
    });
    await wait(350);
    await step('pixels', [await sizes(), await values()]);
    await drag(0, 400);
    await step('up to the maximum', [await sizes(), (await events()).at(-1)]);
    await drag(0, -120);
    await step('down to less', [await sizes(), (await events()).at(-1)]);
    await drag(0, -170);
    await step('snaps shut', [
      await sizes(),
      await events().then((all) => all.filter(([name]) => name !== 'layout')),
    ]);
    await drag(0, 150);
    await step('opens again', [
      await sizes(),
      await events().then((all) => all.filter(([name]) => name !== 'layout')),
    ]);
    for (const [method, ...args] of [
      ['collapse', 'a'],
      ['collapse', 'a'],
      ['expand', 'a'],
      ['toggle', 'a'],
      ['toggle', 0],
      ['collapse', 'b'],
      ['resizePanel', 'a', 250],
      ['resizePanel', 'a', 5],
      ['resizePanel', 'a', 900],
    ]) {
      await call(method, ...args);
      await wait(350);
      await step([method, ...args].join(' '), [await sizes(), await events()]);
    }
    await handles.first().focus();
    await page.keyboard.press('Enter');
    await wait(350);
    await step('Enter closes', [await sizes(), await focus()]);
    await page.keyboard.press('Enter');
    await wait(350);
    await step('Enter opens', [await sizes(), await focus()]);
    await drag(1, -50);
    await step('a fixed neighbour', [await sizes(), await values()]);
    await show('splitter', { panels, disabled: true });
    await wait(350);
    await events();
    await drag(0, 60);
    await step('disabled', [await sizes(), await values(), await events()]);
    await show('splitter', { panels, orientation: 'vertical' });
    await wait(350);
    await drag(0, 0, 40);
    await step('vertical', [await sizes(), await values()]);
    await handles.first().focus();
    for (const key of ['ArrowDown', 'ArrowUp', 'ArrowRight']) {
      await page.keyboard.press(key);
      await wait(350);
      await step('vertical ' + key, sizes());
    }
  },

  async splitterStorage({ page, step, show, call, wait }) {
    const panels = [{ id: 'a' }, { id: 'b' }];
    await show('splitter', { panels, storageKey: 'one' });
    await wait(100);
    await page.getByRole('separator').focus();
    await page.keyboard.press('ArrowRight');
    await wait(600);
    const stored = () =>
      page.evaluate(() =>
        Object.entries(localStorage).map(([key, value]) => {
          const { value: kept } = JSON.parse(value);
          return [key, kept];
        }),
      );
    await step('stored', stored());
    await show('view', { display: 'x' });
    await show('splitter', { panels, storageKey: 'one' });
    await wait(150);
    await step(
      'read again',
      page.locator('#panel-a').evaluate((node) => Math.round(node.getBoundingClientRect().width / 5)),
    );
    await call('resetLayout');
    await wait(600);
    await step('after a reset', stored());
  },

  async anchor({ page, step, show, aria, focus, wait }) {
    const items = [...'ABCDE'].map((title) => ({ title }));
    await show('anchor', { items });
    await wait(200);
    await step('start', aria());
    await page.locator('#stage').getByText('C', { exact: true }).click();
    await wait(900);
    const place = () =>
      page.evaluate(() => {
        const part = [...document.querySelectorAll('#stage div')].find(
          (node) => node.textContent === 'Phần C',
        );
        const top = document.querySelector('#stage').getBoundingClientRect().top;
        return Math.round((part.getBoundingClientRect().top - top) / 40);
      });
    await step('click', [await current(page), await place(), await focus()]);
    await page.mouse.move(700, 200);
    await page.mouse.wheel(0, 5000);
    await wait(900);
    await step('scrolled to the end', current(page));
    await page.mouse.wheel(0, -9000);
    await wait(900);
    await step('scrolled to the start', current(page));
    await show('anchor', { items, hideNav: true });
    await wait(100);
    await step('without navigation', page.locator('#stage').getByText('C', { exact: true }).count());
  },

  async quickAction({ page, step, show, aria, events }) {
    await show('quickAction', { opened: true });
    await step('open', aria());
    await page.getByRole('button', { name: 'Xóa' }).click();
    await step('action', events());
    await show('quickAction', { opened: false });
    await step('closed', aria());
    await page.keyboard.press('Tab');
    await step(
      'closed is out of reach',
      page.evaluate(() => document.activeElement.textContent.trim() === 'Xóa'),
    );
  },

  async jobProgress({ page, step, show, aria, events }) {
    for (const mode of ['bar', 'compact', 'details'])
      for (const status of ['idle', 'queued', 'running', 'succeeded', 'failed', 'cancelled']) {
        await show('jobProgress', {
          mode,
          state: {
            id: 'a',
            status,
            progress: status === 'running' ? 42.4 : undefined,
            title: 'Nhập',
            message: 'Đang đọc',
            error: status === 'failed' ? 'Sai' : undefined,
          },
        });
        await step(mode + ' ' + status, aria());
        for (const button of await page.locator('#stage button').all()) await button.click();
        await step(mode + ' ' + status + ' actions', events());
      }
    await show('jobProgress', {});
    await step('nothing', aria());
    await show('jobProgress', {
      state: { id: 'a', status: 'running' },
      title: 'Riêng',
      message: 'Lời',
      showActions: false,
    });
    await step('own words', aria());
    for (const progress of [0, 100, 150, -1, NaN]) {
      await show('jobProgress', ({ progress }) => ({ state: { id: 'a', status: 'running', progress } }), {
        progress,
      });
      await step('progress ' + progress, aria());
    }
  },

  async window({ page, step, show, aria, events, focus, call, wait, text }) {
    const dialog = page.getByRole('dialog');
    const look = () => aria('[role=dialog]');
    const button = (name) => dialog.getByRole('button', { name });
    await show('window', { title: 'Đơn' });
    await step('closed', [await dialog.count(), await text()]);
    await page.getByRole('button', { name: 'Mở' }).click();
    await wait(400);
    await step('open', [await look(), await focus(), await dialog.getAttribute('aria-modal')]);
    await page.getByLabel('Tên').fill('abc');
    await page.keyboard.press('Escape');
    await wait(400);
    await step('Escape', [await dialog.count(), await events()]);
    await button('Thu nhỏ').click();
    await wait(300);
    await step('minimized', [await look(), await focus()]);
    await button('Khôi phục').click();
    await wait(300);
    await step('restored', [await look(), await focus(), await page.getByLabel('Tên').inputValue()]);
    await button('Toàn màn hình').click();
    await wait(300);
    await step('full screen', [await look(), await focus()]);
    await button('Thoát toàn màn hình').click();
    await wait(300);
    await call('startLoading');
    await wait(50);
    await step('loading', [await look(), await dialog.getAttribute('aria-busy')]);
    await call('stopLoading');
    await wait(50);
    await button('Lưu').click();
    await step('footer', events());
    await button('Đóng').click();
    await wait(500);
    await step('close', [await dialog.count(), await events(), await focus()]);
    await show('window', { title: 'Đơn', disableEscapeClose: false });
    await page.getByRole('button', { name: 'Mở' }).click();
    await wait(400);
    await page.keyboard.press('Escape');
    await wait(500);
    await step('Escape closes', [await dialog.count(), await events(), await focus()]);
    await show('window', () => ({
      title: '',
      beforeClose: () => (window.asked = (window.asked ?? 0) + 1) > 1,
    }));
    await call('open');
    await wait(400);
    await step('without a title', look());
    await button('Đóng').click();
    await wait(400);
    await step('refused', [await dialog.count(), await events()]);
    await button('Đóng').click();
    await wait(500);
    await step('allowed', [await dialog.count(), await events()]);
    await show('window', () => ({
      hideClose: true,
      beforeClose: () => {
        throw new Error('hỏng');
      },
    }));
    await call('open');
    await wait(400);
    await step('no close button', look());
    await call('close');
    await wait(400);
    await step('a failing guard', [await dialog.count(), await events()]);
  },

  async confirm({ page, step, aria, wait, ask, focus }) {
    const no = page.getByRole('button', { name: /^(Hủy bỏ|Không|Giữ)$/ });
    const yes = page.getByRole('button', { name: /^(Đồng ý|Có|Xóa)$/ });
    // A calendar is a dialog as well.
    const dialog = page.locator('[role=alertdialog], [role=dialog]').filter({ has: no });
    const look = () => aria('[role=alertdialog], [role=dialog]');
    for (const [name, method, ...args] of [
      ['plain', 'confirm', 'Xóa đơn này?'],
      [
        'own words',
        'confirm',
        'Xóa?',
        { title: 'Cẩn thận', yesTitle: 'Xóa', noTitle: 'Giữ', yesButtonColor: 'error' },
      ],
      ['input', 'withInput', 'Lý do?', { label: 'Lý do', required: true, maxlength: 10 }],
      ['input with a value', 'withInput', 'Lý do?', { defaultValue: 'abc' }],
      [
        'radio',
        'withRadio',
        'Chọn',
        {
          items: [
            { v: 1, d: 'Một' },
            { v: 2, d: 'Hai' },
          ],
          valueField: 'v',
          displayField: 'd',
        },
      ],
      ...[['select'], ['list', { multiple: true }]].map(([name, more]) => [
        name,
        'withSelect',
        'Chọn',
        { items: [{ v: 1, d: 'Một' }], valueField: 'v', displayField: 'd', ...more },
      ]),
      ['date', 'withDate', 'Ngày nào?'],
      ['date with a value', 'withDate', 'Ngày nào?', { defaultValue: '2026-12-18' }],
      ['datetime', 'withDatetime', 'Lúc nào?'],
      ['datetime with a value', 'withDatetime', 'Lúc nào?', { defaultValue: '2026-12-18T08:30:00' }],
    ]) {
      const result = ask(method, ...args);
      await wait(900);
      // The fields have their own comparison. Here only the question and the answer count.
      if (/^(plain|own|input|radio)/.test(name)) await step(name, [await look(), await focus()]);
      await page.keyboard.press('Escape');
      await wait(900);
      await step(name + ', Escape', [await result(), await dialog.count()]);
      // A question that asks for an answer stays.
      if (await dialog.count()) await no.click();
      await wait(900);
      await step(name + ', no', [await result(), await dialog.count()]);
      const second = ask(method, ...args);
      await wait(900);
      await step(name + ', can say yes', yes.isEnabled());
      if (await yes.isEnabled()) await yes.click();
      await wait(900);
      await step(name + ', yes', [await second(), await dialog.count()]);
      if (await dialog.count()) {
        if (method === 'withInput') await dialog.getByRole('textbox').fill('  mười một ký tự  ');
        if (method === 'withRadio') await dialog.getByText('Hai').click();
        await yes.click();
        await wait(900);
        await step(name + ', yes with an answer', [await second(), await dialog.count()]);
      }
    }
  },

  async confirmActions({ page, step, aria, wait, ask, focus }) {
    const actions = [
      { value: 'back', title: 'Sửa tiếp' },
      { value: 'draft', title: 'Lưu nháp', color: 'warning' },
      { value: 'save', title: 'Vẫn lưu' },
    ];
    const dialog = page.locator('[role=alertdialog], [role=dialog]');
    for (const [name, more] of [
      ['locked', {}],
      ['free', { title: 'Lưu đơn?', enableBackdropClose: true }],
      ['sheet', { view: 'bottom-sheet' }],
    ]) {
      for (const pick of ['Escape', ...actions.map(({ title }) => title)]) {
        const answer = ask('withActions', 'Đơn còn thiếu địa chỉ.', { ...more, actions });
        await wait(900);
        if (pick === 'Escape') {
          await step(name, [await aria('[role=alertdialog], [role=dialog]'), await focus()]);
          await page.keyboard.press('Escape');
          await wait(900);
          await step(name + ', Escape', [await answer(), await dialog.count()]);
          if (await dialog.count()) await dialog.getByRole('button').first().click();
        } else await dialog.getByRole('button', { name: pick }).click();
        await wait(900);
        await step(name + ', ' + pick, [await answer(), await dialog.count()]);
      }
    }
  },

  /** The question of the page for unsaved changes, without an own adapter. */
  async leave({ page, step, aria, wait, focus }) {
    const dialog = page.locator('[role=alertdialog], [role=dialog]');
    const start = (parts) =>
      page.evaluate((parts) => {
        const { sd } = window;
        window.log = [];
        window.answer = 'waiting';
        window.forms?.forEach((form) => form.destroy());
        window.forms = parts.map(({ id, saves, ...more }) =>
          sd.unsaved.register({
            id,
            isDirty: true,
            discard: () => void window.log.push('discard ' + id),
            ...(saves && { save: async () => void window.log.push('save ' + id) }),
            ...more,
          }),
        );
        sd.unsaved.confirmLeave().then(
          (value) => (window.answer = value),
          (error) => (window.answer = String(error)),
        );
      }, parts);
    const state = () => page.evaluate(() => [window.answer, window.log, window.sd.unsaved.hasChanges()]);
    for (const [name, parts, picks] of [
      ['can save', [{ id: 'a', saves: true }], ['Ở lại', 'Bỏ thay đổi', 'Lưu và rời', 'Escape']],
      ['cannot save', [{ id: 'a', message: 'Chưa lưu đơn.' }], ['Ở lại', 'Bỏ thay đổi']],
      ['one of two can save', [{ id: 'a', saves: true }, { id: 'b' }], ['Bỏ thay đổi']],
      ['not now', [{ id: 'a', saves: true, canSave: false }], ['Escape']],
    ]) {
      for (const pick of picks) {
        await start(parts);
        await wait(900);
        if (pick === picks[0])
          await step(name, [await aria('[role=alertdialog], [role=dialog]'), await focus()]);
        if (pick === 'Escape') await page.keyboard.press('Escape');
        else await dialog.getByRole('button', { name: pick }).click();
        await wait(900);
        await step(name + ', ' + pick, [await state(), await dialog.count()]);
      }
    }
  },

  async button({ page, step, show, patch, wait, events, focus }) {
    const buttons = page.locator('#stage form').getByRole('button');
    const menu = page.getByRole('menu');
    const look = () =>
      buttons.evaluateAll((all) =>
        all.map((one) => [
          one.getAttribute('aria-label') ??
            one.textContent.replace(/keyboard_arrow_down|expand_more|save/g, '').trim(),
          ...['type', 'aria-haspopup', 'aria-expanded'].map((name) => one.getAttribute(name)),
          one.disabled,
        ]),
      );
    const state = async () => [await menu.count(), await events()];
    await show('button', { title: 'Lưu', htmlType: 'submit' });
    await step('split', look());
    await buttons.first().click();
    await wait(400);
    await step('command', state());
    await buttons.nth(1).click();
    await wait(400);
    await step('arrow', [await state(), await look(), await focus()]);
    await buttons.first().click();
    await wait(400);
    await step('command closes the menu', state());
    await buttons.nth(1).focus();
    await page.keyboard.press('ArrowUp');
    await wait(400);
    await step('ArrowUp', [await state(), await focus()]);
    await page.keyboard.press('Enter');
    await wait(400);
    await step('item', [await state(), await focus()]);
    await patch({ loading: true });
    await buttons.nth(1).click({ force: true });
    await wait(400);
    await step('loading', state());
    await patch({ loading: false, disabled: true });
    await step('disabled', look());
    await show('button', { icon: 'save', tooltip: 'Lưu' });
    await step('an icon', look());
    await show('button', { title: 'Lưu', openOnHover: true });
    await step('hover', look());
    await buttons.first().hover();
    await wait(100);
    await step('after 100 ms', state());
    await wait(400);
    await step('after 500 ms', state());
    await buttons.first().click();
    await wait(600);
    await step('a press', state());
    await page.mouse.move(900, 700);
    await wait(500);
    await buttons.first().hover();
    await wait(500);
    await step('again', state());
    await page.mouse.move(900, 700);
    await wait(600);
    await step('left', state());
    await buttons.first().focus();
    await page.keyboard.press('ArrowDown');
    await wait(400);
    await step('ArrowDown', [await state(), await focus()]);
  },

  async menu({ page, step, show, wait, events, focus }) {
    const button = page.getByRole('button', { name: /Thêm/ });
    const state = async () => [await page.getByRole('menu').count(), await events(), await focus()];
    for (const openOnHover of [false, true]) {
      await show('menu', { openOnHover });
      await page.getByRole('button', { name: 'Khác' }).hover();
      await wait(300);
      for (const press of ['first press', 'second press']) {
        await button.click();
        await wait(500);
        await step((openOnHover ? 'hover, ' : '') + press, state());
      }
    }
  },

  async modal({ page, step, show, wait, events, focus }) {
    const dialog = page.getByRole('dialog');
    for (const props of [
      { title: 'Đơn' },
      {},
      { view: 'bottom-sheet' },
      { title: 'Đơn', disableEscapeClose: true },
    ]) {
      const name = JSON.stringify(props);
      await show('modal', props);
      await page.getByRole('button', { name: 'Mở' }).click();
      await wait(600);
      await step(name + ' open', [
        await dialog.count(),
        await page.getByRole('dialog', { name: props.title ?? 'Hộp thoại' }).count(),
      ]);
      await page.keyboard.press('Escape');
      await wait(700);
      await step(name + ' Escape', [await dialog.count(), await events(), await focus()]);
      if (await dialog.count()) await dialog.getByRole('button', { name: 'Đóng' }).click();
      await wait(700);
    }
  },

  async time({ page, step, show, wait, events }) {
    const box = page.getByRole('textbox', { name: 'Giờ' });
    const state = async () => [await box.inputValue(), await events()];
    for (const [text, ...keys] of [
      ['0905'],
      ['930', 'Enter'],
      ['930', 'Tab'],
      ['7', 'Tab'],
      ['17', 'Tab'],
      ['99', 'Tab'],
      ['2460', 'Tab'],
      ['0905', 'ArrowLeft', 'ArrowLeft', 'Backspace'],
    ]) {
      await show('time', { model: null });
      await box.click();
      await page.keyboard.type(text);
      await step(text, state());
      for (const key of keys) await page.keyboard.press(key);
      await wait(100);
      if (keys.length) await step([text, ...keys].join(' '), state());
    }
  },

  async number({ page, step, show, events }) {
    const box = page.getByRole('textbox', { name: 'Số' });
    await show('number', { model: 12 });
    await box.click();
    const blocked = (init) =>
      box.evaluate((node, init) => {
        node.setSelectionRange(node.value.length, node.value.length);
        return !node.dispatchEvent(
          new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }),
        );
      }, init);
    for (const init of [
      { key: 'a' },
      { key: '3' },
      { key: '¡', altKey: true },
      { key: '😀' },
      { key: 'q', ctrlKey: true, altKey: true, modifierAltGraph: true },
      { key: 'c', metaKey: true },
      { key: 'z', ctrlKey: true },
      { key: 'Enter' },
      { key: 'Escape' },
      { key: 'F5' },
      { key: 'k', isComposing: true },
      { key: 'k', keyCode: 229 },
    ])
      await step(JSON.stringify(init), blocked(init));
    await page.keyboard.type('3a4');
    await step('typed', [await box.inputValue(), await events()]);
  },

  async tooltip({ page, step, show, wait }) {
    const button = page.getByRole('button', { name: 'Nút' });
    const bubble = page.getByRole('tooltip');
    const state = async () => [
      await bubble.allTextContents(),
      !!(await button.getAttribute('aria-describedby')),
    ];
    await show('tooltip', { content: 'Gợi ý' });
    await step('closed', state());
    await button.hover();
    await step('at once', state());
    await wait(400);
    await step('hover', state());
    await page.mouse.move(900, 700);
    await wait(900);
    await step('left', state());
    await button.focus();
    await wait(300);
    await step('focus', state());
    await page.keyboard.press('Escape');
    await wait(300);
    await step('Escape', state());
    await page.keyboard.press('Tab');
    await wait(300);
    await step('blur', state());
    for (const content of ['', null, undefined]) {
      await show('tooltip', { content });
      await button.hover();
      await wait(400);
      await step('nothing to show ' + content, state());
      await page.mouse.move(900, 700);
    }
  },

  async hoverCopy({ page, step, show, wait }) {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    const copied = () => page.evaluate(() => navigator.clipboard.readText());
    for (const props of [{ text: 'Mã 1' }, { text: 'Mã 2', disabled: true }, { text: '' }]) {
      await show('hoverCopy', props);
      await page.evaluate(() => navigator.clipboard.writeText('trước'));
      const target = page.locator('#stage span').first();
      if (props.text) await target.hover();
      await wait(300);
      const button = page.locator('#stage button:visible');
      await step('buttons ' + JSON.stringify(props), button.count());
      if (await button.count()) await button.first().click();
      await wait(200);
      await step('copied ' + JSON.stringify(props), copied());
    }
  },

  async href({ page, step, show }) {
    for (const url of [
      'https://a.example/x',
      '/orders?a=1#b',
      'orders',
      '#b',
      '',
      null,
      'javascript:alert(1)',
      'mailto:a@a.example',
      '//a.example/x',
    ]) {
      await show('href', { url });
      const link = page.getByText('Liên kết');
      await step(
        'address ' + url,
        link.evaluate((node) => node.getAttribute('href')),
      );
      // These leave the page.
      if (/^mailto|^\/\//.test(url)) continue;
      // A busy computer opens a tab late, and the tab would count for the next address.
      const timeout = url?.startsWith('https') ? 20000 : 1500;
      const popup = page.waitForEvent('popup', { timeout }).then(
        (other) => other.close().then(() => 'new tab'),
        () => 'no tab',
      );
      await link.click();
      await step('click ' + url, [
        await popup,
        await page.evaluate(() => location.pathname + location.search + location.hash),
      ]);
    }
  },

  async device({ page, step, show, text, wait }) {
    for (const width of [1280, 1025, 1024, 900, 768, 767, 375]) {
      await page.setViewportSize({ width, height: 800 });
      await wait(300);
      await show('device', {});
      await wait(300);
      await step('width ' + width, [
        await text(),
        await page.evaluate(() => [window.sd.viewport().currentBreakpoint, window.sd.viewport().width]),
      ]);
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    await wait(100);
    await step('follows the window', text());
  },
};

/** Differences that were looked at. Everything else is a deviation. */
export function accept(result) {
  const all = (names, reason, test) => names.forEach((name) => result.accept(name, reason, test));
  const parts = (test) => (input, angular, react) =>
    angular !== undefined && react !== undefined && test(JSON.parse(angular), JSON.parse(react), input);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // The hidden status comes first in the component. Its text is the name of the region below it.
  const announced = (steps) =>
    typeof steps === 'string' ? steps.replace(/^( *)- status: ("?)[^\n]*\2\n/m, '') : steps;

  result.accept(
    'view',
    'React shows an unsafe address as text. Angular keeps a link to unsafe:…',
    (input, a, r) => input.includes('javascript:') && a.includes('unsafe:') && !r.includes('link'),
  );
  all(
    ['section', 'quickAction', 'jobProgress', 'window', 'confirm', 'anchor', 'tabClose'],
    'The same text and controls. React names the region, the group or the status for screen readers.',
    parts((a, r) => same(outline(a), outline(r))),
  );
  result.accept(
    'jobProgress',
    'React rounds the percentage it shows.',
    (input, a, r) =>
      a.includes('42.4%') && same(outline(JSON.parse(a.replace('42.4%', '42%'))), outline(JSON.parse(r))),
  );
  result.accept(
    'jobProgress',
    'A hidden status of React reads out a new state. It rounds the percentage it shows.',
    parts((a, r) => {
      const angular = typeof a === 'string' ? a.replace('42.4%', '42%') : a;
      return same(outline(angular), outline(announced(r)));
    }),
  );
  all(
    ['confirm', 'confirmActions', 'leave'],
    'Angular marks the title as a heading. React uses it, or the question, to name the dialog and its field.',
    parts((a, r) => same(outline(a).map(titled), outline(r).map(titled))),
  );
  result.accept(
    'window',
    'A status says in the language of the user what is loading. Angular hides its loading layer.',
    parts(
      (a, r, input) =>
        input === 'loading' && a[1] === r[1] && a[0] === r[0].replace(/ *- status: Đang tải.*\n/, ''),
    ),
  );
  result.accept(
    'modal',
    'React names a dialog without a title. Angular leaves it unnamed.',
    (input, a, r) => !input.includes('"title"') && a === '[1,0]' && r === '[1,1]',
  );
  result.accept(
    'breadcrumb',
    'React shows an unsafe address as text. Angular keeps a link to unsafe:…',
    (input, a, r) => input === 'kinds' && a.includes('unsafe:') && !r.includes('unsafe:'),
  );
  result.accept(
    'breadcrumb',
    'The name of the trail is in the language of the page, and the "…" of React is a button that shows every level.',
    parts((a, r) => {
      if (typeof a !== 'string' || typeof r !== 'string') return false;
      const fold = /listitem:\n +- button "Hiện thêm \d+ cấp": …/g;
      return a.replace('navigation "Breadcrumb"', 'navigation "Đường dẫn"') === r.replace(fold, 'listitem');
    }),
  );
  result.accept(
    'anchor',
    'React lists the sections as buttons in a navigation. Angular uses plain elements with a tab stop.',
    (input, a, r) => input === 'start' || a.replace('"div ', '"button ') === r,
  );
  result.accept(
    'sectionItem',
    'The padding of the new React design is 8 pixels larger.',
    parts((a, r) => r[0] === a[0] && r[1] - a[1] === 8),
  );

  result.accept(
    'tabs',
    'Angular keeps the content of every tab alive. React mounts the selected one unless preserveContent is set.',
    (input) => input === 'content after leaving',
  );
  result.accept(
    'tabs',
    'The arrow keys skip a disabled tab in React. The steps after it start from another tab.',
    (input, a, r) =>
      (a.includes('tab Khóa') && !r.includes('tab Khóa')) ||
      ['Enter and Space', 'a disabled tab', 'from code'].includes(input),
  );
  result.accept(
    'tabClose',
    'React also tells the owner the new place of the selected tab, and keeps the focus.',
    parts(
      (a, r, input) =>
        r[0] === a[0] && ['one before the selected', 'the selected, slowly, twice'].includes(input),
    ),
  );
  result.accept(
    'tabClose',
    'The close buttons of React stand beside the tabs: a tab may not hold a button.',
    (input, a, r) =>
      ['start', 'end'].includes(input) && !a.includes('Đóng Không') && r.includes('Đóng Không'),
  );

  const words = (value) =>
    JSON.stringify(outline(value))
      .replaceAll('Không bắt buộc', 'Optional')
      .replace(/check|\d (?=[^ \d])|\d(?=[HMB])|\s/g, '')
      .replaceAll('button', 'tab');
  result.accept(
    'steps',
    'React translates "Optional" and leaves the number out of the name.',
    parts((a, r) => words(a) === words(r)),
  );
  result.accept(
    'steps',
    'goTo tells the new index last in React, as the other methods do, and takes whole numbers.',
    (input) => /^goTo|^reset/.test(input),
  );
  result.accept(
    'steps',
    'A vertical React stepper is a list of buttons that open a region. Left and right do nothing there.',
    (input) => input.startsWith('vertical'),
  );
  result.accept(
    'href',
    'React leaves out an unsafe address. Angular writes unsafe:… and opens it as a page.',
    (input) => input.includes('javascript:'),
  );

  result.accept(
    'splitter',
    'The same layout within 2 pixels. React writes the limits for screen readers, and tells a drag last.',
    parts((a, r) => same(sorted(events(a)), sorted(events(r))) && near(sizes(a), sizes(r))),
  );
  result.accept(
    'splitter',
    'During a drag Angular reports the layout once more after the end.',
    parts(
      (a, r) =>
        near(sizes(a), sizes(r)) && a[1][0] === 'layout' && r[1][0] === 'resizeEnd' && same(a[1][1], r[1][1]),
    ),
  );
}

/** Text and controls in reading order, without the roles that only group them. */
function outline(value) {
  if (Array.isArray(value)) return value.map(outline);
  if (typeof value !== 'string' || !/^- /.test(value)) return value;
  const out = [];
  for (const line of value.split('\n')) {
    const text = line
      .trim()
      .replace(/^- /, '')
      .replace(/^'(.*)'(:?)$/, '$1$2');
    if (/^(main|img|list|listitem|navigation|group|region|status|\/placeholder)\b/.test(text)) {
      const [, rest] = text.match(/: (.+)$/) ?? [];
      if (rest && !text.startsWith('/')) out.push(rest);
    } else out.push(text.replace(/^(text|paragraph): /, ''));
  }
  return out
    .join(' ')
    .replace(/ ?\[expanded\]:?/g, ' [expanded]')
    .replace(/"(:)?(?= |$)/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}
const titled = (value) =>
  typeof value === 'string'
    ? value
        .replace(/heading "([^"]+)" \[level=2\]/, '$1')
        .replace(/(textbox|radiogroup|textarea|input)( "?(Lý do\?|Lý do \*|Chọn|Một)"?)?:?( |$)/g, '$1 ')
        .replace(/ (text: )?abc\b/, ' abc')
        .replace(/\[required\]:/, '[required]')
        .trim()
    : value;
const isSizes = (value) =>
  Array.isArray(value?.[0]) && typeof value[0][0] === 'string' && /^panel-/.test(value[0][0]);
const sizes = (value) => (isSizes(value) ? value : value.find(isSizes));
const near = (a, b) =>
  a.every(([id, ...size], i) => id === b[i][0] && size.every((n, j) => Math.abs(n - b[i][j + 1]) <= 2));
const isEvent = (value) => Array.isArray(value) && ['layout', 'resizeEnd', 'collapsed'].includes(value[0]);
const events = (value) =>
  value.flatMap((part) => (isEvent(part) ? [part] : Array.isArray(part) ? part.filter(isEvent) : []));
const sorted = (list) => list.map((item) => JSON.stringify(item)).sort();

const selected = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[role=tab]')].findIndex(
      (node) => node.getAttribute('aria-selected') === 'true',
    ),
  );
const current = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('#stage [aria-current=location], #stage .c-anchor-list-item.active')].map(
      (node) => node.textContent.trim().at(-1),
    ),
  );
