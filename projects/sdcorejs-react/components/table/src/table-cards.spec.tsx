import '@testing-library/jest-dom/vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdTable } from './table.component.js';
import type { SdTableOption } from '../index.js';

type Row = { id: number; code: string; name: string; price: number };
const rows: Row[] = [
  { id: 0, code: 'B-2', name: 'Lamp', price: 40 },
  { id: 1, code: 'A-1', name: 'Desk', price: 1250 },
];
const edit = vi.fn();
const option: SdTableOption<Row> = {
  type: 'local',
  rowKey: 'id',
  items: () => rows,
  sort: { enable: true },
  selector: { visible: true },
  commands: [
    { title: 'Edit', click: edit },
    { title: 'Restore', hidden: (item) => item.id === 1, click: vi.fn() },
  ],
  columns: [
    { field: 'name', type: 'string', title: 'Name', sortable: true },
    { field: 'code', type: 'string', title: 'Code' },
    { field: 'price', type: 'number', title: 'Price', sortable: true },
  ],
  mobile: {
    rowLabel: (row) => row.name,
    template: {
      data: (row) => ({
        title: 'name',
        subtitle: { text: 'Item ' + row.code },
        highlight: 'price',
        badge: { title: 'New', color: 'info' },
        fields: ['code'],
      }),
    },
  },
};
let phone = true;
beforeEach(() => {
  phone = true;
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('max-width: 640px') && phone,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  }));
});
afterEach(() => vi.unstubAllGlobals());
const view = (value: SdTableOption<Row>) =>
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdTable option={value} />
    </SdCoreProvider>,
  );

it('shows labelled cards with selection, sorting and row commands on a phone', async () => {
  const user = userEvent.setup();
  view(option);
  const cards = await screen.findAllByRole('listitem');
  expect(screen.queryByRole('table')).toBeNull();
  expect(cards[0]).toHaveTextContent('Lamp40Item B-2NewCode B-2');
  await user.click(screen.getByRole('checkbox', { name: 'Select Desk' }));
  expect(cards[1]).toHaveAttribute('data-selected', 'true');
  await user.click(within(cards[1]!).getByRole('button', { name: /Desk/ }));
  expect(screen.queryByRole('menuitem', { name: 'Restore' })).toBeNull();
  await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
  expect(edit).toHaveBeenCalledExactlyOnceWith(rows[1]);
  await user.click(screen.getByRole('button', { name: 'Sort' }));
  await user.click(await screen.findByRole('menuitem', { name: 'Name' }));
  expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('Desk');
  // Without a header, filters are conditions.
  expect(screen.getByRole('button', { name: 'Add condition' })).toBeInTheDocument();
});

it('keeps the table on wide screens and on phones without a template', async () => {
  phone = false;
  const { unmount } = view(option);
  expect(await screen.findByRole('table')).toBeInTheDocument();
  unmount();
  phone = true;
  view({ ...option, mobile: { rowLabel: (row) => row.name } });
  expect(await screen.findByRole('table')).toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: 'Select Lamp' })).toBeInTheDocument();
});

it('accepts a custom card body', async () => {
  view({ ...option, mobile: { template: (row, { index }) => <em>{index + 1 + '. ' + row.name}</em> } });
  expect(await screen.findByText('2. Desk')).toBeInTheDocument();
});
