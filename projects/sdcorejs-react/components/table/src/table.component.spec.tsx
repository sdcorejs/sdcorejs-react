import '@testing-library/jest-dom/vitest';
import { createRef, StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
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
