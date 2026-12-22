import '@testing-library/jest-dom/vitest';
import { StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfigProvider } from 'antd';
import { beforeEach, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdServicesProvider } from '../../../services/provider.js';
import { SdTable } from './table.component.js';
import type { SdTableColumn, SdTableColumnNormal, SdTableFilterRequest, SdTableOption } from '../index.js';

type Row = { id: number; name: string; state: string; price: number; amount: number };
const rows: Row[] = [
  { id: 1, name: 'Desk', state: 'new', price: 250, amount: 2 },
  { id: 2, name: 'Lamp', state: 'old', price: 40, amount: 9 },
  { id: 3, name: 'Chair', state: 'new', price: 90, amount: 4 },
];
const name: SdTableColumnNormal<Row> = { field: 'name', type: 'string', title: 'Name', sortable: true };
const group: SdTableColumn<Row> = {
  type: 'children',
  field: 'value',
  title: 'Value',
  children: [
    { field: 'price', type: 'number', title: 'Price', sortable: true },
    {
      field: 'state',
      type: 'values',
      title: 'State',
      option: {
        items: async () => [
          { id: 'new', label: 'Brand new' },
          { id: 'old', label: 'Used' },
        ],
        valueField: 'id',
        displayField: 'label',
      },
    },
  ],
};
const base: SdTableOption<Row> = {
  type: 'local',
  rowKey: 'id',
  items: () => rows,
  sort: { enable: true },
  filter: { hideInlineFilter: true },
  columns: [name],
  mobile: { rowLabel: (row) => row.name },
};
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
function setup(option: SdTableOption<Row>, services = false) {
  const table = <SdTable option={option} autoId="goods" />;
  const view = render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <SdCoreProvider configuration={{ language: 'en' }}>
        {services ? <SdServicesProvider>{table}</SdServicesProvider> : table}
      </SdCoreProvider>
    </ConfigProvider>,
  );
  return { user: userEvent.setup(), ...view };
}
const headers = () => screen.getAllByRole('columnheader').map((cell) => cell.textContent);
const dataRows = () => [...document.querySelectorAll<HTMLElement>('tbody tr[data-row-key]')];
const cells = (index: number) =>
  within(dataRows()[index]!)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);
const byId = (id: string) => document.querySelector<HTMLElement>(`[data-autoid="${id}"]`);

it('draws grouped columns in two header rows and sorts and filters their children', async () => {
  const { user } = setup({ ...base, columns: [name, group], filter: {} });
  await screen.findAllByText('Brand new');
  const [top, below] = screen.getAllByRole('row');
  const titles = (row: HTMLElement) =>
    within(row)
      .getAllByRole('columnheader')
      .map((cell) => cell.textContent);
  expect(titles(top!)).toEqual(['Name', 'Value']);
  expect(within(top!).getByRole('columnheader', { name: 'Value' })).toHaveAttribute('colspan', '2');
  expect(titles(below!)).toEqual(['Price', 'State']);
  expect(cells(0)).toEqual(['Desk', '250', 'Brand new']);
  await user.click(screen.getByText('Price'));
  expect(cells(0)[0]).toBe('Lamp');
  await user.type(screen.getByRole('textbox', { name: 'Filter by Price' }), '90{Enter}');
  await waitFor(() => expect(dataRows()).toHaveLength(1));
  expect(cells(0)[0]).toBe('Chair');
});

it('sends the default and the typed filter of a column in a group', async () => {
  const items = vi.fn(async (request: SdTableFilterRequest<Row>, paging: object) => {
    void [request, paging];
    return { items: rows, total: 3 };
  });
  const children = [
    { field: 'price' as const, type: 'number' as const, title: 'Price', filter: { default: 40 } },
  ];
  const option: SdTableOption<Row> = {
    ...base,
    type: 'server',
    items,
    filter: {},
    columns: [name, { type: 'children', field: 'value', title: 'Value', children }],
  };
  const { user } = setup(option);
  await screen.findByText('Desk');
  expect(items.mock.lastCall![0].rawColumnFilter).toEqual({ price: 40 });
  expect(items.mock.lastCall![0].visibledColumns?.map(({ field }) => field)).toEqual(['name', 'price']);
  expect(JSON.stringify(items.mock.lastCall![1])).toContain('"price"');
  const field = screen.getByRole('textbox', { name: 'Filter by Price' });
  await user.clear(field);
  await user.type(field, '90{Enter}');
  await waitFor(() => expect(items).toHaveBeenCalledTimes(2));
  expect(items.mock.lastCall![0].rawColumnFilter).toEqual({ price: 90 });
});

it('numbers the rows over the pages and puts every kind of column in its place', async () => {
  const { user } = setup({
    ...base,
    paginate: { pageSize: 2 },
    selector: { visible: true },
    index: { enabled: true, title: 'No.' },
    filler: { enabled: true },
    expand: { templateRef: ({ item }) => item.name },
    commands: [{ title: 'Edit', click: vi.fn() }],
  });
  await screen.findByText('Desk');
  // The empty columns for the rest of the width and for the details have no header.
  expect(headers()).toEqual(['', 'No.', 'Name', 'Tools']);
  expect(document.querySelectorAll('thead td')).toHaveLength(2);
  expect(cells(1)).toEqual(['', '2', 'Lamp', '', '', 'Edit']);
  await user.click(screen.getByRole('button', { name: 'Next page' }));
  expect(cells(0).slice(0, 3)).toEqual(['', '3', 'Chair']);
});

it('puts the commands on the left when asked, with their groups, colors and icons', async () => {
  const edit = vi.fn();
  const remove = vi.fn();
  const { user } = setup({
    ...base,
    command: {
      align: 'left',
      commands: [
        { title: (item) => 'Edit ' + item.name, icon: 'edit', click: edit },
        {
          title: 'More',
          children: [
            { title: 'Print', icon: 'print', hidden: ({ id }) => id !== 1, click: vi.fn() },
            { title: 'Delete', color: 'error', disabled: ({ id }) => id === 2, click: remove },
          ],
        },
        { title: 'None', children: [{ title: 'Never', hidden: true, click: vi.fn() }] },
      ],
    },
  });
  await screen.findByText('Desk');
  expect(headers()).toEqual(['Tools', 'Name']);
  await user.click(screen.getByRole('button', { name: 'Edit Lamp' }));
  expect(edit).toHaveBeenCalledWith(rows[1]);
  expect(screen.queryByRole('button', { name: 'None' })).toBeNull();
  const more = screen.getAllByRole('button', { name: /^More/ });
  expect(more).toHaveLength(3);
  await user.click(more[0]!);
  const items = (await screen.findAllByRole('menuitem')).map((item) => item.textContent);
  expect(items).toEqual(['Print', 'Delete']);
  await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
  expect(remove).toHaveBeenCalledWith(rows[0]);
  await user.click(more[1]!);
  await waitFor(() =>
    expect(screen.getAllByRole('menuitem', { name: 'Delete' }).at(-1)).toHaveAttribute(
      'aria-disabled',
      'true',
    ),
  );
  expect(byId('components-button-components-table-goods-command-1-0')).toBeInTheDocument();
});

it('shows a command when its asynchronous answer allows it, and never when the answer fails', async () => {
  let allow!: (hidden: boolean) => void;
  const hidden = vi.fn(({ id }: Row) =>
    id === 1
      ? new Promise<boolean>((done) => (allow = done))
      : id === 2
        ? Promise.reject(new Error('x'))
        : true,
  );
  setup({ ...base, commands: [{ title: 'Approve', hidden, click: vi.fn() }] });
  await screen.findByText('Desk');
  expect(screen.queryByText('Approve')).toBeNull();
  await act(async () => allow(false));
  expect(screen.getAllByText('Approve')).toHaveLength(1);
  expect(within(dataRows()[0]!).getByText('Approve')).toBeInTheDocument();
  // Each row was asked once.
  expect(hidden.mock.calls.filter(([row]) => row.id === 1)).toHaveLength(1);
});

it('opens the details of one row at a time, after the data has loaded', async () => {
  let load!: (value: string) => void;
  const onExpand = vi.fn(({ id }: Row) => (id === 1 ? new Promise((done) => (load = done)) : 'ready ' + id));
  const { user } = setup({
    ...base,
    expand: {
      onExpand,
      disabled: ({ id }) => id === 3,
      templateRef: ({ item, data }) => <p>{item.name + ': ' + data}</p>,
    },
  });
  await screen.findByText('Desk');
  const toggle = (row: string) => screen.getByRole('button', { name: 'Toggle details for ' + row });
  expect(toggle('Chair')).toBeDisabled();
  await user.click(toggle('Desk'));
  expect(toggle('Desk')).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByText(/^Desk:/)).toBeNull();
  await act(async () => load('two boxes'));
  expect(screen.getByText('Desk: two boxes')).toBeInTheDocument();
  expect(toggle('Desk')).toHaveAttribute('aria-expanded', 'true');
  await user.click(toggle('Lamp'));
  expect(screen.getByText('Lamp: ready 2')).toBeInTheDocument();
  expect(screen.queryByText(/^Desk:/)).toBeNull();
  await user.click(toggle('Lamp'));
  expect(screen.queryByText(/^Lamp:/)).toBeNull();
  // A second opening asks again.
  await user.click(toggle('Lamp'));
  expect(onExpand).toHaveBeenCalledTimes(3);
});

it('leaves the open rows alone when the details of an earlier server page arrive', async () => {
  let load!: (value: string) => void;
  const { user } = setup({
    ...base,
    type: 'server',
    items: async ({ pageNumber }) => ({ items: [rows[pageNumber]!], total: 2 }),
    paginate: { pageSize: 1, pages: [1] },
    expand: {
      onExpand: ({ id }) => (id === 1 ? new Promise((done) => (load = done)) : undefined),
      templateRef: ({ item }) => <p>{'About ' + item.name}</p>,
    },
  });
  await user.click(await screen.findByRole('button', { name: 'Toggle details for Desk' }));
  await user.click(screen.getByRole('button', { name: 'Next page' }));
  await user.click(await screen.findByRole('button', { name: 'Toggle details for Lamp' }));
  expect(screen.getByText('About Lamp')).toBeInTheDocument();
  await act(async () => load('late'));
  expect(screen.getByText('About Lamp')).toBeInTheDocument();
});

it('keeps several rows open with multiple, every row with always, and none after an error', async () => {
  const template = ({ item }: { item: Row }) => <p>{'About ' + item.name}</p>;
  const first = setup({ ...base, expand: { multiple: true, templateRef: template } });
  await screen.findByText('Desk');
  for (const button of screen.getAllByRole('button', { name: /^Toggle details/ }).slice(0, 2))
    await first.user.click(button);
  expect(screen.getAllByText(/^About/)).toHaveLength(2);
  // The rows stay open while the table sorts.
  await first.user.click(screen.getByText('Name'));
  expect(screen.getAllByText(/^About/)).toHaveLength(2);
  first.unmount();
  const second = setup({ ...base, expand: { always: true, templateRef: template } });
  await screen.findByText('Desk');
  expect(screen.getAllByText(/^About/)).toHaveLength(3);
  expect(screen.queryByRole('button', { name: /^Toggle details/ })).toBeNull();
  second.unmount();
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const { user } = setup(
    { ...base, expand: { onExpand: () => Promise.reject(new Error('secret')), templateRef: template } },
    true,
  );
  await screen.findByText('Desk');
  await user.click(screen.getByRole('button', { name: 'Toggle details for Desk' }));
  expect(await screen.findByText('An error occurred')).toBeInTheDocument();
  expect(screen.queryByText(/^About/)).toBeNull();
  expect(screen.queryByText(/secret/)).toBeNull();
  expect(log).toHaveBeenCalled();
});

it('resizes a column by its edge, inside its limits, and stores the width', async () => {
  const onResize = vi.fn();
  const option: SdTableOption<Row> = {
    ...base,
    key: 'sized',
    config: { resizable: true, onResize },
    columns: [
      { ...name, width: '100px', maxWidth: '180px' },
      { field: 'price', type: 'number', title: 'Price', width: '80px' },
      { field: 'amount', type: 'number', title: 'Amount', invisible: true, width: '60px' },
    ],
  };
  const { unmount } = setup(option);
  await screen.findByText('Desk');
  const root = byId('components-table-goods')!;
  const variable = () => root.style.getPropertyValue('--sd-table-column-0');
  expect(variable()).toBe('100px');
  const head = screen.getByRole('columnheader', { name: /Name/ });
  vi.spyOn(head, 'getBoundingClientRect').mockReturnValue({ width: 100 } as DOMRect);
  const edge = head.querySelector('.sd-table__resize')!;
  const drag = (to: number) => {
    fireEvent.pointerDown(edge, { button: 0, pointerId: 1, clientX: 100 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: to });
  };
  drag(130);
  expect(variable()).toBe('130px');
  expect(root).toHaveAttribute('data-resizing');
  expect(onResize).not.toHaveBeenCalled();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(variable()).toBe('100px');
  expect(root).not.toHaveAttribute('data-resizing');
  // A press without a move changes nothing, and does not sort.
  fireEvent.pointerDown(edge, { button: 0, pointerId: 1, clientX: 100 });
  fireEvent.pointerUp(window, { pointerId: 1, clientX: 100 });
  fireEvent.click(edge);
  expect(onResize).not.toHaveBeenCalled();
  expect(cells(0)[0]).toBe('Desk');
  drag(20);
  expect(variable()).toBe('40px');
  fireEvent.pointerMove(window, { pointerId: 1, clientX: 400 });
  fireEvent.pointerUp(window, { pointerId: 1, clientX: 400 });
  expect(onResize).toHaveBeenCalledTimes(1);
  expect(onResize).toHaveBeenCalledWith('name', '180px', { name: '180px', price: '80px' });
  expect(variable()).toBe('180px');
  unmount();
  setup(option);
  await screen.findByText('Desk');
  expect(byId('components-table-goods')!.style.getPropertyValue('--sd-table-column-0')).toBe('180px');
});

it('cuts long text on one line, with a hint or a button for the rest', async () => {
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(300);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
  const { user } = setup({
    ...base,
    items: () => [rows[0]!],
    columns: [
      { ...name, cell: { truncate: { enable: true } } },
      { field: 'state', type: 'string', title: 'State', cell: { truncate: { enable: true, type: 'more' } } },
    ],
  });
  const text = await screen.findByText('Desk');
  expect(text).toHaveClass('sd-table__cut');
  await user.hover(text);
  expect(await screen.findByRole('tooltip')).toHaveTextContent('Desk');
  const more = screen.getByRole('button', { name: 'Show more' });
  await user.click(more);
  expect(more).toHaveAttribute('aria-expanded', 'true');
  expect(more).toHaveTextContent('Show less');
  expect(screen.getByText('new')).not.toHaveClass('sd-table__cut');
});

it('keeps the setup of a table without a key for this browser session only', async () => {
  const option: SdTableOption<Row> = {
    ...base,
    config: { visible: true, resizable: true },
    columns: [{ ...name, width: '100px' }],
  };
  const first = setup(option);
  await screen.findByText('Desk');
  const head = screen.getByRole('columnheader', { name: /Name/ });
  vi.spyOn(head, 'getBoundingClientRect').mockReturnValue({ width: 100 } as DOMRect);
  fireEvent.pointerDown(head.querySelector('.sd-table__resize')!, { button: 0, pointerId: 1, clientX: 0 });
  fireEvent.pointerMove(window, { pointerId: 1, clientX: 50 });
  fireEvent.pointerUp(window, { pointerId: 1, clientX: 50 });
  expect(screen.getByText('Using custom settings')).toBeInTheDocument();
  expect(localStorage).toHaveLength(0);
  expect(sessionStorage).toHaveLength(1);
  first.unmount();
  setup(option);
  await screen.findByText('Desk');
  expect(screen.getByText('Using custom settings')).toBeInTheDocument();
});

it('works when the browser blocks storage, and reads once in StrictMode', async () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new DOMException('blocked', 'SecurityError');
  });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('blocked', 'SecurityError');
  });
  const items = vi.fn(async () => ({ items: rows, total: 3 }));
  render(
    <StrictMode>
      <SdCoreProvider configuration={{ language: 'en' }}>
        <SdTable
          option={{
            ...base,
            type: 'server',
            items,
            key: 'x',
            config: { visible: true },
            filter: { key: 'x', cacheable: true, hideInlineFilter: true },
          }}
        />
      </SdCoreProvider>
    </StrictMode>,
  );
  expect(await screen.findByText('Desk')).toBeInTheDocument();
  expect(items).toHaveBeenCalledTimes(1);
});
