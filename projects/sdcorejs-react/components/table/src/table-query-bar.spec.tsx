import '@testing-library/jest-dom/vitest';
import { createRef } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdTable } from './table.component.js';
import type { SdTableOption, SdTableRef } from '../index.js';

type Row = { id: number; code: string; name: string; price: number; active: boolean };
const rows: Row[] = [
  { id: 0, code: 'A-1', name: 'Desk', price: 250, active: true },
  { id: 1, code: 'B-2', name: 'Desk lamp', price: 40, active: false },
  { id: 2, code: 'C-3', name: 'Chair', price: 0, active: true },
];
const base: SdTableOption<Row> = {
  type: 'local',
  rowKey: 'id',
  items: () => rows,
  filter: { mode: 'query-bar', quickSearch: { containFields: ['name'], equalFields: ['code'] } },
  columns: [
    { field: 'name', type: 'string', title: 'Name', sortable: true },
    { field: 'price', type: 'number', title: 'Price' },
    {
      field: 'active',
      type: 'boolean',
      title: 'Status',
      option: { displayOnTrue: 'On', displayOnFalse: 'Off' },
    },
  ],
};
function setup(option: SdTableOption<Row>) {
  const ref = createRef<SdTableRef<Row>>();
  const view = render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdTable option={option} ref={ref} />
    </SdCoreProvider>,
  );
  return { ref, user: userEvent.setup(), ...view };
}
const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.textContent);
const add = () => screen.getByRole('button', { name: 'Add condition' });

it('adds, edits and removes conditions while the header keeps no inline filter', async () => {
  const changed = vi.fn();
  const option: SdTableOption<Row> = {
    ...base,
    columns: base.columns.map((column) =>
      column.field === 'name' ? { ...column, filter: { onChange: changed } } : column,
    ),
  };
  const { user, ref } = setup(option);
  await screen.findByText('Chair');
  expect(screen.queryByLabelText('Filter by Name')).toBeNull();

  await user.click(add());
  await user.click(await screen.findByRole('menuitem', { name: 'Name' }));
  const editor = screen.getByRole('dialog', { name: 'Filter by Name' });
  const input = within(editor).getByRole('textbox', { name: 'Name' });
  expect(input).toHaveFocus();
  await user.type(input, 'desk');
  expect(names()).toHaveLength(3);
  await user.keyboard('{Enter}');
  expect(names()).toEqual(['Desk', 'Desk lamp']);
  expect(changed).toHaveBeenCalledExactlyOnceWith('desk', option.columns[0], { name: 'desk' });
  const chip = screen.getByRole('button', { name: 'Name desk' });
  expect(chip).toHaveFocus();

  await user.click(chip);
  await user.clear(within(screen.getByRole('dialog')).getByRole('textbox'));
  await user.keyboard('lamp{Escape}');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(names()).toEqual(['Desk', 'Desk lamp']);
  expect(chip).toHaveFocus();

  await user.click(screen.getByRole('button', { name: 'Remove Name filter' }));
  expect(names()).toHaveLength(3);
  expect(add()).toHaveFocus();
  expect(ref.current?.getFilterRequest().rawColumnFilter).toEqual({});
});

it('applies a comparison and a boolean choice together, then clears every filter', async () => {
  const { user, ref } = setup(base);
  await screen.findByText('Chair');
  await user.click(add());
  await user.click(await screen.findByRole('menuitem', { name: 'Price' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Equal/ }));
  await user.click(await screen.findByRole('menuitem', { name: 'Greater than' }));
  await user.type(within(screen.getByRole('dialog', { name: 'Filter by Price' })).getByRole('textbox'), '0');
  await user.click(screen.getByRole('button', { name: 'Apply' }));
  expect(names()).toEqual(['Desk', 'Desk lamp']);
  expect(screen.getByRole('button', { name: 'Price greater than 0' })).toBeInTheDocument();
  await user.click(add());
  await user.click(await screen.findByRole('menuitem', { name: 'Status' }));
  await user.click(screen.getByRole('button', { name: 'Off' }));
  expect(names()).toEqual(['Desk lamp']);
  expect(ref.current?.getFilterRequest()).toMatchObject({
    rawColumnFilter: { price: 0, active: false },
    columnOperator: { price: 'GREATER_THAN' },
  });
  await user.click(screen.getByRole('button', { name: 'Clear all' }));
  expect(names()).toHaveLength(3);
  expect(screen.queryByRole('button', { name: /^Price/ })).toBeNull();
});

it('drops an abandoned condition that never had a value', async () => {
  const { user } = setup(base);
  await screen.findByText('Chair');
  await user.click(add());
  await user.click(await screen.findByRole('menuitem', { name: 'Price' }));
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('button', { name: /^Price/ })).toBeNull();
  expect(add()).toHaveFocus();
});

it('searches several local fields at once and reports an empty search', async () => {
  const { user, ref } = setup(base);
  await screen.findByText('Chair');
  const search = screen.getByRole('textbox', { name: 'Search…' });
  await user.type(search, 'DESK');
  expect(names()).toEqual(['Desk', 'Desk lamp']);
  await user.clear(search);
  await user.type(search, 'c-3');
  expect(names()).toEqual(['Chair']);
  await user.type(search, '3');
  expect(screen.getByText('No results found')).toBeInTheDocument();
  expect(ref.current?.getFilterRequest().quickSearch).toEqual({ term: 'c-33' });
  await user.click(screen.getByRole('button', { name: 'Clear search term' }));
  expect(names()).toHaveLength(3);
  expect(search).toHaveFocus();
});

it('sends a server keyword only on Enter or clear, as one OR filter', async () => {
  const items = vi.fn(async () => ({ items: rows, total: rows.length }));
  const { user } = setup({
    ...base,
    type: 'server',
    items,
    // Quick search also works with the inline header filters.
    filter: { quickSearch: { containFields: ['name'], equalFields: ['code'] } },
  });
  await screen.findByText('Chair');
  expect(screen.getByLabelText('Filter by Name')).toBeInTheDocument();
  await user.type(screen.getByRole('textbox', { name: 'Search…' }), 'desk');
  expect(items).toHaveBeenCalledTimes(1);
  await user.keyboard('{Enter}');
  await waitFor(() => expect(items).toHaveBeenCalledTimes(2));
  expect(items).toHaveBeenLastCalledWith(
    expect.objectContaining({ quickSearch: { term: 'desk' }, pageNumber: 0 }),
    expect.objectContaining({
      filters: [
        {
          operator: 'OR',
          data: [
            { field: 'name', operator: 'CONTAIN', data: 'desk' },
            { field: 'code', operator: 'EQUAL', data: 'desk' },
          ],
        },
      ],
    }),
  );
  await user.click(screen.getByRole('button', { name: /clear/i }));
  await waitFor(() => expect(items).toHaveBeenCalledTimes(3));
});

it('offers actions for the selected rows and clears the selection', async () => {
  const archive = vi.fn(),
    cleared = vi.fn();
  const { user, ref } = setup({
    ...base,
    selector: {
      visible: true,
      onSelectAll: cleared,
      message: (items) => items.length + ' products',
      actions: [
        { title: 'Archive', click: archive },
        { title: 'Delete', hidden: true, click: vi.fn() },
      ],
    },
  });
  await screen.findByText('Chair');
  expect(screen.queryByRole('button', { name: 'Archive' })).toBeNull();
  await user.click(screen.getAllByRole('checkbox')[2]!);
  expect(screen.getByText('1 products')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Archive' }));
  expect(archive).toHaveBeenCalledExactlyOnceWith([rows[1]]);
  await user.click(screen.getByRole('button', { name: 'Clear' }));
  expect(cleared).toHaveBeenLastCalledWith([]);
  expect(ref.current?.selectedItems).toEqual([]);
  expect(screen.queryByText('1 products')).toBeNull();
});

it('aligns numbers and their header to the right unless the column says otherwise', async () => {
  setup({
    ...base,
    columns: [...base.columns, { field: 'id', type: 'number', title: 'No.', align: 'left' }],
  });
  await screen.findByText('Chair');
  const style = (name: string) => screen.getByRole('columnheader', { name }).style.textAlign;
  expect(style('Price')).toBe('right');
  expect(style('No.')).toBe('left');
  expect(screen.getByRole('cell', { name: '250' })).toHaveStyle({ textAlign: 'right' });
});
