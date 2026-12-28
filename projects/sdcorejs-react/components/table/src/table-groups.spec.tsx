import '@testing-library/jest-dom/vitest';
import { createRef } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdTable } from './table.component.js';
import type { SdTableGroupDefContext, SdTableOption, SdTableRef } from '../index.js';

type Order = { id: number; city: string; channel?: string; price?: number | string | null; day?: string };
const orders: Order[] = [
  { id: 1, city: 'hn', channel: 'Online', price: 10, day: '2026-01-05' },
  { id: 2, city: 'hue', channel: 'Shop', price: 20, day: '2026-03-01' },
  { id: 3, city: 'hn', channel: 'Online', price: 5, day: '2025-12-31' },
  { id: 4, city: 'hue', price: null },
];
const cities = [
  { code: 'hn', name: 'Hanoi' },
  { code: 'hue', name: 'Hue' },
];
const columns: SdTableOption<Order>['columns'] = [
  { field: 'id', type: 'number', title: 'No.' },
  {
    field: 'city',
    type: 'values',
    title: 'City',
    option: { items: cities, valueField: 'code', displayField: 'name' },
  },
  { field: 'price', type: 'number', title: 'Price' },
];
function show(option: Partial<SdTableOption<Order>>, items = orders) {
  const ref = createRef<SdTableRef<Order>>();
  const full = {
    type: 'local',
    rowKey: 'id',
    columns,
    items: () => items,
    ...option,
  } as SdTableOption<Order>;
  const view = render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdTable option={full} ref={ref} autoId="orders" />
    </SdCoreProvider>,
  );
  return { ref, ...view };
}
const lines = () =>
  [...document.querySelectorAll('.ant-table-tbody > tr.ant-table-row')].map((row) =>
    [...row.querySelectorAll('td')].map((cell) => cell.textContent).join('|'),
  );
const summary = () =>
  within(screen.getByRole('row', { name: 'Summary' }))
    .getAllByRole('cell')
    .map((cell) => cell.textContent);
afterEach(() => vi.restoreAllMocks());

describe('row groups', () => {
  it('puts rows with the same values under a heading, with a checkbox and a button', async () => {
    const onSelectAll = vi.fn();
    const { ref } = show({
      group: { fields: ['city', 'channel'], collapsible: true },
      selector: { visible: true, onSelectAll, disabled: (item) => item?.id === 4 },
      index: { enabled: true },
      aggregate: { group: true },
      columns: [...columns.slice(0, 2), { ...columns[2]!, aggregate: 'SUM' } as (typeof columns)[number]],
    });
    await screen.findByText('Hanoi, Online');
    expect(lines()).toEqual([
      'Hanoi, Online (2)',
      '|1|1|Hanoi|10',
      '|2|3|Hanoi|5',
      '||||15',
      'Hue, Shop (1)',
      '|3|2|Hue|20',
      '||||20',
      'Hue (1)',
      '|4|4|Hue|--',
      '||||0',
    ]);
    expect(document.querySelector('.sd-table__group-cell')).toHaveAttribute('colspan', '5');
    expect(screen.getByRole('checkbox', { name: 'Select group Hue' })).toBeDisabled();
    const check = screen.getByRole('checkbox', { name: 'Select group Hanoi, Online' });
    fireEvent.click(check);
    expect(onSelectAll.mock.lastCall![0].map((item: Order) => item.id)).toEqual([1, 3]);
    expect(check).toBeChecked();
    fireEvent.click(screen.getAllByRole('button', { name: /^Toggle group/ })[0]!);
    expect(lines().slice(0, 2)).toEqual(['Hanoi, Online (2)', 'Hue, Shop (1)']);
    expect(ref.current!.selectedItems).toHaveLength(2);
    expect(summary()).toEqual(['', '', '', '', '35']);
  });
  it('starts closed, renders an own heading and can leave out the checkbox', async () => {
    const heading = vi.fn((context: SdTableGroupDefContext<Order>) => (
      <>
        <b>{String(context.values.city)}</b>
        <button onClick={context.toggleExpand}>{context.isExpanded ? 'less' : 'more'}</button>
        <button onClick={context.toggleSelect}>
          {context.isSelected ? 'all' : context.indeterminate ? 'some' : 'none'} of {context.data.length}
        </button>
      </>
    ));
    show({
      group: {
        fields: ['city'],
        collapsible: true,
        defaultCollapsed: true,
        selectable: (rows) => rows[0]!.city === 'hn',
        templateRef: heading,
      },
      selector: { visible: true },
    });
    await screen.findByText('hn');
    expect(lines()).toHaveLength(2);
    expect(screen.getAllByRole('checkbox', { name: /group/ })).toHaveLength(1);
    fireEvent.click(screen.getAllByText('more')[0]!);
    fireEvent.click(screen.getAllByRole('checkbox', { name: /^Select Row/ })[0]!);
    fireEvent.click(screen.getByText(/^some of 2/));
    expect(screen.getByText(/^all of 2/)).toBeInTheDocument();
  });
  it('leaves the groups out of a tree', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    show({ group: { fields: ['city'] }, tree: { loadType: 'static' } });
    await screen.findAllByText('Hanoi');
    expect(lines()).toHaveLength(4);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('totals', () => {
  type Column = SdTableOption<Order>['columns'][number];
  const totals = (scope?: 'page' | 'filtered'): Partial<SdTableOption<Order>> => ({
    paginate: { pageSize: 2, pages: [2] },
    aggregate: { scope },
    columns: [
      { field: 'id', type: 'number', title: 'Count', aggregate: 'COUNT' },
      { field: 'price', type: 'number', title: 'Average', aggregate: 'AVERAGE' },
      { field: 'day', type: 'date', title: 'Last day', aggregate: 'MAX' },
      { field: 'city', type: 'string', title: 'City', aggregate: (items) => items.length + ' rows' },
    ],
  });
  it('follows the page, or every row that passes the filter', async () => {
    const { unmount } = show(totals());
    await screen.findByRole('row', { name: 'Summary' });
    expect(summary()).toEqual(['2', '15', '01/03/2026', '2 rows']);
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(summary()).toEqual(['2', '5', '31/12/2025', '2 rows']);
    unmount();
    const { ref } = show({ ...totals('filtered'), filter: {} });
    await screen.findByRole('row', { name: 'Summary' });
    expect(summary()).toEqual(['4', '11.67', '01/03/2026', '4 rows']);
    act(() => ref.current!.setFilter({ columnFilter: { city: 'hn' } }));
    await waitFor(() => expect(summary()).toEqual(['2', '7.5', '05/01/2026', '2 rows']));
  });
  it('counts values, not blanks, and renders an own result', async () => {
    const render = vi.fn(({ value, items, kind }) => <i>{`${kind} ${String(value)} of ${items.length}`}</i>);
    const data: Order[] = [
      { id: 1, city: ' ', price: '2.5' },
      { id: 2, city: 'x', price: 'abc' },
      { id: 3, city: 'y', price: Infinity },
    ];
    show(
      {
        columns: [
          {
            field: 'city',
            type: 'string',
            title: 'City',
            aggregate: { calculate: 'COUNT', templateRef: render },
          },
          { field: 'price', type: 'number', title: 'Price', aggregate: 'MIN' },
          { field: 'channel', type: 'string', title: 'Channel', aggregate: { templateRef: () => 'Total' } },
        ],
      },
      data,
    );
    await screen.findByText('total 2 of 3');
    expect(summary()).toEqual(['total 2 of 3', '2.5', 'Total']);
  });
  it('reports a wrong operation and a scope a server table cannot answer', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { unmount } = show({
      columns: [{ field: 'city', type: 'string', title: 'City', aggregate: 'SUM' } as unknown as Column],
    });
    await screen.findByRole('row', { name: 'Summary' });
    expect(summary()).toEqual(['--']);
    // The report follows the drawing, so on a busy computer it can come a moment later.
    await waitFor(() => expect(error).toHaveBeenCalled());
    expect(String(error.mock.calls[0]![0])).toContain('SUM');
    unmount();
    error.mockClear();
    show({
      ...totals('filtered'),
      type: 'server',
      items: async () => ({ items: orders.slice(0, 2), total: 4 }),
    } as unknown as SdTableOption<Order>);
    await screen.findByRole('row', { name: 'Summary' });
    expect(summary()).toEqual(['--', '--', '--', '2 rows']);
    await waitFor(() => expect(error).toHaveBeenCalled());
    expect(String(error.mock.calls[0]![0])).toContain('filtered');
  });
});
