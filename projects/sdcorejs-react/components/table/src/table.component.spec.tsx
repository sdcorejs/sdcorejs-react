import '@testing-library/jest-dom/vitest';
import { createRef, StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SdCoreProvider, type ISdCoreConfiguration } from '../../../core/index.js';
import { SdTable } from './table.component.js';
import type { SdTableColumnNormal, SdTableOption, SdReadState, SdTableRef } from '../index.js';

type Row = { id: number; name: string };
const rows = [
  { id: 0, name: 'Zed' },
  { id: 1, name: 'Ana' },
  { id: 2, name: 'Mia' },
];
const columns: SdTableColumnNormal<Row>[] = [
  { field: 'name', type: 'string', title: 'Name', sortable: true },
];
const en = { language: 'en' } as const;
it('applies keyboard sorting, paging, disabled selection, custom rendering and filtering without reloading local data', async () => {
  const items = vi.fn(() => rows);
  const onSelect = vi.fn(),
    onSelectAll = vi.fn(),
    click = vi.fn();
  const option: SdTableOption<Row> = {
    type: 'local',
    items,
    columns: [
      {
        ...columns[0]!,
        title: { title: 'Name', templateRef: () => 'Customer' },
        cell: { templateRef: ({ item }) => <strong>{item.name}</strong> },
      },
    ],
    rowKey: 'id',
    sort: { enable: true },
    paginate: { pageSize: 2 },
    selector: {
      visible: true,
      preserveSelection: true,
      disabled: (item) => item?.id === 1,
      onSelect,
      onSelectAll,
    },
    commands: [{ title: 'Edit', click }],
  };
  render(
    <SdCoreProvider configuration={en}>
      <SdTable option={option} />
    </SdCoreProvider>,
  );
  expect(await screen.findByText('Zed')).toHaveProperty('tagName', 'STRONG');
  fireEvent.click(screen.getAllByText('Edit')[0]!);
  expect(click).toHaveBeenCalledWith(rows[0]);
  expect(screen.getAllByRole('checkbox')[2]).toBeDisabled();
  fireEvent.click(screen.getByLabelText('Select this page'));
  expect(onSelectAll).toHaveBeenCalledWith([rows[0]]);
  expect(onSelect).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText('Next page'));
  fireEvent.click(screen.getAllByRole('checkbox')[1]!);
  expect(onSelect).toHaveBeenCalledWith(rows[2], [rows[0], rows[2]]);
  fireEvent.click(screen.getByText('Customer'));
  expect(screen.getByText('Ana')).toBeInTheDocument();
  expect(screen.queryByText('Zed')).toBeNull();
  // A text filter applies on Enter (or when the field is left), as in Angular.
  fireEvent.change(screen.getByLabelText('Filter by Name'), { target: { value: 'ze' } });
  expect(screen.queryByText('Zed')).toBeNull();
  fireEvent.keyUp(screen.getByLabelText('Filter by Name'), { key: 'Enter' });
  expect(await screen.findByText('Zed')).toBeInTheDocument();
  expect(items).toHaveBeenCalledTimes(1);
});
it('ignores stale failures and retries an isolated server request without exposing error text', async () => {
  const states: SdReadState[] = [];
  let rejectFirst!: (error: Error) => void;
  const first = new Promise<never>((_, reject) => {
    rejectFirst = reject;
  });
  const calls: string[] = [];
  const option: SdTableOption<Row> = {
    type: 'server',
    columns,
    items: async (request) => {
      calls.push(String(request.rawColumnFilter.name ?? ''));
      request.rawColumnFilter.name = 'mutated';
      if (calls.length === 1) return first;
      if (calls.length === 2) throw new Error('internal info');
      return { items: rows.slice(1, 2), total: 1 };
    },
  };
  render(
    <StrictMode>
      <SdCoreProvider configuration={en}>
        <SdTable option={option} onReadStateChange={(s) => states.push(s)} />
      </SdCoreProvider>
    </StrictMode>,
  );
  await waitFor(() => expect(calls).toEqual(['']));
  fireEvent.change(screen.getByLabelText('Filter by Name'), { target: { value: 'An' } });
  fireEvent.keyUp(screen.getByLabelText('Filter by Name'), { key: 'Enter' });
  expect(await screen.findByRole('alert')).not.toHaveTextContent('internal info');
  fireEvent.click(screen.getByText('Retry'));
  await screen.findByText('Ana');
  await act(async () => rejectFirst(new Error('old')));
  expect(calls).toEqual(['', 'An', 'An']);
  expect(states.map((s) => s.status)).toEqual(['loading', 'loading', 'error', 'loading', 'ready']);
  expect(screen.queryByRole('alert')).toBeNull();
});
it('changes the selection from code without an event', async () => {
  const onSelect = vi.fn();
  const onSelectAll = vi.fn();
  const ref = createRef<SdTableRef<Row>>();
  const view = (selector: SdTableOption<Row>['selector']) => {
    const option: SdTableOption<Row> = { type: 'local', items: () => rows, columns, rowKey: 'id', selector };
    return (
      <SdCoreProvider configuration={en}>
        <SdTable ref={ref} option={option} />
      </SdCoreProvider>
    );
  };
  const { rerender } = render(view({ visible: true, onSelect, onSelectAll }));
  await screen.findByText('Zed');
  // Two calls one after the other, and a copy of a row: the key tells which one it is.
  act(() => {
    ref.current!.select([rows[0]!, { ...rows[1]! }, { id: 9, name: 'Not here' }], true);
    ref.current!.select([rows[2]!], true);
  });
  expect(ref.current!.selectedItems.map((row) => row.id)).toEqual([0, 1, 2]);
  expect(screen.getByLabelText('Select this page')).toBeChecked();
  act(() => ref.current!.select([{ id: 1, name: 'Renamed' }], false));
  expect(ref.current!.selectedItems.map((row) => row.id)).toEqual([0, 2]);
  expect(onSelect).not.toHaveBeenCalled();
  expect(onSelectAll).not.toHaveBeenCalled();
  rerender(view({ visible: true, single: true }));
  await waitFor(() => expect(ref.current!.selectedItems).toEqual([]));
  act(() => ref.current!.select(rows, true));
  expect(ref.current!.selectedItems).toEqual([rows[2]]);
});

const many = Array.from({ length: 12 }, (_, id) => ({ id, name: 'Row ' + id }));
const english = (option: SdTableOption<Row>) => (
  <SdCoreProvider configuration={en}>
    <SdTable option={option} />
  </SdCoreProvider>
);
it('puts the selection bar under the rows, so that the first tick does not move them', async () => {
  const { container } = render(
    english({
      type: 'local',
      items: () => many,
      columns,
      rowKey: 'id',
      paginate: { pageSize: 5 },
      selector: { visible: true, actions: [{ title: 'Approve', click: vi.fn() }] },
    }),
  );
  await screen.findByText('Row 0');
  fireEvent.click(screen.getAllByRole('checkbox')[1]!);
  const bar = container.querySelector('.sd-table__bulk')!;
  expect(bar.previousElementSibling).toHaveClass('sd-table__scroll');
  expect(bar.nextElementSibling).toHaveClass('sd-table__pager');
});
it('keeps the range and the way back after a larger page took every row', async () => {
  const { container } = render(
    english({
      type: 'local',
      items: () => many,
      columns,
      rowKey: 'id',
      paginate: { pageSize: 5, pages: [5, 50] },
    }),
  );
  await screen.findByText('Row 0');
  const range = () => container.querySelector('.sd-table__range');
  expect(range()).toHaveTextContent('1–5 / 12');
  const size = screen.getByRole('combobox');
  act(() => size.focus());
  fireEvent.change(size, { target: { value: '50' } });
  expect(range()).toHaveTextContent('1–12 / 12');
  expect(size).toBeInTheDocument();
  expect(size).toHaveFocus();
  expect(screen.queryByLabelText('Next page')).toBeNull();
  fireEvent.change(size, { target: { value: '5' } });
  expect(range()).toHaveTextContent('1–5 / 12');
});
it('tells how many rows there are on a single page, and nothing without rows', async () => {
  const option = (items: Row[]): SdTableOption<Row> => ({
    type: 'local',
    items: () => items,
    columns,
    rowKey: 'id',
  });
  const { container, rerender } = render(english(option(rows)));
  await screen.findByText('Zed');
  expect(container.querySelector('.sd-table__range')).toHaveTextContent('1–3 / 3');
  expect(screen.queryByRole('combobox')).toBeNull();
  rerender(english(option([])));
  await waitFor(() => expect(screen.queryByText('Zed')).toBeNull());
  expect(container.querySelector('.sd-table__range')).toBeNull();
});
it('starts another page, sort or filter at its first row and keeps the place on a reload', async () => {
  const table = createRef<SdTableRef<Row>>();
  const option: SdTableOption<Row> = {
    type: 'server',
    items: async (_, { pageNumber = 0, pageSize = 5 }) => ({
      items: many.slice(pageNumber * pageSize, (pageNumber + 1) * pageSize),
      total: many.length,
    }),
    columns,
    rowKey: 'id',
    sort: { enable: true },
    paginate: { pageSize: 5 },
    style: { maxHeight: '200px' },
  };
  const { container } = render(
    <SdCoreProvider configuration={en}>
      <SdTable ref={table} option={option} />
    </SdCoreProvider>,
  );
  await screen.findByText('Row 0');
  const area = container.querySelector('.ant-table-content')!;
  area.scrollTop = 80;
  fireEvent.click(screen.getByLabelText('Next page'));
  await screen.findByText('Row 5');
  await waitFor(() => expect(area.scrollTop).toBe(0));
  area.scrollTop = 80;
  act(() => table.current?.reload());
  await waitFor(() => expect(container.querySelector('[aria-busy="true"]')).toBeNull());
  expect(area.scrollTop).toBe(80);
  fireEvent.click(screen.getByRole('button', { name: /Name/ }));
  await waitFor(() => expect(area.scrollTop).toBe(0));
});
it('writes numbers in the format of the configuration, as the number field does, in every language', async () => {
  type Sale = { id: number; total: number };
  const option: SdTableOption<Sale> = {
    type: 'local',
    items: () => [
      { id: 1, total: 22100000.5 },
      { id: 2, total: 1000 },
    ],
    columns: [{ field: 'total', type: 'number', title: 'Total', aggregate: 'SUM' }],
    rowKey: 'id',
  };
  const view = (configuration: ISdCoreConfiguration) => (
    <SdCoreProvider configuration={configuration}>
      <SdTable option={option} />
    </SdCoreProvider>
  );
  const { rerender } = render(view({ language: 'vi' }));
  expect(await screen.findByText('22,100,000.5')).toBeInTheDocument();
  rerender(view({ language: 'en', format: { number: '1.234.567,89' } }));
  expect(await screen.findByText('22.100.000,5')).toBeInTheDocument();
  expect(screen.getByText('1.000')).toBeInTheDocument();
});
it('goes to the last page that is left when the rows of the last one are gone', async () => {
  const ref = createRef<SdTableRef<Row>>();
  let left = rows;
  const option: SdTableOption<Row> = {
    type: 'local',
    items: () => left,
    columns,
    rowKey: 'id',
    paginate: { pageSize: 1 },
  };
  const { unmount } = render(
    <SdCoreProvider configuration={en}>
      <SdTable ref={ref} option={option} />
    </SdCoreProvider>,
  );
  await screen.findByText('Zed');
  fireEvent.click(screen.getByLabelText('Next page'));
  fireEvent.click(screen.getByLabelText('Next page'));
  expect(await screen.findByText('Mia')).toBeInTheDocument();
  left = rows.slice(0, 2);
  act(() => void ref.current!.reload());
  expect(await screen.findByText('Ana')).toBeInTheDocument();
  unmount();

  left = rows;
  const pages: number[] = [];
  const server: SdTableOption<Row> = {
    type: 'server',
    items: async (request) => {
      pages.push(request.pageNumber);
      return { items: left.slice(request.pageNumber, request.pageNumber + 1), total: left.length };
    },
    columns,
    rowKey: 'id',
    paginate: { pageSize: 1 },
  };
  render(
    <SdCoreProvider configuration={en}>
      <SdTable ref={ref} option={server} />
    </SdCoreProvider>,
  );
  await screen.findByText('Zed');
  fireEvent.click(screen.getByLabelText('Next page'));
  await screen.findByText('Ana');
  fireEvent.click(screen.getByLabelText('Next page'));
  await screen.findByText('Mia');
  left = rows.slice(0, 1);
  act(() => void ref.current!.reload());
  expect(await screen.findByText('Zed')).toBeInTheDocument();
  expect(pages).toEqual([0, 1, 2, 2, 0]);
});
it.each(['aria-label', 'ariaLabel'])('names the table with %s', async (name) => {
  render(<SdTable option={{ type: 'local', items: () => rows, columns }} {...{ [name]: 'Customers' }} />);
  expect(await screen.findByRole('table', { name: 'Customers' })).toBeInTheDocument();
});
it.each([
  ['vi', '1.001–1.003 / 12.345.678', '2 / 12.346'],
  ['en', '1,001–1,003 / 12,345,678', '2 / 12,346'],
] as const)('writes the range and the total as %s does', async (language, range, page) => {
  const { container } = render(
    <SdCoreProvider configuration={{ language }}>
      <SdTable
        option={{
          type: 'server',
          items: () => Promise.resolve({ items: rows, total: 12345678 }),
          columns,
          rowKey: 'id',
          paginate: { pageSize: 1000, showFirstLastButtons: true },
        }}
      />
    </SdCoreProvider>,
  );
  await screen.findByText('Zed');
  fireEvent.click(screen.getByRole('button', { name: /^(Trang sau|Next page)$/ }));
  await waitFor(() => expect(container.querySelector('.sd-table__range')).toHaveTextContent(range));
  expect(container.querySelector('.sd-table__page')).toHaveTextContent(page);
});
