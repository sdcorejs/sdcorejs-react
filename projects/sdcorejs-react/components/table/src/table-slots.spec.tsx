import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdTable } from './table.component.js';
import type { SdTableOption, SdTableProps } from '../index.js';

type Row = { id: number; name: string };
const rows: Row[] = [{ id: 1, name: 'Desk' }];
const option: SdTableOption<Row> = {
  type: 'local',
  rowKey: 'id',
  items: () => rows,
  columns: [{ field: 'name', type: 'string', title: 'Name' }],
  filter: { search: { containFields: ['name'] } },
};
const view = (props: Partial<SdTableProps<Row>>) =>
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdTable option={option} autoId="goods" {...props} />
    </SdCoreProvider>,
  );

it('puts content of the application at the end of the search bar and of the query bar', async () => {
  const searchRight = <button type="button">Only mine</button>;
  const first = view({ searchRight });
  expect(within(screen.getByRole('search')).getByRole('button', { name: 'Only mine' })).toBeInTheDocument();
  first.unmount();
  const second = view({
    searchRight,
    option: { ...option, filter: { ...option.filter, mode: 'query-bar' } },
  });
  const bar = document.querySelector<HTMLElement>('.sd-query-bar')!;
  expect(within(bar).getByRole('button', { name: 'Only mine' })).toBeInTheDocument();
  second.unmount();
  view({ searchRight, option: { ...option, filter: { disabled: true } } });
  expect(await screen.findByText('Desk')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Only mine' })).toBeNull();
});

it('draws the header above the commands', async () => {
  const add = vi.fn();
  view({
    option: {
      ...option,
      command: {
        header: () => <button onClick={add}>Add row</button>,
        commands: [{ title: 'Edit', click: vi.fn() }],
      },
    },
  });
  const header = await screen.findByRole('columnheader', { name: /Tools/ });
  await userEvent.click(within(header).getByRole('button', { name: 'Add row' }));
  expect(add).toHaveBeenCalledOnce();
});

it('lets the application draw a failed read and a table without rows', async () => {
  const items = vi.fn<() => Promise<{ items: Row[]; total: number }>>();
  items.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ items: [], total: 0 });
  const onDataStateAction = vi.fn();
  const renderState: SdTableProps<Row>['renderState'] = ({ state, retry, action }) => (
    <p>
      State: {state} <button onClick={retry}>Read again</button> <button onClick={action}>Create</button>
    </p>
  );
  const server: SdTableOption<Row> = { ...option, type: 'server', items };
  vi.spyOn(console, 'error').mockImplementation(() => {});
  view({ option: server, renderState, onDataStateAction });
  expect(await screen.findByText(/State: error/)).toBeInTheDocument();
  expect(screen.queryByRole('alert')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Read again' }));
  expect(await screen.findByText(/State: empty/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Create' }));
  expect(onDataStateAction).toHaveBeenCalledOnce();
  await userEvent.click(screen.getByRole('button', { name: 'Read again' }));
  await waitFor(() => expect(items).toHaveBeenCalledTimes(3));
});

it('keeps an error hidden, and tells about a required filter itself', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const renderState = vi.fn(() => 'drawn');
  const onReadStateChange = vi.fn();
  const failing: SdTableOption<Row> = {
    ...option,
    type: 'server',
    items: () => Promise.reject(new Error('offline')),
  };
  const first = view({ option: failing, renderState, hideReadError: true, onReadStateChange });
  await waitFor(() =>
    expect(onReadStateChange).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'error' })),
  );
  expect(screen.queryByText('drawn')).toBeNull();
  first.unmount();
  view({
    renderState,
    option: {
      ...option,
      filter: {
        search: { filters: [{ field: 'shop', title: 'Shop', type: 'string', required: true }] },
      },
    },
  });
  expect(await screen.findByText(/Select Shop/)).toBeInTheDocument();
  expect(screen.queryByText('drawn')).toBeNull();
});
