// Avatars, badges, cards, notices, states, marked text, operators and the side drawer.
import { both, same, withScreen } from '../screen.mjs';

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

export function accept(result) {
  result.accept(
    'avatar',
    'Angular names the state a second time, or reads the name of its icon.',
    both((angular, react) => angular[0] === react[0] && same(angular[1].slice(0, 1), react[1])),
  );
  result.accept(
    'card',
    'The button stands beside the words, a small card has it too, and a loading card hides its old number.',
    both(
      (angular, react, step) =>
        (step === 'loading' && react[0] === '' && same(angular[1], react[1])) ||
        (step === 'failed' && angular[0].replace(' ·', '') === react[0] && same(angular[1], react[1])) ||
        (step === 'small, failed' && react[0] === angular[0] + ' Thử lại' && angular[1][0] === react[1][0]),
    ),
  );
  result.accept(
    'badge',
    'The two themes have their own color for "info".',
    both(([, angular], [, react], step) => /^text of/.test(step) && angular !== react),
  );
  result.accept(
    'badgePicker',
    'The label stands above the field, so the mark of a required field, the words of an empty one and the help can be seen.',
    both(
      (angular, react) =>
        same(angular[1], react[1]) &&
        angular[0] === 'Nhãn trạng thái' &&
        react[0].replace(/ \*| Chọn kiểu hiển thị| Dùng trên danh sách/g, '') === angular[0],
    ),
  );
  result.accept(
    'badgePicker',
    'The window of React has a button to cancel and shows the sample only once.',
    both(
      (angular, react, step) =>
        step === 'open' &&
        ['Kiểu', 'Icon', 'Round', 'Tag', 'Solid', 'Chấm', 'Cặp nhãn', 'Màu', 'Xong'].every(
          (word) => angular.includes(word) && react.includes(word),
        ),
    ),
  );
  result.accept(
    'operator',
    'The button shows the name of the condition beside its glyph.',
    both((angular, react, step) =>
      step === 'another'
        ? same(angular[0], react[0]) && angular[1] === '' && react[1] === 'Khác' && angular[2] === react[2]
        : angular[0] === '' && react[0] === 'Bằng' && same(angular[1], react[1]),
    ),
  );
  result.accept(
    'operator',
    'Without a choice the button cannot be pressed.',
    both((angular, react, step) => step === 'no choice' && same(react[1], ['button Bằng [disabled]'])),
  );
  result.accept(
    'sideDrawer',
    'The drawer reaches the edges of the window. Angular leaves 10 px around it.',
    both(
      ([[angular]], [[react]], step) => step === 'size' && angular === '480 x 780' && react === '480 x 800',
    ),
  );
  result.accept(
    'sideDrawer',
    'The focus goes to the drawer, so that its title is read first.',
    both(
      (angular, react, step) => step === 'focus' && angular === 'button Đóng' && react.startsWith('dialog '),
    ),
  );
}

const pixel = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
/** Shows one component again and again, and says what can be seen and heard. */
const looks =
  ({ show, step, text, aria }) =>
  async (is, cases, common = {}) => {
    for (const [label, props] of Object.entries(cases)) {
      await show('piece', { is, ...common, ...props });
      await step(label, [await text(), await aria()]);
    }
  };
/** The size and the colors of an element, rounded. */
const style = (page, selector, ...names) =>
  page.locator(selector).evaluateAll(
    (all, names) =>
      all.map((one) => {
        const css = getComputedStyle(one);
        return names.map((name) =>
          name === 'size'
            ? [one.getBoundingClientRect().width, one.getBoundingClientRect().height]
                .map(Math.round)
                .join(' x ')
            : css.getPropertyValue(name),
        );
      }),
    names,
  );

export const scenarios = withScreen({
  async avatar(tools) {
    const { page, show, step } = tools;
    await looks(tools)('SdAvatar', {
      'two words': { src: 'Nguyễn Văn An' },
      'one word': { src: 'an' },
      'with a name': { src: 'http://localhost:1/none.png', name: 'Trần Bình' },
      'a picture': { src: pixel, name: 'Trần Bình' },
      'a picture without a name': { src: pixel },
      nothing: { src: null },
      'an empty text': { src: '' },
      spaces: { src: '  Lê   Chi  ' },
      'with a state': { src: 'An', status: 'success', statusLabel: 'Đang hoạt động' },
      'a state without a label': { src: 'An', status: 'error' },
      'a label without a state': { src: 'An', statusLabel: 'Bận' },
      large: { src: 'An', size: 80, status: 'warning', statusLabel: 'Bận', statusPulse: true },
    });
    for (const src of ['An', 'Bình', 'Chi', 'Dũng', 'Nguyễn Văn An', 'x', '']) {
      await show('piece', { is: 'SdAvatar', src, size: 40 });
      await step(
        'letters of ' + src,
        page.locator('#stage').evaluate((stage) => {
          const all = [...stage.querySelectorAll('*')];
          const round = all.some((one) => {
            const { width, height } = one.getBoundingClientRect();
            return Math.round(width) === 40 && Math.round(height) === 40;
          });
          const letters = all.find((one) =>
            [...one.childNodes].some((node) => node.nodeType === 3 && node.data.trim()),
          );
          return [round, letters ? getComputedStyle(letters).fontSize : null];
        }),
      );
    }
  },
  async avatarGroup(tools) {
    const { page, show, step, text, aria, events, focus, wait } = tools;
    const names = ['An', 'Bình', 'Chi', 'Dũng', 'Em', 'Phúc', 'Giang'];
    const items = (count) => names.slice(0, count).map((src) => ({ src }));
    await looks(tools)('SdAvatarGroup', {
      nobody: { items: [] },
      null: { items: null },
      four: { items: items(4) },
      'five are all shown': { items: items(5) },
      seven: { items: items(7) },
      'two of seven': { items: items(7), max: 2 },
      'none of seven': { items: items(7), max: 0 },
      named: { items: items(3), ariaLabel: 'Người duyệt' },
    });
    const people = items(6);
    people[5] = {
      src: 'https://a.example/x.png',
      name: 'Phạm Phúc',
      status: 'success',
      statusLabel: 'Đã duyệt',
    };
    await show('piece', { is: 'SdAvatarGroup', items: people, max: 3 });
    const more = page.locator('#stage button');
    await more.click();
    await wait(300);
    const dialog = page.getByRole('dialog');
    await step('the others', [await dialog.innerText(), await more.getAttribute('aria-expanded')]);
    await page.keyboard.press('Escape');
    await wait(400);
    await step('Escape', [await dialog.count(), await focus()]);
    await more.click();
    await wait(300);
    await page.mouse.click(700, 500);
    await wait(400);
    await step('a click beside it', await dialog.count());
    await show('piece', { is: 'SdAvatarGroup', items: people, max: 3, tell: ['moreClick'] });
    await more.click();
    await wait(300);
    await step('told', [await events(), await text(), await aria()]);
  },
  async badge(tools) {
    const { page, show, step, events } = tools;
    const look = looks(tools);
    await look(
      'SdBadge',
      Object.fromEntries(
        ['tag', 'round', 'icon', 'solid', 'dot', 'pair', null].flatMap((type) =>
          ['success', null].map((color) => [
            `${type} ${color}`,
            { type, color, title: 'Đã duyệt', label: 'Trạng thái' },
          ]),
        ),
      ),
    );
    await look('SdBadge', {
      zero: { title: 0, type: 'solid' },
      'no title': { type: 'tag' },
      'own icon': { title: 'Xong', icon: 'check', type: 'icon' },
      description: { title: 'Xong', description: 'Từ hôm qua' },
      'color as a word': { title: 'Xong', warning: true, type: 'tag' },
      pair: { title: 'Xong', label: '', type: 'pair' },
    });
    for (const size of ['sm', 'md', 'lg']) {
      await show('piece', { is: 'SdBadge', title: 'Xong', type: 'tag', color: 'info', size });
      await step(
        'text of ' + size,
        page
          .locator('#stage')
          .getByText('Xong')
          .evaluate((one) => {
            const { fontSize, color } = getComputedStyle(one);
            return [fontSize, color];
          }),
      );
    }
    await show('piece', { is: 'SdBadge', title: 'Mở', type: 'tag', tell: ['click'] });
    await page.locator('#stage').getByText('Mở').click();
    await step('a click', await events());
  },
  async badgePicker(tools) {
    const { page, show, step, text, events, focus, wait } = tools;
    const look = looks(tools);
    await look(
      'SdBadgePicker',
      {
        empty: {},
        chosen: { type: 'round', color: 'success', icon: 'check' },
        helper: { helperText: 'Dùng trên danh sách' },
        required: { required: true },
        disabled: { type: 'tag', color: 'info', disabled: true },
        viewed: { type: 'tag', color: 'info', viewed: true },
        'an error': { inlineError: 'Chưa chọn màu' },
      },
      { label: 'Nhãn trạng thái', previewTitle: 'Đã duyệt' },
    );
    const names = ['sdChange', 'typeChange', 'colorChange', 'iconChange'];
    await show('piece', {
      is: 'SdBadgePicker',
      label: 'Nhãn trạng thái',
      type: 'tag',
      color: 'info',
      icon: null,
      tell: names,
    });
    const field = page
      .locator('#stage')
      .getByRole('combobox')
      .or(page.locator('#stage').getByRole('button'))
      .first();
    await field.click();
    await wait(400);
    const panel = page.getByRole('dialog').last();
    await step('open', await text('body'));
    const radios = panel.getByRole('radio');
    await step(
      'choices',
      radios.evaluateAll((all) =>
        all.map((one) => [
          one.getAttribute('aria-label') ??
            one.closest('label')?.textContent.trim() ??
            one.textContent.trim(),
          one.getAttribute('aria-checked') ?? String(one.checked),
        ]),
      ),
    );
    await radios.nth(1).click();
    await wait(100);
    await step('another type', await events());
    await page.keyboard.press('ArrowRight');
    await wait(100);
    await step('ArrowRight', [await events(), await focus()]);
    await page.keyboard.press('Escape');
    await wait(400);
    await step('Escape', [await page.getByRole('dialog').count(), await focus(), await text()]);
  },
  async card(tools) {
    const { page, show, step, events, focus, wait } = tools;
    const look = looks(tools);
    const stat = (data) => ({ content: { layout: 'stat', data: { label: 'Doanh thu', ...data } } });
    await look('SdCard', {
      number: stat({ value: 1234567.5 }),
      precise: stat({ value: 1234.567, precision: 1 }),
      compact: stat({ value: 1234567, format: 'compact' }),
      'compact, billions': stat({ value: 5_400_000_000, format: 'compact' }),
      percent: stat({ value: 0.256, format: 'percent' }),
      'percent, precise': stat({ value: 12.345, format: 'percent', precision: 1 }),
      text: stat({ value: 'Tốt', format: 'text' }),
      nothing: stat({ value: null }),
      'up is good': stat({ value: 5, delta: { value: 12.5 } }),
      'down is good': stat({ value: 5, delta: { value: -3, positive: 'down' } }),
      unchanged: stat({ value: 5, delta: { value: 0 } }),
      context: stat({ value: 5, context: 'so với tuần trước', contextColor: 'warning', icon: 'payments' }),
      failed: { ...stat({ value: 5 }), error: true },
      'small, failed': { ...stat({ value: 5 }), error: true, size: 'sm' },
      loading: { ...stat({ value: 5 }), loading: true },
      small: { ...stat({ value: 5, delta: { value: 2 } }), size: 'sm' },
    });
    const option = {
      layout: 'option',
      data: { title: 'Giao nhanh', description: 'Trong ngày', badge: { title: 'Mới' } },
    };
    const entity = {
      layout: 'entity',
      data: {
        title: 'Công ty An Phát',
        subtitle: 'KH-001',
        avatar: { text: 'An Phát' },
        badge: { title: 'VIP', color: 'warning' },
        meta: [
          { label: 'Đơn', value: '12' },
          { label: 'Nợ', value: '0' },
          { label: 'Hạng', value: 'Vàng' },
          { label: 'Vùng', value: 'Bắc' },
        ],
      },
    };
    const file = (data) => ({ layout: 'file', data: { name: 'Hợp đồng.pdf', ...data } });
    const shortcut = {
      layout: 'shortcut',
      data: { label: 'Tạo đơn', icon: 'add', description: 'Đơn bán lẻ' },
    };
    await look('SdCard', {
      option: { content: option },
      entity: { content: entity },
      'small entity': { content: entity, size: 'sm' },
      'failed entity': { content: entity, error: true },
      file: { content: file({ size: 1536 }) },
      'file with a type': { content: file({ name: 'ảnh', type: 'image/png', size: 2_500_000 }) },
      'file without a size': { content: file({}) },
      shortcut: { content: shortcut },
      'small shortcut': { content: shortcut, size: 'sm' },
      'own content': { slots: { children: 'Tự do' } },
      link: { content: shortcut, href: 'https://a.example/x', target: '_blank' },
      'a link that cannot be used': { content: shortcut, href: 'https://a.example/x', disabled: true },
      'a failed link': { content: entity, href: 'https://a.example/x', error: true },
    });
    await show('piece', { is: 'SdCard', content: shortcut, href: '#x', target: '_blank' });
    await step(
      'address',
      page
        .locator('#stage a')
        .evaluateAll((all) =>
          all.map((one) => ['href', 'target', 'rel'].map((name) => one.getAttribute(name))),
        ),
    );
    await show('piece', { is: 'SdCard', content: entity, error: true, tell: ['sdRetry'] });
    await page.locator('#stage button').click();
    await wait(100);
    await step('again', [await events(), await focus()]);
  },
  /** A link inside the application goes through its router: the page stays, and Back works. */
  async routerLinks({ page, show, step, wait }) {
    const address = () =>
      page.evaluate(() => [location.pathname + location.search, history.length, window.stayed]);
    const content = { layout: 'entity', data: { title: 'Đơn hàng' } };
    const items = [{ id: 1, name: 'Hà Nội' }];
    const common = { behavior: 'link', content };
    await page.evaluate(() => Object.assign(window, { stayed: true }));
    for (const [label, name, props] of [
      ['a card', 'piece', { is: 'SdCard', ...common, link: ['/order', 5] }],
      [
        'a card with a query',
        'piece',
        { is: 'SdCard', ...common, link: '/order/6', queryParams: { a: 1, b: null } },
      ],
      ['a view', 'view', { label: 'Đơn', display: 'ĐH-7', hyperlink: '/order/7?a=1' }],
      [
        'a radio field',
        'piece',
        {
          is: 'SdRadio',
          items,
          valueField: 'id',
          displayField: 'name',
          model: 1,
          viewed: true,
          hyperlink: '/order/8',
        },
      ],
    ]) {
      await show(name, props);
      const link = page.locator('#stage a').first();
      await step(label, await link.getAttribute('href'));
      await link.click();
      await wait(300);
      await step(label + ': opened', await address());
    }
    await page.goBack();
    await wait(300);
    await step('back', await address());
  },
  async linkButton({ page, show, step, wait, events, patch, focus }) {
    const address = () =>
      page.evaluate(() => [location.pathname + location.search + location.hash, window.stayed]);
    const link = page.locator('#stage').getByRole('link').first();
    const look = () =>
      link.evaluate((one) => [
        one.tagName,
        ...['href', 'target', 'rel', 'type', 'aria-disabled'].map((name) => one.getAttribute(name)),
        one.tabIndex,
      ]);
    await page.evaluate(() => Object.assign(window, { stayed: true }));
    const base = { is: 'SdButton', title: 'Mở đơn', tell: ['click'] };
    for (const [label, props] of [
      ['a path', { link: '/order/5' }],
      ['segments and a query', { link: ['/order', 6], queryParams: { a: 1, b: null } }],
      ['a new tab', { link: '/order/7', target: '_blank' }],
    ]) {
      await show('piece', { ...base, ...props });
      await step(label, await look());
    }
    await show('piece', { ...base, link: '/order/8' });
    await page.keyboard.press('Tab');
    await step('Tab', await focus());
    await page.keyboard.press('Enter');
    await wait(400);
    await step('Enter', [await address(), await events()]);
    await page.goBack();
    await wait(300);
    await show('piece', { ...base, link: '/order/9' });
    await link.click();
    await wait(400);
    await step('a click', [await address(), await events()]);
    await page.goBack();
    await wait(300);
    await show('piece', { ...base, link: '/order/10' });
    const opened = page.context().waitForEvent('page', { timeout: 3000 });
    await link.click({ modifiers: ['ControlOrMeta'] });
    const other = await opened;
    await step('Ctrl and a click', [new URL(other.url()).pathname, await address()]);
    await other.close();
    for (const state of ['disabled', 'loading']) {
      await show('piece', { ...base, link: '/order/11', [state]: true });
      await step(state, await look());
      await link.click({ force: true });
      await wait(300);
      await step(state + ': a click', [await address(), await events()]);
      await patch({ [state]: false });
      await step(state + ': over', await look());
    }
  },
  async headings({ page, show, step }) {
    for (const [label, props] of [
      ['without a level', {}],
      ['level 4', { headingLevel: 4 }],
      ['none', { headingLevel: 'none' }],
      ['without a header', { hideHeader: true }],
      ['without a title', { title: undefined }],
    ]) {
      await show('piece', { is: 'SdSection', title: 'Đơn hàng', ...props });
      await step(
        label,
        await page
          .locator('#stage')
          .getByRole('heading')
          .evaluateAll((all) => all.map((one) => [one.textContent.trim(), one.getAttribute('aria-level')])),
      );
    }
  },
  async operatorGroup({ page, show, step, events, wait, focus }) {
    const operators = ['CONTAIN', 'EQUAL', 'NOT_EQUAL', 'NULL'];
    const words = (text) =>
      text
        .replace(/^[^\p{L}]+/u, '')
        .replace(/\s+/g, ' ')
        .trim();
    const radios = page.locator('#stage').getByRole('radio');
    const look = async () => [
      await page
        .locator('#stage')
        .getByRole('radiogroup')
        .evaluateAll((all) => all.length),
      await radios.evaluateAll((all) => all.map((one) => [one.checked, one.disabled])),
      words(await page.locator('#stage').innerText()),
    ];
    for (const [label, props] of [
      ['chosen', { model: 'EQUAL', operators }],
      ['with a label', { model: 'EQUAL', operators, label: 'Điều kiện' }],
      ['nothing', { operators }],
      ['one', { operators: ['EQUAL'] }],
      ['disabled', { model: 'EQUAL', operators, disabled: true }],
      ['readonly', { model: 'EQUAL', operators, readonly: true }],
      ['no choice', { operators: [] }],
    ]) {
      await show('piece', { is: 'SdOperatorGroup', ...props });
      await step(label, await look());
    }
    await show('piece', { is: 'SdOperatorGroup', model: 'EQUAL', operators, tell: ['modelChange'] });
    await page.keyboard.press('Tab');
    await step('Tab', await focus());
    await page.keyboard.press('ArrowRight');
    await wait(200);
    await step('ArrowRight', [await events(), await look()]);
    await radios.nth(3).click({ force: true });
    await wait(200);
    await step('a click', [await events(), await look()]);
  },
  async cardGroup({ page, show, step, aria, events, focus, wait, patch }) {
    for (const props of [
      { model: null },
      { model: 'b' },
      { model: ['a', 'c'], multiple: true },
      { model: 'a', disabled: true },
    ]) {
      await show('cardGroup', props);
      await step(JSON.stringify(props), await aria());
    }
    const cards = page.locator('#stage sd-card, #stage .sd-card');
    for (const multiple of [false, true]) {
      await show('cardGroup', { model: null, multiple });
      const name = multiple ? 'several: ' : 'one: ';
      await page.getByText('Thẻ a').click();
      await wait(60);
      await step(name + 'a', [await events(), await aria()]);
      await page.getByText('Thẻ b').click();
      await wait(60);
      await step(name + 'b', [await events(), await aria()]);
      await page.getByText('Thẻ b').click();
      await wait(60);
      await step(name + 'b again', [await events(), await aria()]);
      await page.keyboard.press('ArrowRight');
      await wait(60);
      await step(name + 'ArrowRight', [await events(), await focus()]);
      await page.keyboard.press('Space');
      await wait(60);
      await step(name + 'Space', [await events(), await focus()]);
      await page.getByText('Thẻ d').click({ force: true });
      await wait(60);
      await step(name + 'a card that cannot be used', await events());
    }
    await patch({ disabled: true });
    await page.getByText('Thẻ a').click({ force: true });
    await step('a group that cannot be used', [await events(), (await cards.count()) > 0]);
  },
  async cardActions({ page, show, step, text, aria, events }) {
    await show('cardActions', {});
    await step('with a button', [await text(), await aria()]);
    await page.getByRole('button', { name: 'Sửa' }).click();
    await step('the button', await events());
    await page.getByText('Công ty An Phát').click();
    await step('the card', await events());
  },
  async dataState(tools) {
    const { page, show, step, events, text, aria } = tools;
    const look = looks(tools);
    await look(
      'SdDataState',
      Object.fromEntries(
        ['loading', 'empty', 'error', 'forbidden', 'offline', 'not-found', 'success'].flatMap((state) => [
          [state, { state }],
          [state + ', compact', { state, compact: true, retryable: true, actionLabel: 'Tạo mới' }],
        ]),
      ),
      { slots: { children: 'Danh sách' } },
    );
    await look('SdDataState', {
      'own texts': { state: 'empty', title: 'Chưa có đơn', message: 'Hãy tạo đơn đầu tiên' },
      'empty texts': { state: 'empty', title: '', message: '' },
      'own label': { state: 'error', retryable: true, retryLabel: 'Đọc lại' },
      nothing: {},
    });
    await step(
      'heard',
      page.locator('#stage').evaluate(() => null),
    );
    for (const state of ['loading', 'error', 'empty', 'offline']) {
      await show('piece', { is: 'SdDataState', state });
      await step(
        'role of ' + state,
        page
          .locator('#stage [data-state], #stage .sd-data-state')
          .first()
          .evaluate((one) => ['role', 'aria-busy', 'aria-live'].map((name) => one.getAttribute(name))),
      );
    }
    await show('piece', {
      is: 'SdDataState',
      state: 'error',
      retryable: true,
      actionLabel: 'Tạo mới',
      tell: ['sdRetry', 'sdAction'],
    });
    await page.getByRole('button').nth(0).click();
    await page.getByRole('button').nth(1).click();
    await step('buttons', await events());
    for (const state of ['loading', 'error', 'success']) {
      await show('dataStateTemplate', { state });
      await step('own template, ' + state, [await text(), await aria()]);
      const button = page.getByRole('button', { name: 'Đọc lại' });
      if (await button.count()) await button.click();
      await step('its button, ' + state, await events());
    }
  },
  async highlight({ page, show, step }) {
    for (const [text, term] of [
      ['Nguyễn Văn An', 'an'],
      ['Nguyễn Văn An', 'NGUYEN'],
      ['Nguyễn Văn An', 'văn'],
      ['Nguyễn Văn An', ''],
      ['Nguyễn Văn An', null],
      ['Nguyễn Văn An', '  '],
      ['a.b.c (x)', '.'],
      ['a.b.c (x)', '(x'],
      ['aaa', 'aa'],
      ['Đường Đê', 'de'],
      [12345, '23'],
      [null, 'a'],
      ['', 'a'],
      ['An An', 'an'],
      ['Hà Nội', 'Hà'],
      ['Straße', 'ss'],
      ['İstanbul', 'i'],
    ]) {
      await show('piece', { is: 'SdHighlight', text, term });
      await step(
        `${text} / ${term}`,
        page
          .locator('#stage')
          .evaluate((stage) => [
            stage.textContent,
            [...stage.querySelectorAll('mark')].map((mark) => mark.textContent),
          ]),
      );
    }
  },
  async inform(tools) {
    const { page, show, step, text, events, wait, focus } = tools;
    const look = looks(tools);
    const long = Array(40).fill('Nội dung dài để phải cắt dòng').join(', ');
    await look('SdInform', {
      ...Object.fromEntries(
        ['primary', 'secondary', 'info', 'success', 'warning', 'error'].map((color) => [
          color,
          { color, title: 'Tiêu đề', description: 'Mô tả' },
        ]),
      ),
      'color as a word': { warning: true, title: 'Tiêu đề' },
      tip: { type: 'tip', title: 'Mẹo', description: 'Mô tả' },
      'no icon': { hideIcon: true, title: 'Tiêu đề' },
      'only a text': { description: 'Mô tả' },
      'own content': { slots: { children: 'Tự do' } },
      action: { title: 'Tiêu đề', actionLabel: 'Xem' },
      'can be closed': { title: 'Tiêu đề', closable: true },
      silent: { title: 'Tiêu đề', live: false, color: 'error' },
    });
    for (const [color, live] of [
      ['error', true],
      ['warning', true],
      ['info', true],
      ['error', false],
    ]) {
      await show('piece', { is: 'SdInform', color, live, title: 'Tiêu đề' });
      await step(
        `role of ${color} ${live}`,
        page
          .locator('#stage')
          .getByText('Tiêu đề')
          .evaluate((one) => one.closest('[role]')?.getAttribute('role') ?? null),
      );
    }
    await show('piece', { is: 'SdInform', title: 'Dài', description: long, lineClamp: 2 });
    await wait(200);
    const toggle = page.locator('#stage button');
    await step('cut', await toggle.allInnerTexts());
    await toggle.click();
    await wait(100);
    await step('whole', await toggle.allInnerTexts());
    await show('piece', {
      is: 'SdInform',
      title: 'Tiêu đề',
      actionLabel: 'Xem',
      closable: true,
      tell: ['sdAction', 'sdClosed'],
    });
    await page.getByRole('button', { name: 'Xem' }).click();
    await step('its action', await events());
    await page.getByRole('button', { name: 'Đóng' }).click();
    await wait(100);
    await step('closed', [await events(), await text(), await focus()]);
    await show('informAction', {});
    await step('own action', [await text(), await page.getByRole('button').count()]);
    await page.getByRole('button', { name: 'Tự viết' }).click();
    await step('its button', await events());
  },
  async operator(tools) {
    const { page, show, step, events, focus, wait, patch, text } = tools;
    const look = looks(tools);
    const operators = ['CONTAIN', 'EQUAL', 'NOT_EQUAL', 'NULL', 'NOT_NULL'];
    await look('SdOperator', {
      chosen: { model: 'EQUAL', operators },
      nothing: { operators },
      'no choice': { model: 'EQUAL', operators: [] },
      disabled: { model: 'EQUAL', operators, disabled: true },
      readonly: { model: 'EQUAL', operators, readonly: true },
      small: { model: 'EQUAL', operators, size: 'sm' },
      smallest: { model: 'EQUAL', operators, size: 'xs' },
      'with a value': { model: 'EQUAL', operators, active: true },
      unknown: { model: 'ELSE', operators: ['ELSE', 'EQUAL'] },
    });
    await show('piece', { is: 'SdOperator', model: 'EQUAL', operators, tell: ['modelChange'], held: true });
    const button = page
      .locator('#stage')
      .getByRole('button')
      .or(page.locator('#stage').getByRole('combobox'))
      .first();
    await button.click();
    await wait(400);
    const items = page.getByRole('menuitem').or(page.getByRole('menuitemradio')).or(page.getByRole('option'));
    await step(
      'menu',
      (await items.allInnerTexts()).map((one) =>
        one
          .replace(/^[^\p{L}]+/u, '')
          .replace(/\s+/g, ' ')
          .trim(),
      ),
    );
    await items.nth(2).click();
    await wait(400);
    await step('another', [await events(), await text(), await focus()]);
    await button.click();
    await wait(400);
    await items.nth(2).click();
    await wait(400);
    await step('the same', await events());
    await button.focus();
    await page.keyboard.press('Enter');
    await wait(400);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await wait(400);
    await step('keyboard', [await events(), await focus()]);
    await patch({ disabled: true });
    await button.click({ force: true });
    await wait(300);
    await step('disabled', [await items.count(), await events()]);
  },
  async sideDrawer(tools) {
    const { page, show, step, call, events, focus, wait, patch } = tools;
    const dialog = page.getByRole('dialog');
    const base = {
      is: 'SdSideDrawer',
      held: true,
      title: 'Chi tiết đơn',
      tell: ['sdClosed', 'sdCloseError'],
      slots: {
        children: 'Nội dung',
        headerLeft: 'Nháp',
        headerRight: { button: 'Sửa' },
        footerLeft: 'Chân trái',
        footerRight: { button: 'Lưu' },
      },
    };
    const words = async () =>
      (await dialog.count()) &&
      (await dialog.innerText())
        .replace(/\bclose\b/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    await show('piece', base);
    await step('closed at first', await dialog.count());
    await call('open');
    await wait(500);
    await step('open', [await words(), await dialog.getAttribute('aria-modal')]);
    await step('size', style(page, '[role=dialog]', 'size'));
    await step('focus', await focus());
    await page.keyboard.press('Escape');
    await wait(600);
    await step('Escape', [await dialog.count(), await events()]);
    await call('open');
    await wait(500);
    await page.mouse.click(40, 300);
    await wait(600);
    await step('a click beside it', [await dialog.count(), await events()]);
    await call('open');
    await wait(500);
    await dialog.getByRole('button', { name: 'Đóng' }).click();
    await wait(600);
    await step('the close button', [await dialog.count(), await events()]);
    await call('open');
    await wait(500);
    await call('close');
    await wait(600);
    await step('close()', [await dialog.count(), await events()]);
    await patch({ disableBackdropClose: true, hideClose: true });
    await call('open');
    await wait(500);
    await step('no close button', await dialog.getByRole('button', { name: 'Đóng' }).count());
    await page.mouse.click(40, 300);
    await wait(600);
    await step('a click beside it does nothing', [await dialog.count(), await events()]);
    await call('close');
    await wait(600);
    for (const answer of ['no', 'later', 'fails']) {
      await show(
        'piece',
        ({ base, answer }) => ({
          ...base,
          beforeClose: () =>
            answer === 'fails'
              ? Promise.reject(new Error('Không đóng được'))
              : answer === 'later'
                ? new Promise((resolve) => setTimeout(() => resolve(true), 300))
                : false,
        }),
        { base, answer },
      );
      await call('open');
      await wait(500);
      await page.keyboard.press('Escape');
      await wait(150);
      await step(answer + ', at once', await dialog.count());
      await wait(800);
      await step(answer + ', later', [
        await dialog.count(),
        (await events()).map((event) => (Array.isArray(event) ? event[0] : event)),
      ]);
    }
  },
});
