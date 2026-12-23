import '@testing-library/jest-dom/vitest';
import { useState, type ReactNode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdTable } from './table.component.js';
import {
  configuredOption,
  SD_TABLE_CONFIGURATION,
  tableConfiguration,
  type ISdTableConfiguration,
} from './table.configuration.js';
import { columnOperators } from './filter/filter-request.js';
import type { SdTableColumnNormal, SdTableOption } from '../index.js';

type Row = { id: number; name: string };
const rows = Array.from({ length: 30 }, (_, index) => ({ id: index + 1, name: 'Row ' + (index + 1) }));
const base: SdTableOption<Row> = {
  type: 'local',
  rowKey: 'id',
  items: () => rows,
  columns: [
    { type: 'number', field: 'id', title: 'No.', filter: { operator: { enable: true } } },
    { type: 'string', field: 'name', title: 'Name', filter: { operator: { enable: true } } },
  ],
};
describe('tableConfiguration', () => {
  const portal: ISdTableConfiguration = {
    paginate: { pageSize: 50, pages: [50, 100] },
    filter: { mode: 'query-bar', operator: { list: { string: ['EQUAL', 'CONTAIN'], number: ['EQUAL'] } } },
  };
  const legacy: ISdTableConfiguration = {
    key: 'legacy',
    paginate: { pages: [10] },
    filter: { operator: { list: { string: ['EQUAL'] } } },
  };
  it('merges the entry with the key over the one without', () => {
    expect(tableConfiguration(null)).toEqual({});
    expect(tableConfiguration(portal, 'legacy')).toEqual(portal);
    expect(tableConfiguration([legacy, portal], 'other')).toEqual(portal);
    expect(tableConfiguration([legacy], 'other')).toEqual({});
    expect(tableConfiguration([portal, legacy], 'legacy')).toEqual({
      key: 'legacy',
      paginate: { pageSize: 50, pages: [10] },
      filter: { mode: 'query-bar', operator: { list: { string: ['EQUAL'], number: ['EQUAL'] } } },
    });
  });
  it('refuses two entries with the same key', () => {
    expect(() => tableConfiguration([legacy, legacy])).toThrow('legacy');
    expect(() => tableConfiguration([{}, {}])).toThrow('undefined');
  });
});
describe('configuredOption', () => {
  it('lets the table win, field by field', () => {
    const option: SdTableOption<Row> = {
      ...base,
      paginate: { pageSize: 5, pages: undefined },
      filter: { queryBar: { pinned: ['name'] } },
    };
    const next = configuredOption(option, {
      paginate: { pageSize: 50, pages: [50], showFirstLastButtons: true },
      filter: { applyOn: 'search', queryBar: { editor: 'popover' } },
    });
    expect(next.paginate).toEqual({ pageSize: 5, pages: [50], showFirstLastButtons: true });
    expect(next.filter).toEqual({ applyOn: 'search', queryBar: { editor: 'popover', pinned: ['name'] } });
    expect(next.columns).toBe(option.columns);
  });
  it('gives operators to the columns that offer a choice', () => {
    const operators = (columns: SdTableColumnNormal<Row>[], filter: ISdTableConfiguration['filter']) =>
      (configuredOption({ ...base, columns }, { filter }).columns as SdTableColumnNormal<Row>[]).map(
        (column) => (column.filter?.operator?.enable ? columnOperators(column) : undefined),
      );
    const name = (operator?: object) =>
      ({ type: 'string', field: 'name', title: 'Name', filter: { operator } }) as SdTableColumnNormal<Row>;
    const filter: ISdTableConfiguration['filter'] = {
      operator: { list: { string: ['EQUAL', 'CONTAIN'], number: [] }, default: { string: 'EQUAL' } },
    };
    expect(
      operators(
        [
          name(),
          name({ enable: true }),
          name({ enable: true, list: ['CONTAIN'] }),
          name({ enable: true, default: 'CONTAIN' }),
          base.columns[0] as SdTableColumnNormal<Row>,
        ],
        filter,
      ),
    ).toEqual([
      undefined,
      { list: ['EQUAL', 'CONTAIN'], default: 'EQUAL' },
      { list: ['CONTAIN'], default: undefined },
      { list: ['EQUAL', 'CONTAIN'], default: 'CONTAIN' },
      undefined,
    ]);
  });
});
describe('SD_TABLE_CONFIGURATION', () => {
  const page = (children: ReactNode) => (
    <SdCoreProvider configuration={{ language: 'en' }}>{children}</SdCoreProvider>
  );
  it('does not read again when the configuration is written inside a component', async () => {
    const items = vi.fn(() => rows);
    const option: SdTableOption<Row> = { ...base, items };
    function App() {
      const [size, setSize] = useState(10);
      const [, again] = useState(0);
      return page(
        <SD_TABLE_CONFIGURATION.Provider value={{ paginate: { pageSize: size } }}>
          <button onClick={() => again((count) => count + 1)}>again</button>
          <button onClick={() => setSize(25)}>more</button>
          <SdTable option={option} />
        </SD_TABLE_CONFIGURATION.Provider>,
      );
    }
    render(<App />);
    await screen.findByText('Row 10');
    expect(screen.queryByText('Row 11')).toBeNull();
    const reads = items.mock.calls.length;
    fireEvent.click(screen.getByText('again'));
    fireEvent.click(screen.getByText('again'));
    await waitFor(() => expect(screen.getByText('Row 10')).toBeInTheDocument());
    expect(items).toHaveBeenCalledTimes(reads);
    fireEvent.click(screen.getByText('more'));
    await screen.findByText('Row 25');
  });
  it('shows the picture of each state without rows', async () => {
    const images = { filterRequired: '/required.png', dataEmpty: '/none.png', filterEmpty: '/filtered.png' };
    const table = (option: SdTableOption<Row>) =>
      page(
        <SD_TABLE_CONFIGURATION.Provider value={[{ images }, { key: 'plain', images: { dataEmpty: '' } }]}>
          <SdTable option={option} key={option.configurationKey} />
        </SD_TABLE_CONFIGURATION.Provider>,
      );
    const picture = () => document.querySelector('.sd-table__empty img')?.getAttribute('src');
    const none = { ...base, items: () => [] };
    const { rerender } = render(table(none));
    await waitFor(() => expect(picture()).toBe('/none.png'));
    rerender(table({ ...none, configurationKey: 'plain' }));
    await screen.findByText('No data');
    expect(picture()).toBeUndefined();
    const field = { type: 'string', field: 'name', title: 'Name' } as const;
    rerender(table({ ...base, filter: { search: { filters: [{ ...field, required: true }] } } }));
    await waitFor(() => expect(picture()).toBe('/required.png'));
    rerender(table({ ...base, filter: { search: { filters: [{ ...field, default: 'zzz' }] } } }));
    await waitFor(() => expect(picture()).toBe('/filtered.png'));
  });
});
