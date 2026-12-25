import '@testing-library/jest-dom/vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { BrowserUtilities } from '@sdcorejs/utils/fns';
import { createRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdTable } from './table.component.js';
import type { SdTableColumn, SdTableOption, SdTableRef } from '../index.js';

type Job = {
  id: number;
  status?: string;
  done?: boolean | null;
  note?: string;
  tags?: string[];
  cost?: number;
};
const jobs: Job[] = [
  { id: 1, status: 'run', done: true, note: 'A <b>bold</b> note', tags: ['x', 'y'], cost: 1234.5 },
  { id: 2, status: '', done: false, cost: 0 },
  { id: 3, status: 'stop', done: null },
];
function show(columns: SdTableColumn<Job>[], option: Partial<SdTableOption<Job>> = {}) {
  const full = { type: 'local', rowKey: 'id', columns, items: () => jobs, ...option } as SdTableOption<Job>;
  return render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdTable option={full} autoId="jobs" />
    </SdCoreProvider>,
  );
}
/** The cells of the first column. */
const cells = () => [...document.querySelectorAll('.ant-table-tbody > tr.ant-table-row > td:first-child')];
const badge = (cell?: Element) => cell?.querySelector<HTMLElement>('.sd-badge') ?? null;
afterEach(() => vi.restoreAllMocks());

it('writes -- in a cell without a value, but not over what transform returns', async () => {
  const { unmount } = show([{ type: 'string', field: 'note', title: 'Note' }]);
  await screen.findByText('A <b>bold</b> note');
  expect(cells().map((cell) => cell.textContent)).toEqual(['A <b>bold</b> note', '--', '--']);
  unmount();
  show([
    {
      type: 'number',
      field: 'cost',
      title: 'Cost',
      transform: (value) => (value ? String(value) : (value as string)),
    },
  ]);
  await screen.findByText('1234.5');
  expect(cells().map((cell) => cell.textContent)).toEqual(['1234.5', '0', '']);
});

it('shows a badge for a value, with its own title, a click and the hint of the column first', async () => {
  const click = vi.fn();
  const describe = vi.fn((value: unknown) =>
    value === 'stop'
      ? { title: 'Stopped', color: 'error' as const, type: 'tag' as const, tooltip: 'of the badge' }
      : { color: 'success' as const, icon: 'bolt', tooltip: 'of the badge' },
  );
  show([
    {
      type: 'string',
      field: 'status',
      title: 'Status',
      useBadge: describe,
      click,
      tooltip: () => 'of the column',
    },
  ]);
  await screen.findByText('Stopped');
  const [run, none, stop] = cells();
  expect(badge(run)).toHaveAttribute('data-type', 'round');
  expect(badge(run)).toHaveAttribute('data-color', 'success');
  expect(badge(run)).toHaveTextContent('run');
  expect(badge(none)).toBeNull();
  expect(badge(stop)).toHaveAttribute('data-type', 'tag');
  expect(describe).toHaveBeenCalledWith('run', jobs[0], []);
  fireEvent.click(within(stop as HTMLElement).getByRole('button', { name: 'Stopped' }));
  expect(click).toHaveBeenCalledWith('stop', jobs[2]);
  fireEvent.mouseEnter(badge(stop)!);
  expect(await screen.findByRole('tooltip')).toHaveTextContent('of the column');
});
it('gives the items of a values column to the badge, also after a loader', async () => {
  const items = [
    { code: 'run', name: 'Running', tone: 'info' },
    { code: 'stop', name: 'Stopped', tone: 'error' },
  ];
  const useBadge = (value: unknown, _: Job, known: readonly Record<string, unknown>[]) => ({
    color: known.find((item) => item.code === value)?.tone as 'info' | undefined,
  });
  const column = (list: typeof items | (() => Promise<typeof items>)) =>
    ({
      type: 'values',
      field: 'status',
      title: 'Status',
      useBadge,
      option: { items: list, valueField: 'code', displayField: 'name' },
    }) as SdTableColumn<Job>;
  const { unmount } = show([column(items)]);
  expect((await screen.findByText('Running')).closest('.sd-badge')).toHaveAttribute('data-color', 'info');
  unmount();
  show([column(async () => items)]);
  expect((await screen.findByText('Stopped')).closest('.sd-badge')).toHaveAttribute('data-color', 'error');
});
it('shows yes and no as badges, and text for a transform', async () => {
  const { unmount } = show([
    { type: 'boolean', field: 'done', title: 'Done', option: { displayOnTrue: 'Yes', displayOnFalse: 'No' } },
  ]);
  expect((await screen.findByText('Yes')).closest('.sd-badge')).toHaveAttribute('data-color', 'success');
  expect(screen.getByText('No').closest('.sd-badge')).toHaveAttribute('data-color', 'error');
  expect(cells()[2]).toHaveTextContent('--');
  unmount();
  show([
    { type: 'boolean', field: 'done', title: 'Done', transform: (value) => (value ? 'finished' : 'open') },
  ]);
  await screen.findByText('finished');
  expect(document.querySelector('.sd-badge')).toBeNull();
});
it('cleans HTML of the application and runs the click of its column', async () => {
  const click = vi.fn();
  show([
    {
      type: 'string',
      field: 'note',
      title: 'Note',
      click,
      htmlTemplate: (value) =>
        value ? `${String(value)}<img src="x" onerror="alert(1)"><script>alert(2)</script>` : '',
    },
  ]);
  const bold = await screen.findByText('bold');
  expect(bold.tagName).toBe('B');
  const cell = bold.closest('td')!;
  expect(cell.innerHTML).not.toMatch(/onerror|script|alert/);
  const button = within(cell).getByRole('button');
  fireEvent.click(bold);
  fireEvent.keyDown(button, { key: 'Enter' });
  expect(click).toHaveBeenCalledTimes(2);
});
it('keeps the row when a callback fails, and reports the column once', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const fail = () => {
    throw new Error('no');
  };
  show([{ type: 'number', field: 'id', title: 'No.', useBadge: fail, tooltip: fail, htmlTemplate: fail }]);
  await waitFor(() => expect(cells().map((cell) => cell.textContent)).toEqual(['1', '2', '3']));
  expect(error).toHaveBeenCalledTimes(1);
});
it('copies the value of the field, not its text', async () => {
  const copy = vi.spyOn(BrowserUtilities, 'copyToClipboard').mockResolvedValue(undefined as never);
  show([
    { type: 'number', field: 'cost', title: 'Cost', cell: { copiable: true } },
    { type: 'string', field: 'tags', title: 'Tags', cell: { copiable: true } },
  ]);
  await screen.findByText('1,234.5');
  const buttons = screen.getAllByRole('button', { name: 'Copy' });
  // Zero can be copied. A missing value has no button.
  expect(buttons).toHaveLength(3);
  for (const button of buttons) fireEvent.click(button);
  await waitFor(() => expect(copy.mock.calls.map(([text]) => text)).toEqual(['1234.5', 'x, y', '0']));
});
it('shows HTML of a command in a menu instead of its icon and title', async () => {
  const click = vi.fn();
  show([{ type: 'number', field: 'id', title: 'No.' }], {
    commands: [
      {
        title: 'More',
        children: [
          {
            title: 'Send',
            icon: 'mail',
            click,
            htmlTemplate: (row) => `<strong onclick="x()">Send ${row.id}</strong>`,
          },
        ],
      },
    ],
  });
  await screen.findByText('3');
  fireEvent.click(screen.getAllByRole('button', { name: 'More' })[1]!);
  const item = await screen.findByText('Send 2');
  expect(item.tagName).toBe('STRONG');
  expect(item).not.toHaveAttribute('onclick');
  expect(item.closest('button')!.querySelector('svg')).toBeNull();
  fireEvent.click(item);
  expect(click).toHaveBeenCalledWith(jobs[1]);
});
it('asks for the names of lazy values once for each load, and again for those without an answer', async () => {
  const views = vi.fn(async (values: unknown[]) =>
    values.filter((value) => value !== 'lost').map((value) => ({ id: value, name: 'Name of ' + value })),
  );
  let load = 0;
  const items = () => {
    load += 1;
    return [
      { id: 1, status: 'run' },
      { id: 2, status: 'lost' },
      ...(load > 1 ? [{ id: 3, status: 'stop' }] : []),
    ];
  };
  const ref = createRef<SdTableRef<Job>>();
  const option = {
    type: 'local',
    rowKey: 'id',
    columns: [
      {
        type: 'lazy-values',
        field: 'status',
        title: 'Status',
        option: { views, items: async () => [], valueField: 'id', displayField: 'name' },
      },
    ],
    items,
  } as unknown as SdTableOption<Job>;
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdTable ref={ref} option={option} />
    </SdCoreProvider>,
  );
  await screen.findByText('Name of run');
  expect(cells().map((cell) => cell.textContent)).toEqual(['Name of run', 'lost']);
  expect(views.mock.calls).toEqual([[['run', 'lost']]]);
  await act(async () => ref.current!.reload());
  await screen.findByText('Name of stop');
  expect(views.mock.calls).toEqual([[['run', 'lost']], [['lost', 'stop']]]);
  expect(cells().map((cell) => cell.textContent)).toEqual(['Name of run', 'lost', 'Name of stop']);
});
