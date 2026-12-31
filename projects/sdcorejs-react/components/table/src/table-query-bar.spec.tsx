import '@testing-library/jest-dom/vitest';
import { createRef } from 'react';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdTable } from './table.component.js';
import type { PagingReq } from '@sdcorejs/utils/models';
import type { SdTableFilterRequest, SdTableOption, SdTableRef } from '../index.js';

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
  filter: { mode: 'query-bar', search: { containFields: ['name'], equalFields: ['code'] } },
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
const box = () => screen.getByRole('combobox', { name: 'Search or add a filter…' });

it('applies a keyword chip on Enter and clears it, with header icons instead of inline filters', async () => {
  const { user, ref } = setup(base);
  await screen.findByText('Chair');
  // The query bar replaces the filter row: the header has an icon per filterable column.
  expect(screen.getByRole('button', { name: 'Filter by Name' })).toBeInTheDocument();
  expect(screen.queryByRole('textbox', { name: 'Filter by Name' })).toBeNull();
  await user.type(box(), 'desk{Enter}');
  await waitFor(() => expect(names()).toEqual(['Desk', 'Desk lamp']));
  expect(screen.getByRole('button', { name: 'Edit keyword desk' })).toBeInTheDocument();
  expect(ref.current?.getFilterRequest().search).toEqual({ term: 'desk', filters: {} });
  // An equal field matches the whole code only.
  await user.click(screen.getByRole('button', { name: 'Clear search' }));
  await waitFor(() => expect(names()).toHaveLength(3));
  await user.type(box(), 'c-3{Enter}');
  await waitFor(() => expect(names()).toEqual(['Chair']));
});

it('opens the chip of a column from its header icon, inline for text and in a popover for a choice', async () => {
  const { user } = setup(base);
  await screen.findByText('Chair');
  await user.click(screen.getByRole('button', { name: 'Filter by Name' }));
  await user.type(await screen.findByRole('textbox', { name: 'Name' }), 'lamp{Enter}');
  await waitFor(() => expect(names()).toEqual(['Desk lamp']));
  await user.click(screen.getByRole('button', { name: 'Remove Name filter' }));
  await waitFor(() => expect(names()).toHaveLength(3));

  await user.click(screen.getByRole('button', { name: 'Filter by Status' }));
  const dialog = await screen.findByRole('dialog', { name: 'Filter by Status' });
  await user.click(within(dialog).getByRole('button', { name: 'Off' }));
  await user.click(within(dialog).getByRole('button', { name: 'Apply' }));
  await waitFor(() => expect(names()).toEqual(['Desk lamp']));
  // The icon shows that the column filters.
  expect(screen.getByRole('button', { name: 'Filter by Status' })).toHaveAttribute('data-active', 'true');
});

it('asks for a required search field instead of reading, then reads once it has a value', async () => {
  const onFilter = vi.fn();
  const items = vi.fn<
    (request: SdTableFilterRequest<Row>, paging: PagingReq<Row>) => Promise<{ items: Row[]; total: number }>
  >(async () => ({
    items: rows.filter((row) => row.name === 'Chair'),
    total: 1,
  }));
  const option: SdTableOption<Row> = {
    type: 'server',
    columns: base.columns,
    items,
    onFilter,
    filter: {
      search: { filters: [{ field: 'name', title: 'Product', type: 'string', required: true }] },
    },
  };
  const { user } = setup(option as SdTableOption<Row>);
  expect(await screen.findByText('Select Product to view data')).toBeInTheDocument();
  expect(items).not.toHaveBeenCalled();
  expect(onFilter).toHaveBeenLastCalledWith(
    expect.objectContaining({ search: { term: '', filters: { name: undefined } } }),
    {
      searchValid: false,
    },
  );
  await user.type(screen.getByRole('textbox', { name: 'Product' }), 'Chair{Enter}');
  expect(await screen.findByText('Chair')).toBeInTheDocument();
  expect(items).toHaveBeenCalledTimes(1);
  expect(items.mock.calls[0]?.[1].filters).toEqual([{ field: 'name', operator: 'CONTAIN', data: 'Chair' }]);
  expect(onFilter).toHaveBeenLastCalledWith(expect.anything(), { searchValid: true });
});

it('waits for Search with applyOn "search", and setFilter / clearFilter replace the values', async () => {
  const { user, ref } = setup({
    ...base,
    filter: { applyOn: 'search', search: { containFields: ['name'] } },
  });
  await screen.findByText('Chair');
  const keyword = screen.getByRole('textbox', { name: 'Search…' });
  await user.type(keyword, 'lamp');
  expect(names()).toHaveLength(3);
  await user.click(screen.getByRole('button', { name: 'Search' }));
  await waitFor(() => expect(names()).toEqual(['Desk lamp']));
  act(() => ref.current?.setFilter({ search: { term: 'chair' } }));
  await waitFor(() => expect(names()).toEqual(['Chair']));
  expect(keyword).toHaveValue('chair');
  act(() => ref.current?.clearFilter());
  await waitFor(() => expect(names()).toHaveLength(3));
  expect(keyword).toHaveValue('');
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
  await user.click(screen.getByRole('button', { name: 'Clear selection' }));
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
