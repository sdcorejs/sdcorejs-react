import '@testing-library/jest-dom/vitest';
import { createRef, StrictMode, useState, type ReactNode } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { SdCoreProvider, SdNavigationProvider } from '../../../core/index.js';
import { SdServicesProvider } from '../../../services/provider.js';
import { SdTable } from './table.component.js';
import { sdTableQueryParams, type SdTableLinkState } from './table-url.js';
import type { SdTableFilterRequest, SdTableOption, SdTableProps, SdTableRef } from '../index.js';

type Row = { id: number; name: string; price: number };
const rows: Row[] = [
  { id: 1, name: 'Desk', price: 250 },
  { id: 2, name: 'Lamp', price: 40 },
  { id: 3, name: 'Chair', price: 90 },
];
function create(own: Partial<SdTableOption<Row>> = {}) {
  const items = vi.fn(async (request: SdTableFilterRequest<Row>) => {
    void request;
    return { items: rows, total: 60 };
  });
  const option = {
    type: 'server',
    rowKey: 'id',
    items,
    sort: { enable: true },
    paginate: { pageSize: 10, pages: [10, 20] },
    filter: {
      search: {
        containFields: ['name'],
        filters: [
          { field: 'zone', title: 'Zone', type: 'string', default: 'all' },
          { field: 'day', title: 'Day', type: 'string', invisible: true },
        ],
      },
    },
    columns: [
      { field: 'name', type: 'string', title: 'Name', sortable: true },
      { field: 'price', type: 'number', title: 'Price', sortable: true, filter: { disabled: true } },
    ],
    ...own,
  } as SdTableOption<Row>;
  return { items, option };
}
const link = (state: SdTableLinkState) =>
  '/?' + new URLSearchParams(sdTableQueryParams('goods', state)).toString();
const go = (url: string) => window.history.replaceState({ router: 1 }, '', url);
const state = () => {
  const text = new URLSearchParams(window.location.search).get('table-goods');
  return text === null ? null : (JSON.parse(text) as unknown);
};
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  go('/');
});
function setup(
  option: SdTableOption<Row>,
  props: Partial<SdTableProps<Row>> = {},
  wrap: (table: ReactNode) => ReactNode = (table) => table,
) {
  const ref = createRef<SdTableRef<Row>>();
  const view = render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      {wrap(<SdTable ref={ref} option={option} autoId="goods" syncQueryParams {...props} />)}
    </SdCoreProvider>,
  );
  return { ref, user: userEvent.setup(), ...view };
}

it('opens a link with one read and leaves out what the table does not offer', async () => {
  const { items, option } = create();
  go(
    link({
      search: { term: 'de', filters: { zone: 'north', nope: 1 } },
      columnFilter: { name: 'a', price: 4 },
      sort: { field: 'price', direction: 'desc' },
      pageSize: 20,
    }) + '&other=1#part',
  );
  const { ref } = setup(option, {}, (table) => <StrictMode>{table}</StrictMode>);
  await screen.findByText('Desk');
  expect(items).toHaveBeenCalledTimes(1);
  expect(items.mock.lastCall![0]).toMatchObject({
    search: { term: 'de', filters: { zone: 'north' } },
    rawColumnFilter: { name: 'a' },
    orderBy: 'price',
    orderDirection: 'DESC',
    pageNumber: 0,
    pageSize: 20,
  });
  expect(screen.getByRole('textbox', { name: 'Zone' })).toHaveValue('north');
  expect(ref.current!.getFilterRequest().search?.filters).not.toHaveProperty('nope');
  // The address now holds only what the table uses. The rest of it stays.
  expect(state()).toEqual({
    q: { t: 'de', f: { zone: 'north' } },
    c: { name: 'a' },
    s: ['price', 'desc'],
    z: 20,
  });
  expect(window.location.search).toContain('other=1');
  expect(window.location.hash).toBe('#part');
  expect(window.history.state).toEqual({ router: 1 });
});

it('writes filters, sorting and pages, and removes the parameter for the default state', async () => {
  const { option } = create();
  const { user, ref } = setup(option);
  await screen.findByText('Desk');
  expect(state()).toBeNull();
  const zone = screen.getByRole('textbox', { name: 'Zone' });
  await user.clear(zone);
  await user.type(zone, 'west{Enter}');
  expect(state()).toEqual({ q: { f: { zone: 'west' } } });
  await user.click(screen.getByText('Price'));
  await screen.findByText('Desk');
  await user.click(screen.getByRole('button', { name: 'Next page' }));
  expect(state()).toEqual({ q: { f: { zone: 'west' } }, s: ['price', 'asc'], p: 2 });
  await screen.findByText('Desk');
  act(() => ref.current!.clearFilter());
  expect(state()).toEqual({ s: ['price', 'asc'] });
  await screen.findByText('Desk');
  // Descending, then no order.
  await user.click(screen.getByText('Price'));
  await screen.findByText('Desk');
  await user.click(screen.getByText('Price'));
  expect(state()).toBeNull();
});

it('follows Back and Forward with one read, and keeps its state when the parameter is gone', async () => {
  const { items, option } = create();
  const { user } = setup(option);
  await screen.findByText('Desk');
  act(() => {
    go(link({ search: { filters: { zone: 'east' } }, sort: { field: 'name', direction: 'asc' } }));
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await waitFor(() => expect(items).toHaveBeenCalledTimes(2));
  expect(items.mock.lastCall![0]).toMatchObject({
    search: { term: '', filters: { zone: 'east' } },
    orderBy: 'name',
  });
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Zone' })).toHaveValue('east'));
  act(() => {
    go('/');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  expect(state()).toEqual({ q: { f: { zone: 'east' } }, s: ['name', 'asc'] });
  // The same state written in another way, and text that cannot be read, change nothing.
  for (const text of ['{"s":["name","asc"],"q":{"f":{"zone":"east","nope":1}}}', '{oops'])
    act(() => {
      go('/?table-goods=' + encodeURIComponent(text));
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
  expect(state()).toEqual({ q: { f: { zone: 'east' } }, s: ['name', 'asc'] });
  await user.click(screen.getByRole('textbox', { name: 'Zone' }));
  expect(items).toHaveBeenCalledTimes(2);
});

it('replaces a parameter it cannot read, and warns without autoId', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  go('/?table-goods={oops');
  const { items, option } = create();
  const first = setup(option);
  await screen.findByText('Desk');
  expect(window.location.search).toBe('');
  expect(items).toHaveBeenCalledTimes(1);
  expect(warn).not.toHaveBeenCalled();
  first.unmount();
  setup(create().option, { autoId: undefined });
  await screen.findByText('Desk');
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('[SdTable] syncQueryParams needs autoId'));
});

it('leaves the address alone without syncQueryParams', async () => {
  go(link({ search: { filters: { zone: 'east' } } }));
  const { items, option } = create();
  const { user } = setup(option, { syncQueryParams: false });
  await screen.findByText('Desk');
  expect(items.mock.lastCall![0].search?.filters).toEqual({ zone: 'all' });
  await user.click(screen.getByText('Price'));
  expect(state()).toEqual({ q: { f: { zone: 'east' } } });
});

it('drops a filter of a link that has no place on the table, and says so once', async () => {
  const { items, option } = create();
  go(link({ search: { filters: { day: 'monday' } } }));
  setup(
    { ...option, filter: { ...option.filter, mode: 'query-bar', queryBar: { exclude: ['day'] } } },
    {},
    (table) => (
      <StrictMode>
        <SdServicesProvider>{table}</SdServicesProvider>
      </StrictMode>
    ),
  );
  await screen.findByText('Desk');
  expect(items).toHaveBeenCalledTimes(1);
  expect(items.mock.lastCall![0].search?.filters).toEqual({ zone: 'all' });
  expect(await screen.findAllByText('Removed filters that cannot be shown: Day')).toHaveLength(1);
  expect(state()).toBeNull();
});

it('restores cached values on the next visit, and a link wins over them', async () => {
  const cached = (own: object = {}) => {
    const { items, option } = create();
    return {
      items,
      option: { ...option, filter: { ...option.filter, key: 'goods', cacheable: true, ...own } },
    };
  };
  const first = cached();
  const visit = setup(first.option);
  await screen.findByText('Desk');
  const zone = screen.getByRole('textbox', { name: 'Zone' });
  // A default the user clears stays cleared.
  await visit.user.clear(zone);
  await visit.user.type(screen.getByRole('textbox', { name: 'Filter by Name' }), 'lam{Enter}');
  await waitFor(() => expect(first.items.mock.lastCall![0].rawColumnFilter).toEqual({ name: 'lam' }));
  visit.unmount();
  go('/');

  const second = cached();
  const again = setup(second.option);
  await screen.findByText('Desk');
  expect(second.items).toHaveBeenCalledTimes(1);
  expect(second.items.mock.lastCall![0].rawColumnFilter).toEqual({ name: 'lam' });
  expect(second.items.mock.lastCall![0].search?.filters.zone ?? '').toBe('');
  expect(state()).toMatchObject({ c: { name: 'lam' } });
  again.unmount();

  go(link({ search: { filters: { zone: 'south' } } }));
  const third = cached();
  const linked = setup(third.option);
  await screen.findByText('Desk');
  expect(third.items.mock.lastCall![0]).toMatchObject({
    rawColumnFilter: {},
    search: { filters: { zone: 'south' } },
  });
  linked.unmount();
  go('/');

  // The values of the link are the ones to come back to. Without `cacheable` nothing is kept.
  const fourth = cached();
  setup(fourth.option).unmount();
  await act(async () => {});
  const fifth = cached({ cacheable: false });
  go('/');
  setup(fifth.option);
  await screen.findByText('Desk');
  expect(fifth.items.mock.lastCall![0].search?.filters).toEqual({ zone: 'all' });
  expect(JSON.stringify(Object.values({ ...localStorage }))).toContain('south');
});

it('uses the router of the application, and follows it', async () => {
  const { items, option } = create();
  const seen: string[] = [];
  let navigate!: (search: string) => void;
  function Router({ children }: { children: ReactNode }) {
    const [search, setSearch] = useState(link({ search: { filters: { zone: 'east' } } }).slice(1));
    navigate = setSearch;
    return (
      <SdNavigationProvider
        search={search}
        onReplace={(next) => {
          seen.push(next);
          setSearch(next);
        }}
      >
        {children}
      </SdNavigationProvider>
    );
  }
  const { user } = setup(option, {}, (table) => <Router>{table}</Router>);
  await screen.findByText('Desk');
  expect(items.mock.lastCall![0].search?.filters).toEqual({ zone: 'east' });
  expect(seen).toEqual([]);
  await user.click(screen.getByText('Price'));
  expect(seen).toHaveLength(1);
  expect(window.location.search).toBe('');
  await waitFor(() => expect(items).toHaveBeenCalledTimes(2));
  act(() => navigate(link({ search: { term: 'x' } }).slice(1)));
  await waitFor(() => expect(items).toHaveBeenCalledTimes(3));
  expect(items.mock.lastCall![0]).toMatchObject({ search: { term: 'x', filters: { zone: 'all' } } });
  expect(items.mock.lastCall![0].orderBy).toBeFalsy();
});

it('renders on the server without the address or stored values, and reads once after it takes over', async () => {
  const { items, option } = create();
  go(link({ search: { filters: { zone: 'east' } } }));
  const app = (
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdTable option={option} autoId="goods" syncQueryParams />
    </SdCoreProvider>
  );
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const container = document.createElement('div');
  document.body.append(container);
  container.innerHTML = renderToString(app);
  expect(items).not.toHaveBeenCalled();
  error.mockClear();
  render(app, { container, hydrate: true });
  await screen.findByText('Desk');
  expect(items).toHaveBeenCalledTimes(1);
  expect(items.mock.lastCall![0].search?.filters).toEqual({ zone: 'east' });
  expect(state()).toEqual({ q: { f: { zone: 'east' } } });
  expect(error.mock.calls.filter(([text]) => /hydrat|did not match/i.test(String(text)))).toEqual([]);
});
