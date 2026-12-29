// The AI chat. `window.chat` is the backend: a scenario decides what comes, and when.
import { both, same, withScreen } from '../screen.mjs';

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;

export function accept(result) {
  result.accept(
    'chatWelcome',
    'The words above the list of conversations are its name, and no heading.',
    both(
      (angular, react, step) =>
        step === 'page' &&
        same(
          angular.filter((line) => line !== 'heading Lịch sử trò chuyện [level=2]'),
          react,
        ),
    ),
  );
  result.accept(
    'chatAnswers',
    'The links of a file have its name.',
    both(
      (angular, react, step) =>
        step === 'for a reader' &&
        same(
          angular,
          react.map((line) => line.replace(/^(link (Mở|Tải xuống)) a\.pdf$/, '$1')),
        ),
    ),
  );
  result.accept(
    'chatProposals',
    'The proposal has a name. A change is read with its kind and both values, and its button with its field.',
    both(
      (angular, react) =>
        react[0]?.startsWith('region ') &&
        same(
          angular,
          react
            .slice(1)
            .map((line) =>
              line
                .replace(/^(checkbox .+?) (Thay đổi|Thêm|Xóa) [^[]+?(?= \[|$)/, '$1')
                .replace(/^(button Xem trên trang): .+$/, '$1'),
            ),
        ),
    ),
  );
  result.accept(
    'chatLayouts',
    'The name of the folded panel starts with the letter that can be seen.',
    both(
      (angular, react, step) =>
        step === 'folded' &&
        same(
          angular,
          react.map((line) => line.replace('button Mộc. Mở rộng', 'button Mở rộng')),
        ),
    ),
  );
}

const next = async (page, ...events) => {
  await page.evaluate((events) => window.chat.next(...events), events);
  await page.waitForTimeout(80);
};
const done = async (page) => {
  await page.evaluate(() => window.chat.done());
  await page.waitForTimeout(80);
};
const backend = (page, values) => page.evaluate((values) => void Object.assign(window.chat, values), values);
const field = (page) =>
  page.locator('#stage textarea, .cdk-overlay-container textarea, [role=dialog] textarea').first();
const send = async (page, text) => {
  await field(page).fill(text);
  await field(page).press('Enter');
  await page.waitForTimeout(80);
};
const press = async (page, name, last = true) => {
  const found = page.getByRole('button', { name, exact: typeof name === 'string' });
  await (last ? found.last() : found.first()).click();
  await page.waitForTimeout(120);
};
/** The messages without the avatar and the time. */
const log = (page) =>
  page.locator('[role=log]').evaluate((root) =>
    [...root.querySelectorAll('article')].map((message) => {
      const copy = message.cloneNode(true);
      for (const gone of copy.querySelectorAll(
        'mat-icon, .material-icons-outlined, svg, [aria-hidden=true], time',
      ))
        gone.remove();
      const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
      const words = [];
      // Angular writes a check mark as text.
      while (walker.nextNode()) words.push(walker.currentNode.data.replace('✓', ''));
      return [
        message.dataset.role,
        message.dataset.status ?? '',
        words.join(' ').replace(/\s+/g, ' ').trim(),
      ].join(' | ');
    }),
  );
const box = (page, selector) =>
  page
    .locator(selector)
    .first()
    .evaluate((element) => {
      const { left, top, width, height } = element.getBoundingClientRect();
      const stage = document.querySelector('#stage').getBoundingClientRect();
      return [left - stage.left, top - stage.top, width, height].map(Math.round);
    });

const steps = {
  async chatWelcome({ page, show, patch, step, aria, text, events }) {
    await show('aiChat', { collapsed: false, context: [{ kind: 'order', id: '1', label: 'Đơn 1' }] });
    await page.waitForTimeout(200);
    await step('panel', aria());
    await step('words', text());
    await step('told', events());
    for (const layout of ['page', 'inline']) {
      await patch({ layout });
      await page.waitForTimeout(150);
      await step(layout, aria());
      await step(layout + ' words', text());
    }
    await patch({
      layout: 'panel',
      notice: { kind: 'offline', text: 'Đang bảo trì', actionLabel: 'Thử lại' },
    });
    await step('offline', aria());
    await press(page, 'Thử lại');
    await step('asked again', events());
    await patch({ notice: { kind: 'readonly', text: 'Chỉ được xem' } });
    await step('read only', text());
    await patch({
      notice: null,
      placeholder: 'Hỏi gì đó',
      profile: { key: 'plain', name: 'Lan', intro: 'Xin chào', capabilities: [], suggestions: [] },
    });
    await page.waitForTimeout(150);
    await step('without capabilities', aria());
  },

  async chatAnswers({ page, show, step, aria, text, events }) {
    await show('aiChat', { collapsed: false });
    await page.waitForTimeout(150);
    await events();
    await send(page, 'Tóm tắt giúp tôi');
    await step('sent', events());
    await step('waits', log(page));
    await step('buttons while it waits', aria());
    await next(page, { kind: 'status', status: 'reading' });
    await step('reads', log(page));
    await next(page, { kind: 'part', id: 's', part: { type: 'steps', items: ['Đọc', 'Viết'], current: 0 } });
    await step('steps', log(page));
    await next(page, { kind: 'part', id: 's', part: { type: 'steps', items: ['Đọc', 'Viết'], current: 1 } });
    await next(page, {
      kind: 'part',
      id: 't',
      part: { type: 'text', markdown: 'Đơn **1** có:\n\n- bàn\n- `ghế`' },
    });
    await next(page, {
      kind: 'part',
      id: 't',
      append: true,
      part: { type: 'text', markdown: ' và [tủ](https://example.test)', citations: [1] },
    });
    await step('text', log(page));
    await next(
      page,
      {
        type: 'sources',
        items: [
          { n: 1, label: 'Hợp đồng' },
          { n: 2, label: 'Web', href: 'https://example.test' },
          { n: 3, label: 'Xấu', href: 'javascript:x' },
        ],
      },
      {
        type: 'table',
        head: ['A', 'B'],
        rows: [
          ['1', '2'],
          ['3', '4'],
        ],
        cellTone: [['default', 'danger']],
      },
      { type: 'file', name: 'a.pdf', meta: '2 trang', href: '/a.pdf' },
      { type: 'custom', block: 'unknown', data: {}, fallbackText: 'Khối riêng' },
      { kind: 'done', followups: ['Còn gì nữa?'] },
    );
    await done(page);
    await step('all parts', log(page));
    await step('for a reader', aria());
    await step(
      'links',
      page.locator('[role=log] a').evaluateAll((all) =>
        all.map((a) => [
          // The name of an icon.
          a.textContent.replace('file_download', '').trim(),
          ...[a.getAttribute('href'), a.target, a.rel, a.download],
        ]),
      ),
    );
    await step(
      'text as HTML',
      page
        .locator('[data-part=text]')
        .first()
        .evaluate((root) =>
          [...root.querySelectorAll('strong, li, code, a')].map(
            (e) => e.localName + ' ' + e.textContent.replace(/\s+/g, ' ').trim(),
          ),
        ),
    );
    await press(page, /Hợp đồng/);
    await step('source', events());
    await press(page, /Đã làm 2 bước/);
    await step('steps open', log(page));
    await press(page, 'Hữu ích');
    await press(page, 'Chưa tốt');
    await step('votes', events());
    await step('reasons', log(page));
    await press(page, 'Thiếu nguồn');
    await step('reason', events());
    await press(page, 'Còn gì nữa?');
    await step('follow-up', events());
    await next(page, { type: 'text', markdown: 'Hết rồi' });
    await press(page, 'Dừng');
    await step('stopped', events());
    await step('stopped answer', log(page));
    await press(page, 'Thử lại');
    await step('again', events());
    await next(page, { type: 'text', markdown: 'Vẫn hết' });
    await done(page);
    await press(page, 'Tạo lại');
    await step('another one', events());
    await step('replaced', log(page));
    await step('words', text());
  },

  async chatFailures({ page, show, step, events, aria }) {
    await show('aiChat', { collapsed: false });
    await page.waitForTimeout(150);
    await events();
    await send(page, 'Xin chào');
    await next(page, { eventId: '1', kind: 'part', id: 't', part: { type: 'text', markdown: 'Một' } });
    await events();
    await page.evaluate(() => window.chat.fail());
    await page.waitForTimeout(150);
    await step('lost', log(page));
    await page.waitForTimeout(1100);
    await step('asks to go on', events());
    await next(
      page,
      { eventId: '1', kind: 'part', id: 't', append: true, part: { type: 'text', markdown: ' LẶP' } },
      { eventId: '2', kind: 'part', id: 't', append: true, part: { type: 'text', markdown: ' hai' } },
    );
    await done(page);
    await step('goes on', log(page));
    for (const part of [
      { type: 'error', code: 'timeout', text: 'Quá lâu.', retryable: true },
      { type: 'error', code: 'blocked', text: 'Không được phép.', retryable: false },
      { type: 'error', code: 'quota', text: '', retryable: true, retryAt: '08:00' },
    ]) {
      await send(page, part.code);
      await next(page, part);
      await done(page);
      await step(part.code, (await log(page)).at(-1));
      await step(part.code + ' buttons', (await aria()).slice(-8));
    }
  },

  async chatLimits({ page, show, step, events, aria }) {
    for (const [name, limit, granted] of [
      [
        'quota',
        { code: 'quota', text: 'Hết lượt', action: { id: 'more', label: 'Xin thêm', doneLabel: 'Đã xin' } },
        true,
      ],
      [
        'refused',
        { code: 'quota', text: 'Hết lượt', retryAt: '08:00', action: { id: 'more', label: 'Xin thêm' } },
        false,
      ],
      ['policy', { code: 'policy', text: 'Bị chặn' }, true],
      ['locked', { code: 'policy', text: 'Bị chặn', lockInput: true }, true],
    ]) {
      await show('aiChat', { collapsed: false, sessionKey: name, granted });
      await page.waitForTimeout(150);
      await send(page, 'Xin chào');
      await next(page, { type: 'limit', ...limit });
      await done(page);
      await step(name, log(page));
      await field(page).fill('Nháp');
      await step(name + ' tools', (await aria()).slice(-9));
      if (limit.action) {
        await events();
        await press(page, 'Xin thêm');
        await step(name + ' asked', events());
        await step(name + ' then', log(page));
      }
      await page.evaluate(() => window.sd.ref().clearLimit());
      await page.waitForTimeout(100);
      await step(name + ' cleared', (await aria()).slice(-9));
      await step(name + ' draft', field(page).inputValue());
    }
  },

  async chatProposals({ page, show, patch, step, events, aria }) {
    const changes = [
      { key: 'due', label: 'Ngày giao', from: 'Thứ Tư', to: 'Thứ Sáu' },
      { key: 'note', label: 'Ghi chú', from: '', to: 'Gọi trước', op: 'add' },
      { key: 'old', label: 'Mã cũ', from: 'X', to: '', op: 'remove', selected: false },
    ];
    for (const applied of ['all', 'part', 'refuse', 'nothing', 'late']) {
      await show('aiChat', { collapsed: false, sessionKey: applied, applied });
      await page.waitForTimeout(150);
      await send(page, 'Đổi giúp tôi');
      await next(page, { type: 'proposal', id: 'p', title: 'Dời ngày', changes });
      await step(applied + ' waits', aria('[data-part=proposal]'));
      await done(page);
      await step(applied, aria('[data-part=proposal]'));
      await page.getByRole('checkbox', { name: 'Ghi chú' }).last().click();
      await step(applied + ' without the note', aria('[data-part=proposal]'));
      await page.getByRole('checkbox', { name: 'Ghi chú' }).last().click();
      await events();
      await press(page, /^Dùng/);
      await page.waitForTimeout(150);
      await step(applied + ' told', events());
      await step(applied + ' then', log(page));
      await step(applied + ' buttons', aria('[data-part=proposal]'));
      const undo = page.getByRole('button', { name: 'Hoàn tác' });
      if (await undo.count()) {
        await undo.last().click();
        await page.waitForTimeout(150);
        await step(applied + ' taken back', events());
        await step(applied + ' after that', log(page));
      }
    }
    await show('aiChat', { collapsed: false, sessionKey: 'skip' });
    await page.waitForTimeout(150);
    await send(page, 'Đổi');
    await next(page, { type: 'proposal', id: 'p', title: '', changes: changes.slice(0, 1) });
    await done(page);
    await step('one change', aria('[data-part=proposal]'));
    await events();
    await press(page, /^Xem trên trang/);
    await step('shown on the page', events());
    await press(page, 'Bỏ qua');
    await step('skipped', aria('[data-part=proposal]'));
    await press(page, 'Xem lại');
    await step('again', aria('[data-part=proposal]'));
    await patch({ notice: { kind: 'readonly', text: 'Chỉ xem' } });
    await step('read only', log(page));
    await patch({ notice: null });
    await send(page, 'Trang khác');
    await next(page, {
      type: 'proposal',
      id: 'r',
      title: 'Nơi khác',
      changes: changes.slice(0, 1),
      targetRoute: '/orders/2',
      targetLabel: 'Đơn 2',
    });
    await done(page);
    await step('on another page', log(page));
  },

  async chatQuestions({ page, show, step, events, aria }) {
    await show('aiChat', { collapsed: false });
    await page.waitForTimeout(150);
    await send(page, 'Soạn tin');
    await next(page, {
      ...{ type: 'ask', id: 'a', intro: 'Hai điều:' },
      questions: [
        {
          key: 'about',
          question: 'Về việc gì?',
          short: 'Việc',
          required: true,
          allowOther: true,
          options: [
            { id: 'due', label: 'Ngày giao' },
            { id: 'pay', label: 'Thanh toán' },
          ],
        },
        {
          key: 'tone',
          question: 'Giọng văn?',
          options: [
            { id: 'close', label: 'Thân mật' },
            { id: 'formal', label: 'Trang trọng' },
          ],
        },
      ],
    });
    await done(page);
    await step('questions', aria('[data-part=ask]'));
    await step('words', log(page));
    await page.getByRole('radio', { name: 'Trang trọng' }).click();
    await step('one answer', aria('[data-part=ask]'));
    await page.getByRole('radio', { name: 'Khác' }).click();
    await page.waitForTimeout(100);
    await step('own answer', aria('[data-part=ask]'));
    await page
      .locator(
        '[data-part=ask] input[type=text], [data-part=ask] textarea, [data-part=ask] input:not([type])',
      )
      .first()
      .fill('Đổi địa chỉ');
    await step('written', aria('[data-part=ask]'));
    await events();
    await press(page, 'Gửi câu trả lời');
    await step('sent', events());
    await step('shown', log(page));
    await next(page, {
      type: 'choices',
      question: 'Gửi ngay?',
      options: [
        { id: 'yes', label: 'Có' },
        { id: 'no', label: 'Chưa' },
      ],
    });
    await done(page);
    await step('choice', aria('[data-part=choices]'));
    await page.getByRole('radio', { name: 'Có' }).focus();
    await page.keyboard.press('ArrowDown');
    await step(
      'focus',
      page.evaluate(() =>
        document.activeElement.textContent.replace(/radio_button_unchecked|check_circle/g, '').trim(),
      ),
    );
    await events();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
    await step('chosen', events());
    await step('closed', aria('[data-part=choices]'));
  },

  async chatMentions({ page, show, step, events }) {
    const list = () =>
      page.evaluate(() => {
        // React says outside of the list that there is nothing.
        const menu = [...document.querySelectorAll('.sd-ai-chat__mentions, [role=listbox]')].find((e) =>
          e.checkVisibility(),
        );
        return menu
          ? [...menu.querySelectorAll('[role=option], [role=status]')].map((option) => {
              const copy = option.cloneNode(true);
              for (const icon of copy.querySelectorAll('mat-icon, .material-icons-outlined, svg'))
                icon.remove();
              return [
                copy.textContent.replace(/\s+/g, ' ').trim().replaceAll(' ', ''),
                option.getAttribute('aria-selected'),
                option.disabled === true,
              ];
            })
          : null;
      });
    await show('aiChat', { collapsed: false });
    await backend(page, {
      mentions: {
        ...{ limit: 2, pinned: 1 },
        items: [
          { kind: 'order', id: '1', label: 'Đơn 1', description: 'Hà', group: 'Đơn' },
          { kind: 'order', id: '2', label: 'Đơn 2', disabled: 'Không có quyền', group: 'Đơn' },
          { kind: 'file', id: '3', label: 'Bảng giá', version: 'v2', pin: true, group: 'Tệp' },
          { kind: 'file', id: '4', label: 'Nội quy', pin: true, group: 'Tệp' },
        ],
      },
    });
    await page.waitForTimeout(150);
    await events();
    await field(page).click();
    await page.keyboard.type('Xem @đ');
    await page.waitForTimeout(400);
    await step('asked', events());
    await step('list', list());
    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp']) {
      await page.keyboard.press(key);
      await step(key, list());
    }
    await page.keyboard.press('Home');
    await page.keyboard.press('Escape');
    await step('closed', list());
    await field(page).fill('');
    await page.keyboard.type('Xem @');
    await page.waitForTimeout(400);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    await step('draft', field(page).inputValue());
    await page.keyboard.type('và @');
    await page.waitForTimeout(400);
    await page.locator('[role=option]').filter({ hasText: 'Bảng giá' }).click();
    await page.waitForTimeout(150);
    await step('draft with a pin', field(page).inputValue());
    await page.keyboard.type('@');
    await page.waitForTimeout(400);
    await step('no more room', list());
    await page.keyboard.press('Escape');
    await events();
    await field(page).fill('Xem Đơn 1');
    await field(page).press('Enter');
    await page.waitForTimeout(100);
    await step('sent', events());
    await step('shown', log(page));
    await done(page);
    await backend(page, { mentions: [] });
    await field(page).click();
    await page.keyboard.type('@không có');
    await page.waitForTimeout(400);
    await step('nothing found', list());
  },

  async chatFiles({ page, show, step, events, text }) {
    // Made in the page: a large file takes long on its way to the browser.
    const file = (name, type, size = 2000) => ({ name, type, size });
    const picker = {
      setInputFiles: (files) =>
        page.evaluate((files) => {
          const all = new DataTransfer();
          for (const { name, type, size } of files)
            all.items.add(new File([new Uint8Array(size)], name, { type }));
          const input = document.querySelector('#stage input[type=file]');
          input.files = all.files;
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }, files),
    };
    await show('aiChat', { collapsed: false });
    await page.waitForTimeout(150);
    await events();
    await picker.setInputFiles([file('a.pdf', 'application/pdf')]);
    await page.waitForTimeout(150);
    await step('asked', events());
    await step('goes up', text());
    await page.evaluate(() => window.chat.file.next({ kind: 'progress', progress: 40 }));
    await page.evaluate(() => {
      window.chat.file.next({ kind: 'done', id: 'f1', href: '/a.pdf' });
      window.chat.file.done();
    });
    await page.waitForTimeout(100);
    await step('there', text());
    await picker.setInputFiles([
      file('b.exe', 'application/x-msdownload'),
      file('c.pdf', 'application/pdf', 11 * 1024 * 1024),
    ]);
    await page.waitForTimeout(150);
    await step('refused', text());
    await picker.setInputFiles([file('d.pdf', 'application/pdf')]);
    await page.waitForTimeout(100);
    await page.evaluate(() => window.chat.file.fail());
    await page.waitForTimeout(100);
    await step('failed', text());
    await events();
    await send(page, 'Đọc giúp');
    await step('sent', events());
    await step('shown', log(page));
  },

  async chatSecrets({ page, show, step, events }) {
    await show('aiChat', { collapsed: false });
    await page.waitForTimeout(150);
    // Put together here, so that nothing in the sources looks like a real secret.
    const join = (name, sign = ': ') => name + sign + 'Hoa' + 'Mai@2026';
    for (const text of [
      join('mật khẩu'),
      join('password', '='),
      join('Token', ' là '),
      join('api key'),
      'mật khẩu của tôi bị quên',
    ]) {
      await events();
      await send(page, text);
      await step('sent ' + text.slice(0, 8), events());
      await step('shown ' + text.slice(0, 8), (await log(page)).at(-2));
      await done(page);
    }
  },

  async chatHistory({ page, show, step, events, aria, text }) {
    const session = {
      ...{ id: 'old', label: 'Giá khung thép', updatedAt: '2026-11-09T08:00:00Z' },
      messages: [
        {
          id: 'q',
          role: 'user',
          status: 'done',
          createdAt: '2026-11-09T08:00:00Z',
          parts: [{ type: 'text', markdown: 'Giá bao nhiêu?' }],
        },
        {
          id: 'a',
          role: 'ai',
          status: 'done',
          createdAt: '2026-11-09T08:00:00Z',
          parts: [{ type: 'text', markdown: 'Rẻ hơn 15%' }],
        },
      ],
    };
    await show('nothing');
    await backend(page, {
      sessions: [session, { ...session, id: 'gone', label: 'Đã mất' }],
      loads: { old: session },
    });
    await show('aiChat', { collapsed: false });
    await page.waitForTimeout(200);
    await step('asked', events());
    await press(page, 'Lịch sử trò chuyện', false);
    await step('history', aria());
    await press(page, /Giá khung thép/);
    await page.waitForTimeout(150);
    await step('loaded', events());
    await step('conversation', log(page));
    await send(page, 'Còn gỗ?');
    await step('goes on', events());
    await done(page);
    await press(page, 'Cuộc trò chuyện mới', false);
    await page.waitForTimeout(150);
    await step('new', text());
    await step('told', events());
  },

  async chatLayouts({ page, show, patch, step, events, focus, aria }) {
    await show('aiChat', { collapsed: true });
    await page.waitForTimeout(200);
    await step('folded', aria());
    await page.keyboard.press('Control+j');
    await page.waitForTimeout(300);
    await step('unfolded', events());
    await step('focus', focus());
    await step('size', box(page, '.chat, [class*=sd-ai-chat][role=complementary], [role=complementary]'));
    await page.keyboard.press('Control+j');
    await page.waitForTimeout(300);
    await step('folded again', events());
    await patch({ layout: 'bubble', collapsed: undefined });
    await page.waitForTimeout(200);
    await step('bubble', aria());
    await press(page, 'Mộc');
    await page.waitForTimeout(300);
    await step('opens', events());
    await step('window', page.getByRole('dialog').count());
    await step('window focus', focus());
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    await step('closes', events());
    await patch({ layout: 'command' });
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(300);
    await step('command', events());
    await step('command focus', focus());
    await step('dialog', aria('[role=dialog]'));
    await send(page, 'Xin chào');
    await next(page, { type: 'text', markdown: 'Chào bạn' });
    await done(page);
    await step('answer', log(page));
    await press(page, /Hỏi tiếp/);
    await step('larger', events());
  },
};
export const scenarios = withScreen(steps);
