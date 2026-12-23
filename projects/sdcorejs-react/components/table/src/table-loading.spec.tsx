import '@testing-library/jest-dom/vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdTable } from './table.component.js';
import { SD_TABLE_CONFIGURATION } from './table.configuration.js';
import { loadingSettings, skeletonRows } from './table-loading.js';
import type { SdTableOption, SdTableRef } from '../index.js';

type Row = { id: number; name: string; price: number };
const page = (first: number): Row[] => [
  { id: first, name: 'Item ' + first, price: first * 10 },
  { id: first + 1, name: 'Item ' + (first + 1), price: first * 10 + 10 },
];
let answers: ((value: { items: Row[]; total: number } | Error) => void)[] = [];
const items = vi.fn(
  () =>
    new Promise<{ items: Row[]; total: number }>((done, fail) =>
      answers.push((value) => (value instanceof Error ? fail(value) : done(value))),
    ),
);
const option: SdTableOption<Row> = {
  type: 'server',
  rowKey: 'id',
  items,
  paginate: { pageSize: 2, pages: [2, 4] },
  filter: { disabled: true },
  columns: [
    { field: 'name', type: 'string', title: 'Name' },
    { field: 'price', type: 'number', title: 'Price' },
  ],
};
beforeEach(() => {
  vi.useFakeTimers();
  answers = [];
  items.mockClear();
});
afterEach(() => vi.useRealTimers());
const wait = (time: number) => act(() => vi.advanceTimersByTimeAsync(time));
const answer = (value: { items: Row[]; total: number } | Error) =>
  act(async () => {
    // The table asks for its rows in an effect.
    await vi.advanceTimersByTimeAsync(0);
    answers.shift()!(value);
    await vi.advanceTimersByTimeAsync(0);
  });
const table = () => document.querySelector('.sd-table')!;
const bones = () =>
  document.querySelectorAll('.sd-table__row--skeleton, tr[aria-hidden="true"] .sd-table__bone');
const live = () => document.querySelector('.sd-table__live[role="status"]')!;
const view = (value: SdTableOption<Row>, ref?: { current: SdTableRef<Row> | null }) =>
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdTable option={value} ref={ref} autoId="goods" />
    </SdCoreProvider>,
  );

it('takes each setting from the first source with a sensible value', () => {
  expect(loadingSettings(undefined, null)).toEqual({
    skeleton: true,
    skeletonRows: undefined,
    showDelay: 300,
    minDuration: 400,
    dim: true,
  });
  expect(loadingSettings({ showDelay: -1, skeletonRows: 90 }, { showDelay: 50, dim: false })).toMatchObject({
    showDelay: 50,
    skeletonRows: 20,
    dim: false,
  });
  const settings = loadingSettings();
  expect([
    skeletonRows(settings, 10, false),
    skeletonRows(settings, 3, false),
    skeletonRows(settings, 50, true),
  ]).toEqual([5, 3, 20]);
});

it('draws a skeleton until the first rows are here, and tells both', async () => {
  view(option);
  await wait(0);
  expect(bones().length).toBeGreaterThan(0);
  expect(live()).toHaveTextContent('Loading table data');
  await answer({ items: page(1), total: 6 });
  expect(bones()).toHaveLength(0);
  expect(screen.getByText('Item 1')).toBeInTheDocument();
  expect(live()).toHaveTextContent('Loaded 2 rows');
});

it('shows the text of the state when the skeleton is off', async () => {
  view({ ...option, loading: { skeleton: false } });
  await wait(0);
  expect(bones()).toHaveLength(0);
  // The text is a status of its own, so the hidden one stays quiet.
  expect(live()).toBeEmptyDOMElement();
  expect(screen.getAllByRole('status').some((node) => /loading/i.test(node.textContent!))).toBe(true);
});

it('keeps the last rows while the next page is read, and shows a bar only when it takes long', async () => {
  view(option);
  await wait(0);
  await answer({ items: page(1), total: 6 });
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  await wait(200);
  expect(screen.getByText('Item 1')).toBeInTheDocument();
  expect(table()).not.toHaveAttribute('data-refreshing');
  // The range belongs to the rows on screen, the number to the page that was asked for.
  expect(table()).toHaveTextContent('1–2 / 6');
  await wait(150);
  expect(table()).toHaveAttribute('data-refreshing');
  expect(table()).toHaveAttribute('data-dim');
  await answer({ items: page(3), total: 6 });
  expect(screen.getByText('Item 3')).toBeInTheDocument();
  expect(table()).toHaveTextContent('3–4 / 6');
  // A bar that shows stays long enough to be seen.
  expect(table()).toHaveAttribute('data-refreshing');
  await wait(400);
  expect(table()).not.toHaveAttribute('data-refreshing');
});

it('leaves no old rows below an error', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  view(option);
  await wait(0);
  await answer({ items: page(1), total: 6 });
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  await answer(new Error('down'));
  expect(screen.queryByText('Item 1')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /try again|retry/i }));
  await answer({ items: page(3), total: 6 });
  expect(screen.getByText('Item 3')).toBeInTheDocument();
  vi.restoreAllMocks();
});

it('reads the settings of the configuration below the ones of the table', async () => {
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SD_TABLE_CONFIGURATION value={{ loading: { skeletonRows: 3, dim: false, showDelay: 0 } }}>
        <SdTable option={{ ...option, loading: { dim: true } }} />
      </SD_TABLE_CONFIGURATION>
    </SdCoreProvider>,
  );
  await wait(0);
  expect(document.querySelectorAll('tbody tr[aria-hidden="true"]:has(.sd-table__bone)')).toHaveLength(3);
  await answer({ items: page(1), total: 6 });
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  await wait(1);
  expect(table()).toHaveAttribute('data-dim');
});

it('reloads from a button and tells the application where the rows came from', async () => {
  const onReload = vi.fn();
  const ref = { current: null as SdTableRef<Row> | null };
  const value: SdTableOption<Row> = { ...option, reload: { visible: true, onReload } };
  view(value, ref);
  await wait(0);
  await answer({ items: page(1), total: 6 });
  expect(onReload.mock.lastCall).toEqual([page(1), { fromSource: 'RELOAD' }]);
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  await answer({ items: page(3), total: 6 });
  expect(onReload.mock.lastCall).toEqual([page(3), { fromSource: 'PAGING' }]);
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
  await wait(0);
  expect(items.mock.lastCall![0 as never]).toMatchObject({ pageNumber: 1 });
  await answer({ items: page(5), total: 6 });
  expect(onReload.mock.lastCall).toEqual([page(5), { fromSource: 'RELOAD' }]);
  act(() => ref.current!.reload());
  await answer({ items: page(5), total: 6 });
  expect(onReload).toHaveBeenCalledTimes(4);
});

it('styles rows, limits the height and draws the footers of columns', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const rowCss = vi.fn((row: Row, index: number) => {
    if (row.id === 2) throw new Error('no');
    return { background: 'red', order: index };
  });
  view({
    ...option,
    style: { maxHeight: '300px', rowCss },
    columns: [
      option.columns[0]!,
      {
        field: 'price',
        type: 'number',
        title: 'Price',
        footer: ({ items: shown, column }) =>
          column.title + ' ' + shown.reduce((sum, row) => sum + row.price, 0),
      },
    ],
  });
  await wait(0);
  await answer({ items: page(1), total: 2 });
  expect(table()).toHaveAttribute('data-height');
  expect((table() as HTMLElement).style.getPropertyValue('--sd-table-max-height')).toBe('300px');
  const [first, second] = [
    screen.getByText('Item 1').closest('tr')!,
    screen.getByText('Item 2').closest('tr')!,
  ];
  expect(first.style.background).toBe('red');
  expect(first).toHaveAttribute('data-tinted');
  expect(second).not.toHaveAttribute('data-tinted');
  expect(rowCss.mock.calls[0]).toEqual([page(1)[0], 0, { level: 0, hasChildren: false, isExpanded: false }]);
  const footer = document.querySelector<HTMLElement>('.sd-table__footer')!;
  expect(within(footer).getAllByRole('cell')[1]).toHaveTextContent('Price 30');
  vi.restoreAllMocks();
});
