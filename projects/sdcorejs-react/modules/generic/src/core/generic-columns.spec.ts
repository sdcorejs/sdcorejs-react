import { describe, it, expect, vi } from 'vitest';
import type { SdGenericSchema } from '../models/index.js';
import {
  sdGenericSearchFilters,
  sdGenericTableColumns,
  type SdGenericColumnDeps,
} from './generic-columns.js';

const schema = (extra: Partial<SdGenericSchema> = {}): SdGenericSchema => ({
  version: 1,
  module: 'tms',
  entity: 'order',
  general: {
    label: 'Order',
    properties: [
      { key: 'code', label: 'Code', dataType: 'string' },
      { key: 'note', label: 'Note', dataType: 'text' },
      { key: 'amount', label: 'Amount', dataType: 'number' },
      { key: 'paid', label: 'Paid', dataType: 'boolean' },
      { key: 'due', label: 'Due', dataType: 'date' },
      { key: 'at', label: 'At', dataType: 'datetime' },
      { key: 'start', label: 'Start', dataType: 'time' },
      {
        key: 'status',
        label: 'Status',
        dataType: 'enum',
        enums: [{ value: 'NEW', label: 'New', color: 'primary', icon: 'fiber_new' }],
      },
      {
        key: 'customer',
        label: 'Customer',
        dataType: 'relation',
        relation: { entity: 'customer', displayField: 'name' },
      },
      { key: 'meta', label: 'Meta', dataType: 'json' },
    ],
  },
  ...extra,
});

interface ValuesColumn {
  option: Record<string, unknown>;
  useBadge(value: unknown, row: object, items: unknown): unknown;
}
/** A column of rows, not a group of columns. */
const links = (columns: ReturnType<typeof sdGenericTableColumns>) =>
  columns.flatMap((column) =>
    'click' in column && column.click ? [{ field: column.field, click: column.click }] : [],
  );

const deps: SdGenericColumnDeps = {
  relationSearch: () => async () => [],
  relationViews: () => async () => [],
};

describe('generic table columns', () => {
  it('maps data types to sd-table column types and skips json by default', () => {
    const columns = sdGenericTableColumns(schema(), deps);
    expect(columns.map((column) => [column.field, column.type])).toEqual([
      ['code', 'string'],
      ['note', 'string'],
      ['amount', 'number'],
      ['paid', 'boolean'],
      ['due', 'date'],
      ['at', 'datetime'],
      ['start', 'time'],
      ['status', 'values'],
      ['customer', 'lazy-values'],
    ]);
    expect(columns[0]!.title).toBe('Code');
  });

  it('builds enum badges and relation lookups from the schema', () => {
    const columns = sdGenericTableColumns(schema(), deps);
    const status = columns.find((column) => column.field === 'status') as unknown as ValuesColumn;
    expect(status.option).toEqual(expect.objectContaining({ valueField: 'value', displayField: 'label' }));
    expect(status.useBadge('NEW', {}, status.option.items)).toEqual(
      expect.objectContaining({ color: 'primary', icon: 'fiber_new' }),
    );
    const customer = columns.find((column) => column.field === 'customer') as unknown as ValuesColumn;
    expect(customer.option).toEqual(expect.objectContaining({ valueField: 'id', displayField: 'name' }));
    expect(typeof customer.option.items).toBe('function');
    expect(typeof customer.option.views).toBe('function');
  });

  it('applies width, visibility, sort and filter flags of the configured columns', () => {
    const columns = sdGenericTableColumns(
      schema({
        list: {
          columns: [
            { key: 'amount', width: 120, visible: false, sortable: false, filterable: false },
            { key: 'meta' },
            { key: 'gone' },
          ],
        },
      }),
      deps,
    );
    expect(
      columns.map((column) => column.field),
      'json is allowed when configured; unknown keys are skipped',
    ).toEqual(['amount', 'meta']);
    expect(columns[0]).toEqual(
      expect.objectContaining({
        width: '120px',
        invisible: true,
        sortable: false,
        filter: { disabled: true },
      }),
    );
    expect(columns[1]!.type).toBe('string');
    expect(
      (columns[1] as unknown as { transform(value: unknown, row: object): string }).transform({ a: 1 }, {}),
    ).toBe('{"a":1}');
  });

  it('builds the search filters from list.externalFilters, with their default value and operator', () => {
    const filters = sdGenericSearchFilters(
      schema({
        list: {
          externalFilters: [
            { key: 'code', operator: 'EQUAL', default: 'SO', required: true },
            { key: 'due' },
            { key: 'status', default: ['NEW'] },
            { key: 'customer' },
            { key: 'paid' },
            { key: 'gone' },
          ],
        },
      }),
      deps,
    );
    expect(filters.map((filter) => [filter.field, filter.type])).toEqual([
      ['code', 'string'],
      ['due', 'daterange'],
      ['status', 'values'],
      ['customer', 'lazy-values'],
      ['paid', 'boolean'],
    ]);
    expect(filters[0]).toEqual(
      expect.objectContaining({ title: 'Code', default: 'SO', defaultOperator: 'EQUAL', required: true }),
    );
    expect(filters[2]).toEqual(expect.objectContaining({ default: ['NEW'] }));
    expect(
      filters.some((filter) => filter.hidden || filter.invisible),
      'configured filters show at once',
    ).toBe(false);
  });

  it('links the first visible column that is not a server field to the record', () => {
    const open = vi.fn();
    const withId = schema({
      general: {
        label: 'Order',
        properties: [
          { key: 'id', label: 'Id', dataType: 'string', system: true },
          ...schema().general.properties,
        ],
      },
      list: { columns: [{ key: 'id' }, { key: 'note', visible: false }, { key: 'code' }, { key: 'amount' }] },
    });
    const columns = sdGenericTableColumns(withId, deps, open);
    expect(links(columns).map(({ field }) => field)).toEqual(['code']);
    links(columns)[0]!.click('SO1', { id: '1', code: 'SO1' });
    expect(open).toHaveBeenCalledExactlyOnceWith({ id: '1', code: 'SO1' });
    expect(links(sdGenericTableColumns(withId, deps)), 'no link without open').toEqual([]);
  });
});
