// The file explorer, used with the mouse and the keyboard.
import { both, same } from '../screen.mjs';

/** This scenario runs outside the page and drives it with Playwright. */
export const driven = true;

const flat = (text) => text.replace(/\s+/g, ' ').trim();
const file = (name) => ({ name, mimeType: 'text/plain', buffer: Buffer.from('x') });

export function accept(result) {
  result.accept(
    'explorer',
    'The cell above the buttons of the rows has no text, so React does not call it a header.',
    both((angular, react, step) => step === 'narrow' && same(angular, [...react, ''])),
  );
}

/** Builds the option in the page. The storage lives as long as the page. */
const explorer = (data) => {
  const { events } = window.sd;
  const day = 86_400_000;
  const now = new Date();
  const noon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12).getTime();
  window.files = [
    { id: 'plan', parentId: null, name: 'Kế hoạch.docx', kind: 'file', size: 0, modifiedAt: noon },
    { id: 'hr', parentId: null, name: 'Nhân sự', kind: 'folder', modifiedAt: '2020-03-05T10:00:00' },
    { id: 'empty', parentId: null, name: 'Trống', kind: 'folder', hasChildren: false },
    { id: 'photo', parentId: null, name: 'Ảnh kho.png', kind: 'file', size: 1023, modifiedAt: noon - day },
    {
      id: 'old',
      parentId: null,
      name: 'Cũ',
      kind: 'file',
      mimeType: 'video/mp4',
      size: 1_572_864,
      modifiedAt: 'sai',
    },
    {
      id: 'zip',
      parentId: null,
      name: 'Gói.zip',
      kind: 'file',
      size: 5_368_709_120,
      modifiedAt: '2020-03-05',
    },
    { id: 'pay', parentId: 'hr', name: 'Bảng lương.xlsx', kind: 'file', size: 10_240 },
    { id: 'in', parentId: 'hr', name: 'Bên trong', kind: 'folder' },
    { id: 'deep', parentId: 'in', name: 'Sâu.txt', kind: 'file', size: 1024 },
  ];
  const { can = [], option = {} } = data;
  const act = {
    search: ({ keyword }) => {
      events.push(['search', keyword]);
      if (keyword === 'lỗi') throw new Error('Máy chủ bận');
      return window.files.filter(({ name }) => name.includes(keyword));
    },
    preview: ({ item }) => {
      events.push(['preview', item.id]);
      return (
        'data:image/svg+xml,' +
        encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>')
      );
    },
    share: ({ item }) => {
      events.push(['share', item.id]);
      return item.id === 'plan' ? ' https://tep.test/plan ' : '';
    },
    download: ({ item }) => void events.push(['download', item.id]),
    upload: ({ file, parentId, progress }) => {
      events.push(['upload', file.name, parentId]);
      progress(1, 4);
      return new Promise((resolve, reject) => {
        window.uploads = { ...window.uploads, [file.name]: { resolve, reject, progress } };
      });
    },
    createFolder: ({ name, parentId }) => {
      events.push(['createFolder', name, parentId]);
      if (window.files.some((item) => item.name === name)) throw new Error('Tên đã có');
      window.files.push({ id: 'f' + window.files.length, parentId, name, kind: 'folder' });
    },
    move: {
      movable: ({ targetFolder }) => targetFolder?.id !== 'empty',
      onMove: ({ items, targetFolder, source }) => {
        events.push(['move', items.map(({ id }) => id), targetFolder?.id ?? null, source]);
        for (const item of items)
          window.files = window.files.map((old) =>
            old.id === item.id ? { ...old, parentId: targetFolder?.id ?? null } : old,
          );
      },
    },
  };
  return {
    width: data.width,
    option: {
      list: ({ parentId }) => {
        events.push(['list', parentId]);
        if (parentId === data.fails && !window.failed) {
          window.failed = true;
          throw new Error('Hết phiên');
        }
        return window.files.filter((item) => item.parentId === parentId);
      },
      ...Object.fromEntries(can.map((name) => [name, act[name]])),
      ...option,
      ...(data.picker && {
        selector: {
          mode: 'picker',
          disabled: (item) => item.id === 'zip',
          onSelect: (item, items) => events.push(['select', item.id, items.map(({ id }) => id)]),
          onSelectAll: (items) => events.push(['all', items.map(({ id }) => id)]),
          onClear: () => events.push('clear'),
        },
      }),
      ...(data.commands && {
        fileCommands: [
          { title: 'Đổi tên', click: (item) => events.push(['rename', item.id]) },
          { title: 'Ẩn', hidden: ({ id }) => id === 'plan', click: () => {} },
          { title: 'Khoá', disabled: true, onClick: () => events.push('never') },
        ],
        folderCommands: [{ title: 'Quyền', click: (item) => events.push(['rights', item.id]) }],
      }),
    },
  };
};

export const scenarios = {
  async explorer({ page, step, show, call, events, wait }) {
    /** Text without the names of icons. */
    const read = (locator) =>
      locator.evaluateAll((all) =>
        all.map((element) => {
          const copy = element.cloneNode(true);
          for (const icon of copy.querySelectorAll('mat-icon, svg, [aria-hidden=true]')) icon.remove();
          return copy.textContent.replace(/\s+/g, ' ').trim();
        }),
      );
    const items = page.locator('#stage [data-item-id]');
    const ids = () => items.evaluateAll((all) => all.map((row) => row.dataset.itemId));
    const item = (id) => page.locator(`#stage [data-item-id="${id}"]`);
    const tree = page.getByRole('tree').first();
    const nodes = async () => {
      const all = await tree
        .getByRole('treeitem')
        .evaluateAll((list) =>
          list.map((node) => [
            node.getAttribute('aria-level'),
            node.getAttribute('aria-expanded'),
            node.getAttribute('aria-selected'),
            node.tabIndex,
          ]),
        );
      return all;
    };
    const node = (name) => tree.getByRole('treeitem', { name: new RegExp(name + '$') });
    const button = (name) => page.getByRole('button', { name, exact: true });
    const press = async (locator) => {
      await locator.click();
      await wait(350);
    };
    const open = (id) => press(item(id).locator('[title]').first());
    const start = async (data) => {
      await show('fileExplorer', explorer, data);
      await wait(150);
    };

    await start({});
    await step('cells', read(item('plan').getByRole('cell')));
    for (const id of ['hr', 'photo', 'old', 'zip'])
      await step('cells of ' + id, read(item(id).getByRole('cell')));
    await step('order', [await ids(), await events()]);
    await step('tree', nodes());
    await open('hr');
    await step('a folder', [await ids(), await events(), await nodes()]);
    await open('in');
    await step('path', read(page.getByRole('navigation').getByRole('listitem')));
    await press(node('Tất cả tệp'));
    await step('back', [await ids(), await events(), await nodes()]);
    await press(node('Trống'));
    await step('an empty folder', flat(await page.getByText('Thư mục trống').first().innerText()));

    await tree.getByRole('treeitem').first().focus();
    const keys = [];
    for (const key of [
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'ArrowRight',
      'ArrowLeft',
      'End',
      'Home',
      'Enter',
    ]) {
      await page.keyboard.press(key);
      await wait(60);
      keys.push([
        key,
        (await nodes()).map(([level, expanded, selected, stop]) => [level, expanded, selected, stop].join()),
      ]);
    }
    await step('keys of the tree', keys);

    const box = page.getByRole('searchbox');
    await events();
    await box.fill('anh KHO');
    await step('search on the page', [await ids(), await events()]);
    await box.press('Escape');
    await step('search ends', [await box.inputValue(), (await ids()).length]);
    await press(page.getByRole('button', { name: /lưới/i }));
    await step('grid', [await ids(), await item('plan').getAttribute('aria-label')]);

    await start({ can: ['search'] });
    await events();
    await box.pressSequentially('lương', { delay: 20 });
    await wait(600);
    await step('search on the server', [await ids(), await events()]);
    await box.fill('lỗi');
    await wait(600);
    await step('a failed search', [await page.getByText('Máy chủ bận').count(), await events()]);
    await box.fill('');
    await wait(400);
    await step('search ended', [(await ids()).length, await events()]);

    await start({ fails: 'hr' });
    await open('hr');
    await step('a failed folder', [await page.getByText('Hết phiên').count(), await events()]);
    await press(page.locator('#stage').getByRole('button', { name: 'Thử lại' }).last());
    await step('once more', [await ids(), await events()]);

    await start({ can: ['preview', 'share', 'download'] });
    await events();
    const drawer = page.getByRole('dialog');
    const facts = async () => [await read(drawer.locator('dt')), await read(drawer.locator('dd'))];
    await open('photo');
    await step('an image', [await facts(), await drawer.locator('img').count(), await events()]);
    await page.keyboard.press('Escape');
    // The panel slides out before it goes.
    await wait(900);
    await step('closed', drawer.count());
    await open('plan');
    await step('a file without a viewer', [await facts(), await events()]);
    await page.keyboard.press('Escape');
    await wait(400);
    await item('plan').hover();
    await press(item('plan').getByRole('button', { name: 'Chia sẻ Kế hoạch.docx' }));
    await step('a link', [await page.getByLabel('Liên kết chia sẻ').inputValue(), await events()]);
    await press(button('Đóng').last());
    await item('zip').hover();
    await press(item('zip').getByRole('button', { name: 'Chia sẻ Gói.zip' }));
    await step('no link', [await page.getByLabel('Liên kết chia sẻ').count(), await events()]);
    await press(button('Đóng').last());
    await item('zip').hover();
    await press(item('zip').getByRole('button', { name: 'Tải xuống Gói.zip' }));
    await step('a download', [await events(), await page.getByRole('progressbar').count()]);

    await start({ can: ['createFolder'] });
    await open('hr');
    await events();
    await press(button('Thư mục mới'));
    const name = page.getByLabel('Tên thư mục');
    await name.fill('Bên trong');
    await name.press('Enter');
    await wait(200);
    await step('a name that is taken', [await page.getByText('Tên đã có').count(), await events()]);
    await name.fill('  Mới  ');
    await name.press('Enter');
    await wait(400);
    await step('a new folder', [await ids(), await events(), await name.count()]);

    await start({ can: ['upload'] });
    await events();
    await page
      .locator('#stage input[type=file]')
      .setInputFiles(['1', '2', '3', '4', '5'].map((n) => file(n + '.txt')));
    await wait(150);
    const bars = () =>
      page.getByRole('progressbar').evaluateAll((all) => all.map((bar) => bar.ariaLabel + bar.ariaValueNow));
    await step('three at a time', [await events(), await bars()]);
    await press(button('Hủy 2.txt'));
    await step('one cancelled', [await events(), await bars()]);
    await page.evaluate(() => {
      window.uploads['1.txt'].resolve();
      window.uploads['3.txt'].reject(new Error('Tệp quá lớn'));
    });
    await wait(200);
    await step('one sent, one failed', [
      await events(),
      await bars(),
      await page.getByText('Tệp quá lớn').count(),
    ]);
    await press(button('Thử lại 3.txt'));
    await step('again', [await events(), await bars()]);
    await press(button('Xóa mục đã xong'));
    await step('clear', bars());

    await start({ picker: true });
    await events();
    const check = (id) => item(id).getByRole('checkbox');
    await check('plan').click();
    await step('one', events());
    await step('locked', check('zip').isDisabled());
    await page.getByRole('checkbox').first().click();
    await step('all', events());
    await page.getByRole('checkbox').first().click();
    await step('none', events());
    await check('photo').click();
    await open('hr');
    await step(
      'another folder',
      (await events()).filter(([name]) => name !== 'list'),
    );

    await start({ can: ['move'], option: { selector: {} } });
    await open('hr');
    await press(node('Tất cả tệp'));
    await events();
    await check('plan').click();
    await check('photo').click();
    await press(page.getByRole('button', { name: 'Di chuyển đến…', exact: true }));
    const target = (name) => page.getByRole('dialog').getByRole('treeitem', { name: new RegExp(name + '$') });
    const go = page.getByRole('dialog').getByRole('button', { name: 'Di chuyển', exact: true });
    const can = [await go.isEnabled()];
    for (const name of ['Trống', 'Nhân sự']) {
      await press(target(name));
      can.push(await go.isEnabled());
    }
    await step('where they can go', can);
    await press(go);
    await step('moved', [
      await ids(),
      (await events()).sort(),
      await page.getByText('Đã di chuyển tệp.').count(),
    ]);

    await start({ commands: true });
    await events();
    await item('plan').hover();
    await step('commands', [
      await read(item('plan').getByRole('button')),
      await read(item('photo').getByRole('button')),
    ]);
    await press(item('plan').getByRole('button', { name: 'Đổi tên' }));
    await item('hr').hover();
    await press(item('hr').getByRole('button', { name: 'Quyền' }));
    await step('run', events());

    await start({ commands: true, can: ['share'], width: 500 });
    await events();
    await step(
      'narrow',
      page
        .getByRole('columnheader')
        .allInnerTexts()
        .then((all) => all.map(flat)),
    );
    await press(button('Thao tác với Kế hoạch.docx'));
    await step(
      'a drawer',
      read(drawer.getByRole('button')).then((all) => all.filter(Boolean)),
    );
    await press(drawer.getByRole('button', { name: 'Đổi tên' }));
    await wait(300);
    await step('run from the drawer', [await events(), await drawer.count()]);
    void call;
  },
};
