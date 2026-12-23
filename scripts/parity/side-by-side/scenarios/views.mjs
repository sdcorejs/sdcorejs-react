// Parts that depend on permissions, the tabs of saved views and the auto ID inspector.

/** These scenarios run outside the page and drive it with Playwright. */
export const driven = true;
/** Uses the clipboard, which the two pages share. */
export const apart = ['inspector'];

const by = (status) => ({ filters: [{ field: 'status', operator: 'EQUAL', data: status }] });
const view = (id, label, more) => ({ id, label, scope: 'system', query: by(id), ...more });
const views = [view('new', 'Mới'), view('done', 'Xong', { default: true }), view('all', 'Tất cả')];

export function accept(result) {
  result.accept(
    'icon',
    'In Angular a CSS color does nothing for a Lucide icon.',
    (step, angular, react) =>
      step.includes('#ff0000') && react.includes('rgb(255, 0, 0)') && !angular.includes('rgb(255, 0, 0)'),
  );
  result.accept(
    'permissionPart',
    'In Angular a part that is already on the page does not hear of permissions that load later.',
    (step, angular, react) => step === 'after loading' && angular === '""' && react === '"Được phép"',
  );
  result.accept(
    'inspector',
    'Angular writes an XPath that is not valid when the ID has a double quote.',
    (step, angular, react) =>
      angular.includes('nháy') && react.includes("='nháy") && !angular.includes("='nháy"),
  );
}

export const scenarios = {
  async permissionPart({ page, step, show, patch, text }) {
    await page.evaluate(() => {
      window.permission = window.sd.pagePermission([
        { loadPermissions: () => ['A', 'B'] },
        { key: 'crm', loadPermissions: () => ['C'] },
      ]);
    });
    await show('permission', { code: 'A' });
    await step('before loading', text());
    await page.evaluate(() => window.permission.loadAllPermissions());
    await page.waitForTimeout(50);
    await step('after loading', text());
    const cases = [
      { code: 'X' },
      { code: ['X', 'B'] },
      { code: '' },
      { code: undefined },
      { code: 'C' },
      { code: 'C', source: 'crm' },
      { code: '__SD_PERMISSION_PUBLIC__' },
    ];
    for (const props of cases) {
      await patch({ source: undefined, code: undefined, ...props });
      await step(JSON.stringify(props), text());
    }
  },

  async icon({ page, step, show }) {
    const cases = [
      { name: 'trash-2' },
      { name: 'delete' },
      { name: 'calendar-days', size: 'sm' },
      { name: 'calendar-days', size: 'lg' },
      { name: 'x', size: '30px', color: '#ff0000' },
      { name: 'check', ariaLabel: 'Xong' },
    ];
    for (const props of cases) {
      await show('icon', props);
      await step(
        JSON.stringify(props),
        page.locator('#stage svg').evaluate((svg, color) => {
          const { width, height } = svg.getBoundingClientRect();
          const named = svg.closest('[aria-label]');
          return {
            size: [width, height],
            color: color && getComputedStyle(svg).color,
            shapes: svg.querySelectorAll('path, rect, circle, line, polyline').length,
            name: named?.getAttribute('aria-label'),
            hidden: !named && !!svg.closest('[aria-hidden="true"]'),
          };
        }, props.color),
      );
    }
  },

  async viewTabs({ page, step, show, patch, events, wait, focus }) {
    const strip = () =>
      page
        .locator('.sd-view-tabs, sd-view-tabs')
        .first()
        .evaluate((root) => {
          const plain = (node) => node.textContent.replace(/\s+/g, ' ').trim();
          return {
            tabs: [...root.querySelectorAll('[role=tab]')].map((tab) => [
              tab.getAttribute('aria-label'),
              tab.getAttribute('aria-selected'),
              tab.tabIndex,
              tab.getAttribute('aria-controls'),
              tab.getAttribute('aria-disabled'),
              tab.dataset.autoid,
            ]),
            list: root.querySelector('[role=tablist]').getAttribute('aria-label'),
            modified: plain(root).includes('Đã sửa bộ lọc'),
          };
        });
    const tab = (name) => page.getByRole('tab', { name });
    await show('viewTabs', { views, counts: { new: 5, done: 'loading', all: 'error' } });
    await step('the default opens', [await strip(), await events()]);
    await tab(/Mới/).click();
    await step('click', [await strip(), await events()]);
    await tab(/Mới/).click();
    await step('click again', events());
    for (const key of [
      'ArrowRight',
      'ArrowRight',
      'ArrowRight',
      'ArrowLeft',
      'Home',
      'End',
      'Enter',
      'Home',
      'Space',
      'F2',
      'Delete',
    ]) {
      await page.keyboard.press(key);
      await step('key ' + key, [await focus(), await events()]);
    }
    await patch({ current: by('new') });
    await step('same query', (await strip()).modified);
    await patch({ current: by('done') });
    await step('another query', (await strip()).modified);
    await patch({ selectedId: 'unknown' });
    await step('unknown view', [(await strip()).tabs.map((item) => item[1]), await events()]);
    await patch({
      views: [view('off', 'Tắt', { disabled: true, disabledReason: 'Chưa mở' }), ...views],
      selectedId: 'new',
    });
    await tab(/Tắt/).click({ force: true });
    await step('disabled', [(await strip()).tabs[0], await events()]);
    await show('viewTabs', { views: views.map((item) => ({ ...item, default: false })) });
    await step('without a default', [(await strip()).tabs.map((item) => item[1]), await events()]);
    await show('viewTabs', { views: [] });
    await step('no views', [(await strip()).tabs, await events()]);
    // Counts of the component.
    await show(
      'viewTabs',
      ({ views }) => ({
        views,
        count: async (view) => {
          window.sd.events.push('count ' + view.id);
          if (view.id === 'all') throw new Error('no');
          return view.id.length * 1000;
        },
      }),
      { views },
    );
    await wait(200);
    await step('counted', [(await strip()).tabs.map((item) => item[0]), (await events()).sort()]);
    await page.evaluate(() => window.sd.ref().refreshCounts());
    await wait(200);
    await step('counted again', (await events()).sort());
  },

  async viewTabsOwn({ page, step, show, patch, events, wait, focus }) {
    const names = () =>
      page
        .getByRole('tab')
        .evaluateAll((tabs) =>
          tabs.map((tab) => [tab.getAttribute('aria-label'), tab.getAttribute('aria-selected')]),
        );
    /** The component makes the ID of a new view. */
    const saved = async () => JSON.parse(JSON.stringify(await events()).replace(/view-[\w-]{30,}/g, 'NEW'));
    const props = ({ views }) => {
      let stored = [
        { id: 'mine', label: 'Của tôi', scope: 'personal', query: { filters: [], search: 'x' } },
        { id: 'team', label: 'Của nhóm', scope: 'shared', query: { filters: [] } },
      ];
      const does = (name, id) => {
        window.sd.events.push([name, id]);
        if (window.fail === name) throw new Error('Máy chủ bận');
      };
      return {
        views,
        storeKey: 'k',
        shareScopes: [{ id: 'kho', label: 'Kho' }],
        store: {
          list: async (key) => (does('list', key), stored),
          save: async (key, view) => {
            does('save', view.label);
            stored = [...stored.filter(({ id }) => id !== view.id), view];
            return view;
          },
          remove: async (key, id) => {
            does('remove', id);
            stored = stored.filter((view) => view.id !== id);
          },
        },
      };
    };
    // Below the notifications, which would cover the buttons.
    await page.addStyleTag({ content: '#stage { padding-top: 300px }' });
    await show('viewTabs', props, { views });
    await wait(200);
    await step('listed', [await names(), await saved()]);
    await page.getByRole('tab', { name: /Của tôi/ }).click();
    await step('own view', [await names(), await saved()]);
    await page.keyboard.press('F2');
    await wait(100);
    const field = page.getByRole('textbox', { name: 'Đổi tên' });
    await step('rename', [await field.inputValue(), await focus()]);
    await field.fill('Mới');
    await field.press('Enter');
    await wait(100);
    await step('a name in use', [await field.count(), await saved()]);
    await field.fill('Bỏ');
    await field.press('Escape');
    await wait(100);
    await step('Escape', [await field.count(), (await names()).map(([name]) => name), await saved()]);
    await page.getByRole('tab', { name: /Của tôi/ }).press('F2');
    await field.fill('  Riêng tôi ');
    await field.press('Enter');
    await wait(200);
    await step('renamed', [await names(), await saved()]);
    // Save another one.
    await patch({ current: by('khác') });
    await wait(100);
    await page.getByRole('button', { name: 'Lưu thành mới' }).click();
    const dialog = page.getByRole('dialog');
    const name = dialog.getByRole('textbox').first();
    await name.waitFor();
    await wait(400);
    await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
    await wait(400);
    await step('empty name', [await dialog.count(), await saved()]);
    await name.fill('Riêng Tôi');
    await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
    await wait(400);
    await step('taken name', [await dialog.count(), await saved()]);
    await name.fill('Khác');
    await dialog.getByText('Kho', { exact: true }).click();
    await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
    await wait(600);
    await step('saved', [await names(), await saved()]);
    // Delete it.
    const own = page.getByRole('tab', { name: /Riêng tôi/ });
    await own.focus();
    await page.keyboard.press('Delete');
    await wait(300);
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /^H(ủy|uỷ)$/ })
      .click();
    await wait(400);
    await step('kept', [await names(), await saved()]);
    await page.evaluate(() => (window.fail = 'remove'));
    await own.focus();
    await page.keyboard.press('Delete');
    await wait(300);
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /^X(óa|oá)/ })
      .click();
    await wait(400);
    await step('failed removal', [await names(), await saved()]);
    await page.evaluate(() => (window.fail = ''));
    await own.focus();
    await page.keyboard.press('Delete');
    await wait(300);
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /^X(óa|oá)/ })
      .click();
    await wait(400);
    await step('removed', [await names(), await saved()]);
    await page.evaluate(() => (window.fail = 'list'));
    await page.evaluate(() => window.sd.ref().reloadViews());
    await wait(200);
    await step('failed list', [await names(), await saved()]);
  },

  async inspector({ page, step, show, patch }) {
    const html = `<label for="mail">Email</label><input id="mail" data-autoid="mail" data-required="true" data-maxlength="50" value="a@b.c">
      <button data-autoid="save" aria-label="Lưu">Lưu lại</button><button data-autoid="save" data-invalid="true" data-error-message="Sai">Lưu nữa</button>
      <span data-autoid="hidden" style="display:none">Ẩn</span><div class="own">Thiếu</div>
      <a data-autoid='nháy"đôi' data-value="v">Liên kết</a>`;
    await page.evaluate(() => {
      document.title = 'Trang';
      // Angular also counts the live regions of the notifications.
      for (const node of document.querySelectorAll('[data-autoid^="services-notify"]'))
        node.removeAttribute('data-autoid');
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async (text) => void (window.copied = text) },
      });
    });
    await show('inspector', { html, config: { extraRequireSelectors: ['.own'] } });
    const read = () =>
      page.evaluate(() => {
        const { sd } = window;
        const ref = sd.ref();
        const plain = ({ region, ...element }) => ({ ...element, region: region.split(':')[0] });
        return { elements: sd.read(ref.elements).map(plain), audit: sd.read(ref.audit) };
      });
    await page.evaluate(() => window.sd.ref().openPanel());
    await page.waitForTimeout(400);
    const first = await read();
    // The two pages do not have the same number of elements before this one, and the hint is a text of its own.
    const bare = (text) => text.replace(/\(\/\/div\)\[\d+\]/g, '(//div)[n]');
    for (const { warning, xpath, ...element } of first.elements)
      await step('element ' + element.stt, { ...element, xpath: bare(xpath), warning: !!warning });
    const { missing, ...audit } = first.audit;
    await step('audit', audit);
    await step(
      'missing',
      missing.map(({ tag, outerHtmlPreview }) => [tag, outerHtmlPreview.slice(0, 16)]),
    );
    await step(
      'panel',
      page
        .locator('.sd-autoid-inspector__panel, [data-autoid="sd-autoid-inspector-panel"]')
        .first()
        .evaluate((panel) => ({ ...panel.dataset })),
    );
    await step(
      'marks',
      page
        .locator('[data-sd-autoid-highlight]')
        .evaluateAll((marked) => marked.map((node) => [node.tagName, node.dataset.sdAutoidHighlight])),
    );
    await page.evaluate(() => window.sd.ref().copyXpath('mail'));
    await step(
      'XPath',
      page.evaluate(() => window.copied),
    );
    await page.evaluate(() => window.sd.ref().captureStep('Màn hình'));
    for (const format of ['md', 'json', 'csv']) {
      await page.evaluate((format) => window.sd.ref().copyBundle(format), format);
      const text = await page.evaluate(() => window.copied);
      const lines = bare(text)
        .replaceAll(new URL(page.url()).origin, 'ORIGIN')
        .replace(/\d\d\/\d\d\/\d{4} \d\d:\d\d|\d{4}-\d\d-\d\dT[\d:.]+Z/g, 'TIME')
        .split('\n');
      for (const [index, line] of lines.entries()) await step(format + ' ' + index, line);
    }
    await patch({ disabled: true });
    await step('disabled', [
      await page.locator('[data-sd-autoid-highlight]').count(),
      await page.locator('[data-autoid="sd-autoid-inspector-panel"]').count(),
    ]);
  },
};
