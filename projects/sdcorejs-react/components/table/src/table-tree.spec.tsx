import '@testing-library/jest-dom/vitest';
import { createRef, StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdTable } from './table.component.js';
import type { SdTableOption, SdTableRef } from '../index.js';

type Part = { id: string; name: string; qty?: number; children?: Part[] };
const parts: Part[] = [
  {
    id: 'pc',
    name: 'Computer',
    qty: 100,
    children: [
      { id: 'cpu', name: 'Processor', qty: 40 },
      { id: 'disk', name: 'Disk', qty: 60, children: [{ id: 'chip', name: 'Memory chip', qty: 5 }] },
    ],
  },
  { id: 'desk', name: 'Desk', qty: 7 },
];
const columns: SdTableOption<Part>['columns'] = [
  { field: 'name', type: 'string', title: 'Name', sortable: true },
  { field: 'qty', type: 'number', title: 'Quantity', sortable: true },
];
function show(option: Partial<SdTableOption<Part>>, items: Part[] = parts) {
  const ref = createRef<SdTableRef<Part>>();
  const full = { type: 'local', rowKey: 'id', columns, items: () => items, ...option } as SdTableOption<Part>;
  render(
    <StrictMode>
      <SdCoreProvider configuration={{ language: 'en' }}>
        <SdTable option={full} ref={ref} autoId="parts" />
      </SdCoreProvider>
    </StrictMode>,
  );
  return ref;
}
const lines = () =>
  [...document.querySelectorAll('.ant-table-tbody > tr.ant-table-row')].map((row) =>
    [...row.querySelectorAll('td')].map((cell) => cell.textContent).join('|'),
  );
const row = (text: string) => screen.getByText(text).closest('tr')!;
const toggle = (text: string) => within(row(text)).getByRole('button', { name: /^Toggle child rows/ });
afterEach(() => vi.restoreAllMocks());

describe('a static tree', () => {
  it('opens rows below rows with their numbers, and pages and sorts the roots only', async () => {
    show({
      tree: { loadType: 'static' },
      index: { enabled: true },
      sort: { enable: true },
      paginate: { pageSize: 1, pages: [1] },
    });
    await screen.findByText('Computer');
    expect(lines()).toEqual(['1|Computer|100']);
    expect(toggle('Computer')).toHaveAttribute('aria-expanded', 'false');
    expect(toggle('Computer')).toHaveAttribute('data-autoid', 'components-table-parts-tree-toggle-pc');
    fireEvent.click(toggle('Computer'));
    expect(lines()).toEqual(['1|Computer|100', '1.1|Processor|40', '1.2|Disk|60']);
    expect(within(row('Processor')).queryByRole('button')).toBeNull();
    fireEvent.click(toggle('Disk'));
    expect(lines()).toContain('1.2.1|Memory chip|5');
    expect(row('Memory chip')).toHaveAttribute('data-level', '2');
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(lines()).toEqual(['2|Desk|7']);
    fireEvent.click(screen.getByRole('button', { name: 'Quantity' }));
    fireEvent.click(screen.getByRole('button', { name: 'Quantity' }));
    // The rows the user opened stay open.
    expect(lines()).toHaveLength(4);
    fireEvent.click(toggle('Computer'));
    expect(lines()).toEqual(['1|Computer|100']);
  });
  it('opens the first levels, stops at maxDepth and shows a row in a circle once', async () => {
    const a: Part = { id: 'a', name: 'A' };
    const b: Part = { id: 'b', name: 'B', children: [a] };
    a.children = [b, { id: 'c', name: 'C', children: [{ id: 'd', name: 'D' }] }];
    show({ tree: { loadType: 'static', defaultExpanded: true, maxDepth: 1 } }, [a]);
    await screen.findByText('A');
    expect(lines()).toEqual(['A|--', 'B|--', 'C|--']);
    expect(within(row('C')).queryByRole('button')).toBeNull();
  });
  it('finds children, shows the way to them, and closes again without the filter', async () => {
    const ref = show({
      tree: { loadType: 'static', childrenKey: 'children' },
      filter: { search: { containFields: ['name'] } },
    });
    await screen.findByText('Computer');
    act(() => ref.current!.setFilter({ search: { term: 'chip' } }));
    await waitFor(() => expect(lines()).toEqual(['Computer|100', 'Disk|60', 'Memory chip|5']));
    fireEvent.click(toggle('Disk'));
    expect(lines()).toEqual(['Computer|100', 'Disk|60']);
    act(() => ref.current!.clearFilter());
    await waitFor(() => expect(lines()).toEqual(['Computer|100', 'Desk|7']));
  });
  it('selects the rows on screen, and keeps children selected while their parent is closed', async () => {
    const onSelectAll = vi.fn();
    const onSelect = vi.fn();
    const ref = show({
      tree: { loadType: 'static' },
      selector: { visible: true, onSelect, onSelectAll, defaultSelected: (item) => item.id === 'chip' },
    });
    await screen.findByText('Computer');
    expect(ref.current!.selectedItems.map((item) => item.id)).toEqual(['chip']);
    fireEvent.click(toggle('Computer'));
    fireEvent.click(within(row('Processor')).getByRole('checkbox'));
    expect(onSelect.mock.lastCall![1].map((item: Part) => item.id)).toEqual(['cpu', 'chip']);
    fireEvent.click(toggle('Computer'));
    fireEvent.click(screen.getByRole('checkbox', { name: /page/ }));
    expect(onSelectAll.mock.lastCall![0].map((item: Part) => item.id)).toEqual(['pc', 'cpu', 'chip', 'desk']);
  });
  it('totals the leaves, the roots or every row, with subtotals below open rows', async () => {
    const sum: SdTableOption<Part>['columns'] = [
      columns[0]!,
      { field: 'qty', type: 'number', title: 'Quantity', aggregate: 'SUM' },
    ];
    show({
      columns: sum,
      tree: { loadType: 'static', defaultExpanded: true },
      aggregate: { tree: { subtotal: true } },
    });
    await screen.findByText('Memory chip');
    expect(lines()).toEqual([
      'Computer|100',
      'Processor|40',
      'Disk|60',
      'Memory chip|5',
      '|5',
      '|45',
      'Desk|7',
    ]);
    expect(screen.getByRole('row', { name: 'Summary' })).toHaveTextContent(/^52$/);
  });
  it.each([
    ['roots', '107'],
    ['all', '212'],
  ] as const)('totals %s', async (items, total) => {
    show({
      columns: [{ field: 'qty', type: 'number', title: 'Quantity', aggregate: 'SUM' }],
      tree: { loadType: 'static' },
      aggregate: { tree: { items } },
    });
    expect(await screen.findByRole('row', { name: 'Summary' })).toHaveTextContent(total);
  });
});

describe('a lazy tree', () => {
  const roots: Part[] = [
    { id: 'pc', name: 'Computer' },
    { id: 'desk', name: 'Desk' },
    { id: 'box', name: 'Box', children: [{ id: 'nail', name: 'Nail', qty: 3 }] },
  ];
  it('reads children once, turns an empty row into a leaf and leaves the data alone', async () => {
    const read = vi.fn(async ({ id }: Part) =>
      id === 'pc' ? [{ id: 'cpu', name: 'Processor', qty: 40 }] : [],
    );
    const ref = show(
      {
        tree: { loadType: 'lazy', onExpandChildren: read, hasChildren: (item) => item.id !== 'cpu' },
        columns: [columns[0]!, { field: 'qty', type: 'number', title: 'Quantity', aggregate: 'SUM' }],
      },
      roots,
    );
    await screen.findByText('Computer');
    const total = () => screen.getByRole('row', { name: 'Summary' }).textContent;
    // The leaves are not known yet.
    expect(total()).toBe('--');
    fireEvent.click(toggle('Computer'));
    expect(toggle('Computer')).toBeDisabled();
    await screen.findByText('Processor');
    fireEvent.click(toggle('Computer'));
    fireEvent.click(toggle('Computer'));
    expect(read).toHaveBeenCalledTimes(1);
    expect(roots[0]!.children).toBeUndefined();
    fireEvent.click(toggle('Box'));
    expect(screen.getByText('Nail')).toBeInTheDocument();
    expect(read).toHaveBeenCalledTimes(1);
    fireEvent.click(toggle('Desk'));
    await waitFor(() => expect(within(row('Desk')).queryByRole('button')).toBeNull());
    fireEvent.click(toggle('Nail'));
    await waitFor(() => expect(total()).toBe('43'));
    act(() => ref.current!.reload());
    await waitFor(() => expect(screen.queryByText('Processor')).toBeNull());
    fireEvent.click(toggle('Computer'));
    await screen.findByText('Processor');
    expect(read).toHaveBeenCalledTimes(4);
  });
  it('stays closed and offers another try after a failure', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failure = new Error('offline');
    const read = vi.fn<(item: Part) => Promise<Part[]>>().mockRejectedValueOnce(failure);
    read.mockResolvedValue([{ id: 'cpu', name: 'Processor' }]);
    show({ tree: { loadType: 'lazy', onExpandChildren: read } }, roots);
    await screen.findByText('Computer');
    fireEvent.click(toggle('Computer'));
    await waitFor(() => expect(error).toHaveBeenCalledWith(failure));
    await waitFor(() => expect(toggle('Computer')).toBeEnabled());
    expect(toggle('Computer')).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle('Computer'));
    expect(await screen.findByText('Processor')).toBeInTheDocument();
  });
});
