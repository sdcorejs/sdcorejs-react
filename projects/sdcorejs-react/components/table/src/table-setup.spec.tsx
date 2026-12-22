import '@testing-library/jest-dom/vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfigProvider } from 'antd';
import { beforeEach, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdServicesProvider } from '../../../services/provider.js';
import { SdTable } from './table.component.js';
import type { SdTableColumn, SdTableFilterRequest, SdTableOption } from '../index.js';

type Row = { id: number; code: string; name: string; price: number; note: string };
const rows: Row[] = [
  { id: 1, code: 'A-1', name: 'Desk', price: 250, note: 'Heavy' },
  { id: 2, code: 'B-2', name: 'Lamp', price: 40, note: 'Fragile' },
];
const columns: SdTableColumn<Row>[] = [
  { field: 'code', type: 'string', title: 'Code', width: '100px', fixed: true },
  { field: 'name', type: 'string', title: 'Tên hàng', minWidth: '80px', maxWidth: '300px' },
  { field: 'price', type: 'number', title: 'Price', width: '10%' },
  { field: 'note', type: 'string', title: 'Note', invisible: true },
];
const base: SdTableOption<Row> = {
  type: 'local',
  rowKey: 'id',
  items: () => rows,
  config: { visible: true },
  filter: { hideInlineFilter: true },
  columns,
};
/** Dialogs are heavy in jsdom, and the question of the confirm service loads when it is first asked. */
const slow = { timeout: 20_000 };
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
function setup(option: SdTableOption<Row> = base, services = false) {
  const table = (next: SdTableOption<Row>) => {
    const content = <SdTable option={next} autoId="goods" />;
    return (
      // jsdom has no CSS animation timeline.
      <ConfigProvider theme={{ token: { motion: false } }}>
        <SdCoreProvider configuration={{ language: 'en' }}>
          {services ? <SdServicesProvider>{content}</SdServicesProvider> : content}
        </SdCoreProvider>
      </ConfigProvider>
    );
  };
  const view = render(table(option));
  return {
    user: userEvent.setup(),
    unmount: view.unmount,
    change: (next: SdTableOption<Row>) => view.rerender(table(next)),
  };
}
const headers = () => screen.getAllByRole('columnheader').map((cell) => cell.textContent);
const settings = () => screen.getByRole('button', { name: /^Setup/ });
const dot = () => screen.queryByText('Using custom settings');
async function open(user: ReturnType<typeof userEvent.setup>) {
  await user.click(settings());
  const dialog = await screen.findByRole('dialog', { name: 'Table setup' }, slow);
  return { dialog, ui: within(dialog) };
}
const titles = (dialog: HTMLElement) =>
  [...dialog.querySelectorAll('.sd-table-setup__title')].map((node) => node.textContent);
const row = (dialog: HTMLElement, field: string) =>
  within(dialog.querySelector<HTMLElement>(`[data-reorder="${field}"]`)!);
/** A button ignores a second press within 300 ms. */
const pause = () => act(() => new Promise((done) => setTimeout(done, 320)));
async function closed() {
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), slow);
  await pause();
}

it('hides, shows, renames and sizes columns, and keeps the setup for the same key', async () => {
  const option = { ...base, key: 'goods' };
  const { user, unmount } = setup(option);
  await screen.findByText('Desk');
  expect(headers()).toEqual(['Code', 'Tên hàng', 'Price']);
  expect(dot()).toBeNull();
  const { dialog, ui } = await open(user);
  expect(ui.getByText('3/4 columns shown')).toBeInTheDocument();
  expect(row(dialog, 'code').getByText('100 px')).toBeInTheDocument();
  expect(row(dialog, 'name').getByText('Auto')).toBeInTheDocument();
  expect(row(dialog, 'price').getByText('10%')).toBeInTheDocument();
  expect(row(dialog, 'note').getByText('Hidden')).toBeInTheDocument();
  await user.click(ui.getByRole('checkbox', { name: 'Display: Price' }));
  await user.click(ui.getByRole('checkbox', { name: 'Display: Note' }));
  await user.click(row(dialog, 'name').getByRole('button', { name: /^Tên hàng/ }));
  await user.clear(ui.getByRole('textbox', { name: 'Column header' }));
  await user.type(ui.getByRole('textbox', { name: 'Column header' }), 'Goods');
  // The width settles in the limits of the column when the field is left.
  await user.type(ui.getByRole('textbox', { name: 'Width' }), '20');
  expect(row(dialog, 'name').queryByText('80 px')).toBeNull();
  await user.tab();
  expect(row(dialog, 'name').getByText('80 px')).toBeInTheDocument();
  await user.click(ui.getByRole('button', { name: 'Apply' }));
  await closed();
  expect(headers()).toEqual(['Code', 'Goods', 'Note']);
  expect(screen.getByText('Heavy')).toBeInTheDocument();
  expect(dot()).toBeInTheDocument();
  expect(settings()).toHaveFocus();
  // Another visit, with a translated title for a column nobody renamed.
  unmount();
  setup({
    ...option,
    columns: columns.map((column) => (column.field === 'code' ? { ...column, title: 'Mã' } : column)),
  });
  await screen.findByText('Desk');
  expect(headers()).toEqual(['Mã', 'Goods', 'Note']);
  expect(dot()).toBeInTheDocument();
});

it('drops the edits on Skip and starts from the stored setup again', async () => {
  const { user } = setup();
  await screen.findByText('Desk');
  const first = await open(user);
  await user.click(first.ui.getByRole('checkbox', { name: 'Display: Price' }));
  await user.click(first.ui.getByRole('button', { name: 'Skip' }));
  await closed();
  expect(headers()).toEqual(['Code', 'Tên hàng', 'Price']);
  const { dialog, ui } = await open(user);
  expect(ui.getByRole('checkbox', { name: 'Display: Price' })).toBeChecked();
  await user.click(ui.getByRole('button', { name: 'Show all' }));
  expect(ui.getByText('4/4 columns shown')).toBeInTheDocument();
  expect(ui.getByRole('button', { name: 'Show all' })).toBeDisabled();
  expect(titles(dialog)).toEqual(['Code', 'Tên hàng', 'Price', 'Note']);
});

it('restores the title and locks the details of a hidden column', async () => {
  const { user } = setup();
  await screen.findByText('Desk');
  const { dialog, ui } = await open(user);
  const code = () => row(dialog, 'code');
  await user.click(code().getByRole('button', { name: /^Code/ }));
  expect(code().getByRole('button', { name: /^Code/ })).toHaveAttribute('aria-expanded', 'true');
  await user.type(ui.getByRole('textbox', { name: 'Column header' }), ' no.');
  expect(ui.getByText(/^Original: Code/)).toBeInTheDocument();
  await user.click(ui.getByRole('button', { name: 'Restore' }));
  expect(ui.getByRole('textbox', { name: 'Column header' })).toHaveValue('Code');
  await user.click(ui.getByRole('switch', { name: 'Keep visible when scrolling horizontally' }));
  await user.click(ui.getByRole('switch', { name: 'Shorten long content' }));
  expect(code().queryByRole('img', { name: 'Keep visible when scrolling horizontally' })).toBeNull();
  expect(code().getByRole('img', { name: 'Shorten long content' })).toBeInTheDocument();
  await user.click(ui.getByRole('checkbox', { name: 'Display: Code' }));
  for (const name of ['Column header', 'Width']) expect(ui.getByRole('textbox', { name })).toBeDisabled();
  expect(ui.getByRole('switch', { name: 'Shorten long content' })).toBeDisabled();
  expect(ui.getByRole('checkbox', { name: 'Display: Code' })).toBeEnabled();
  // One row is open at a time.
  await user.click(row(dialog, 'price').getByRole('button', { name: /^Price/ }));
  expect(code().getByRole('button', { name: /^Code/ })).toHaveAttribute('aria-expanded', 'false');
  // A width in another unit stays as it is and has no px.
  expect(ui.getByRole('textbox', { name: 'Width' })).toHaveValue('10%');
});

it('moves a column with the keyboard, says so, and Escape puts it back without closing', async () => {
  const { user } = setup();
  await screen.findByText('Desk');
  const { dialog, ui } = await open(user);
  const handle = ui.getByRole('button', { name: 'Drag to reorder column: Code' });
  const live = dialog.querySelector('[aria-live="assertive"]')!;
  expect(handle).toHaveAccessibleDescription(/reorder/);
  handle.focus();
  await user.keyboard('{ArrowDown}');
  expect(titles(dialog)).toEqual(['Code', 'Tên hàng', 'Price', 'Note']);
  await user.keyboard(' ');
  expect(live).toHaveTextContent('Picked up Code, position 1 of 4.');
  await user.keyboard('{ArrowUp}{ArrowDown}{ArrowDown}');
  expect(titles(dialog)).toEqual(['Tên hàng', 'Price', 'Code', 'Note']);
  expect(live).toHaveTextContent('Code: position 3 of 4.');
  expect(handle).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(titles(dialog)).toEqual(['Code', 'Tên hàng', 'Price', 'Note']);
  expect(live).toHaveTextContent('Reorder cancelled.');
  expect(dialog).toBeVisible();
  // Leaving the handle drops the row where it is.
  await user.keyboard('{Enter}{ArrowDown}');
  await user.tab();
  expect(live).toHaveTextContent('Moved Code to position 2.');
  await user.click(ui.getByRole('button', { name: 'Apply' }));
  await closed();
  expect(headers()).toEqual(['Tên hàng', 'Code', 'Price']);
});

it('moves a column with the pointer and closes on Escape when nothing is held', async () => {
  const { user } = setup();
  await screen.findByText('Desk');
  const { dialog, ui } = await open(user);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const list = [...dialog.querySelectorAll('[data-reorder]')];
    const top = list.indexOf(this) * 40;
    return { top, bottom: top + 40, height: 40, left: 0, right: 100, width: 100 } as DOMRect;
  });
  const handle = ui.getByRole('button', { name: 'Drag to reorder column: Code' });
  fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientY: 20 });
  fireEvent.pointerMove(window, { pointerId: 2, clientY: 150 });
  expect(titles(dialog)).toEqual(['Code', 'Tên hàng', 'Price', 'Note']);
  fireEvent.pointerMove(window, { pointerId: 1, clientY: 110 });
  expect(titles(dialog)).toEqual(['Tên hàng', 'Price', 'Code', 'Note']);
  expect(dialog.querySelector('[data-held]')).toHaveAttribute('data-reorder', 'code');
  fireEvent.keyDown(handle, { key: 'Escape' });
  expect(titles(dialog)).toEqual(['Code', 'Tên hàng', 'Price', 'Note']);
  fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientY: 20 });
  fireEvent.pointerMove(window, { pointerId: 1, clientY: 70 });
  fireEvent.pointerUp(window, { pointerId: 1 });
  expect(titles(dialog)).toEqual(['Tên hàng', 'Code', 'Price', 'Note']);
  await user.keyboard('{Escape}');
  await closed();
  expect(headers()).toEqual(['Code', 'Tên hàng', 'Price']);
});

it('finds a column by either title without marks, and does not reorder meanwhile', async () => {
  const many = Array.from({ length: 6 }, (_, index) => ({
    field: ('extra' + index) as never,
    type: 'string' as const,
    title: 'Extra ' + index,
  }));
  const { user } = setup({ ...base, columns: [...columns, ...many] });
  await screen.findByText('Desk');
  const { dialog, ui } = await open(user);
  const find = ui.getByRole('textbox', { name: 'Find column' });
  await user.type(find, 'TEN');
  expect(titles(dialog)).toEqual(['Tên hàng']);
  expect(ui.getByText('Clear the search to reorder.')).toBeInTheDocument();
  expect(ui.getByRole('button', { name: /^Drag to reorder/ })).toBeDisabled();
  await user.click(row(dialog, 'name').getByRole('button', { name: /^Tên hàng/ }));
  await user.clear(ui.getByRole('textbox', { name: 'Column header' }));
  await user.type(ui.getByRole('textbox', { name: 'Column header' }), 'Goods');
  expect(titles(dialog)).toEqual(['Goods']);
});

it('asks before it restores the defaults, and restores the filters too', async () => {
  const option: SdTableOption<Row> = {
    ...base,
    key: 'goods',
    filter: {
      key: 'goods',
      hideInlineFilter: true,
      search: { filters: [{ field: 'zone', title: 'Zone', type: 'string' }] },
    },
  };
  const { user, unmount } = setup(option, true);
  await screen.findByText('Desk');
  let { ui } = await open(user);
  await user.click(ui.getByRole('checkbox', { name: 'Display: Price' }));
  await user.click(ui.getByRole('tab', { name: 'Filter' }));
  await user.click(ui.getByRole('switch', { name: 'Zone' }));
  await user.click(ui.getByRole('button', { name: 'Apply' }));
  await closed();
  expect(headers()).toEqual(['Code', 'Tên hàng']);
  expect(screen.queryByRole('textbox', { name: 'Zone' })).toBeNull();
  ({ ui } = await open(user));
  await user.click(ui.getByRole('button', { name: 'Restore defaults' }));
  const ask = () => screen.findByText('Confirm reset all settings to defaults', undefined, slow);
  const question = (await ask()).closest<HTMLElement>('[role="dialog"]')!;
  await user.click(within(question).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(question).not.toBeVisible(), slow);
  await pause();
  expect(ui.getByRole('button', { name: 'Restore defaults' })).toBeInTheDocument();
  await user.click(ui.getByRole('button', { name: 'Restore defaults' }));
  const again = (await ask()).closest<HTMLElement>('[role="dialog"]')!;
  await user.click(within(again).getByRole('button', { name: 'OK' }));
  await closed();
  expect(headers()).toEqual(['Code', 'Tên hàng', 'Price']);
  expect(screen.getByRole('textbox', { name: 'Zone' })).toBeInTheDocument();
  expect(dot()).toBeNull();
  unmount();
  setup(option);
  await screen.findByText('Desk');
  expect(headers()).toEqual(['Code', 'Tên hàng', 'Price']);
  expect(dot()).toBeNull();
});

const zones: SdTableOption<Row>['filter'] = {
  key: 'goods',
  hideInlineFilter: true,
  search: {
    containFields: ['name'],
    filters: [
      { field: 'zone', title: 'Zone', type: 'string' },
      { field: 'day', title: 'Day', type: 'string', invisible: true },
      { field: 'shop', title: 'Shop', type: 'string', required: true, default: 'x' },
      { field: 'secret', title: 'Secret', type: 'string', hidden: true },
    ],
  },
};
function server(option: Partial<SdTableOption<Row>> = {}) {
  const items = vi.fn(async (request: SdTableFilterRequest<Row>) => {
    void request;
    return { items: rows, total: 2 };
  });
  return {
    items,
    option: { ...base, type: 'server', items, filter: zones, ...option } as SdTableOption<Row>,
  };
}

it('reads a server table once for one Apply, and not at all when the read would be the same', async () => {
  const { items, option } = server();
  const { user } = setup(option);
  await screen.findByText('Desk');
  expect(items).toHaveBeenCalledTimes(1);
  let { ui } = await open(user);
  await user.click(ui.getByRole('button', { name: 'Apply' }));
  await closed();
  // A new title and another order ask for the same data.
  ({ ui } = await open(user));
  await user.click(row(screen.getByRole('dialog'), 'code').getByRole('button', { name: /^Code/ }));
  await user.type(ui.getByRole('textbox', { name: 'Column header' }), '!');
  await user.click(ui.getByRole('button', { name: 'Apply' }));
  await closed();
  expect(headers()[0]).toBe('Code!');
  expect(items).toHaveBeenCalledTimes(1);
  // Another column, and a filter that is turned off while it filters: one read with both.
  await user.type(screen.getByRole('textbox', { name: 'Zone' }), 'north{Enter}');
  await waitFor(() => expect(items).toHaveBeenCalledTimes(2));
  expect(items.mock.lastCall![0].search?.filters).toMatchObject({ zone: 'north' });
  ({ ui } = await open(user));
  await user.click(ui.getByRole('checkbox', { name: 'Display: Note' }));
  await user.click(ui.getByRole('tab', { name: 'Filter' }));
  await user.click(ui.getByRole('switch', { name: 'Zone' }));
  await user.click(ui.getByRole('button', { name: 'Apply' }));
  await closed();
  await waitFor(() => expect(items).toHaveBeenCalledTimes(3));
  const last = items.mock.lastCall![0];
  expect(last.search?.filters).not.toMatchObject({ zone: 'north' });
  expect(last.visibledColumns?.map(({ field }) => field)).toEqual(['code', 'name', 'price', 'note']);
  await act(() => new Promise((done) => setTimeout(done, 20)));
  expect(items).toHaveBeenCalledTimes(3);
});

it('offers the filter forms and fields, and stores only what differs from the option', async () => {
  const { option } = server();
  const { user, unmount } = setup(option);
  await screen.findByText('Desk');
  let { ui } = await open(user);
  await user.click(ui.getByRole('tab', { name: 'Filter' }));
  expect(ui.getByRole('radio', { name: 'Search bar' })).toBeChecked();
  expect(ui.getAllByRole('switch').map((item) => item.getAttribute('aria-checked'))).toEqual([
    'true',
    'false',
    'true',
  ]);
  expect(ui.getByRole('switch', { name: 'Shop' })).toBeDisabled();
  expect(ui.queryByRole('switch', { name: 'Secret' })).toBeNull();
  await user.click(ui.getByRole('switch', { name: 'Day' }));
  await user.click(ui.getByRole('radio', { name: 'Filter bar' }));
  expect(ui.queryByRole('switch')).toBeNull();
  await user.click(ui.getByRole('button', { name: 'Apply' }));
  await closed();
  expect(screen.getByRole('combobox', { name: 'Search or add a filter…' })).toBeInTheDocument();
  expect(dot()).toBeInTheDocument();
  unmount();
  setup(option);
  await screen.findByText('Desk');
  expect(screen.getByRole('combobox', { name: 'Search or add a filter…' })).toBeInTheDocument();
  ({ ui } = await open(user));
  await user.click(ui.getByRole('tab', { name: 'Filter' }));
  await user.click(ui.getByRole('radio', { name: 'Search bar' }));
  expect(ui.getByRole('switch', { name: 'Day' })).toBeChecked();
  await user.click(ui.getByRole('switch', { name: 'Day' }));
  await user.click(ui.getByRole('button', { name: 'Apply' }));
  await closed();
  expect(dot()).toBeNull();
  expect(screen.getByRole('textbox', { name: 'Zone' })).toBeInTheDocument();
  expect(screen.queryByRole('textbox', { name: 'Day' })).toBeNull();
});

it('keeps the search bar while a required filter cannot go on the filter bar', async () => {
  const { option } = server({
    filter: {
      ...zones,
      search: {
        filters: [
          {
            field: 'own',
            title: 'Own',
            type: 'custom',
            required: true,
            default: 1,
            templateRef: () => <b>own</b>,
          } as never,
        ],
      },
    },
  });
  const { user, change } = setup(option);
  await screen.findByText('Desk');
  const { ui } = await open(user);
  await user.click(ui.getByRole('tab', { name: 'Filter' }));
  const bar = ui.getByRole('radio', { name: 'Filter bar' });
  expect(bar).toBeDisabled();
  expect(bar).toHaveAccessibleDescription(/Own/);
  await user.keyboard('{Escape}');
  await closed();
  // The application decides alone, and there is nothing else to set up.
  change({ ...base, filter: { modeSelectable: false } });
  await screen.findByText('Desk');
  await user.click(settings());
  await screen.findByRole('dialog', { name: 'Table setup' }, slow);
  expect(screen.queryByRole('tab')).toBeNull();
});
