import { describe, expect, it } from 'vitest';
import type { SdTableColumn } from './table.types.js';
import {
  clampWidth,
  columnWidths,
  configuredColumns,
  defaultConfiguredTable,
  hasCustomSetup,
  leafColumns,
  sameColumnSetup,
  tableLayout,
  widthFromInput,
  widthPx,
  withColumnWidth,
  type ConfiguredColumn,
  type ConfiguredTable,
} from './table-layout.js';

type Row = { code: string; name: string; note: string; price: number; amount: number };
const columns: SdTableColumn<Row>[] = [
  { field: 'code', type: 'string', title: 'Code', width: '100px', fixed: true },
  { field: 'name', type: 'string', title: { title: 'Name', templateRef: () => 'Customer' } },
  {
    type: 'children',
    field: 'value',
    title: 'Value',
    children: [
      { field: 'price', type: 'number', title: 'Price', width: '80px' },
      { field: 'amount', type: 'number', title: 'Amount', invisible: true },
    ],
  },
  { field: 'note', type: 'string', title: 'Note', invisible: true, cell: { truncate: { enable: true } } },
];
const fields = (list: readonly { field: string }[]) => list.map(({ field }) => field);
/** The default setup with changes on some columns. */
const setup = (changes: Record<string, Partial<ConfiguredColumn>> = {}): ConfiguredTable => ({
  columns: defaultConfiguredTable(columns).columns!.map((column) => ({
    ...column,
    ...changes[column.origin.field],
  })),
});
const all = { visible: {} };

describe('setup of the columns', () => {
  it('lists the configurable columns with their origin, a group as one', () => {
    const list = defaultConfiguredTable([
      ...columns,
      { field: 'price', type: 'number', title: 'Secret', hidden: true },
    ]).columns!;
    expect(list.map(({ origin }) => origin.field)).toEqual(['code', 'name', 'value', 'note']);
    expect(list[0]).toMatchObject({
      origin: { field: 'code', title: 'Code', width: '100px', fixed: true },
      title: 'Code',
      width: '100px',
      fixed: true,
    });
    expect(list[3]).toMatchObject({ invisible: true, truncate: true, origin: { truncate: true } });
  });

  it('keeps the changes of the user, drops columns that are gone and puts new ones last', () => {
    const stored = setup({ name: { title: 'Client' }, note: { invisible: false } });
    stored.columns!.reverse();
    const now = [
      ...columns.filter(({ field }) => field !== 'code'),
      { field: 'extra' as never, type: 'string' as const, title: 'Extra' },
    ];
    const list = configuredColumns(now, stored);
    expect(list.map(({ origin, title, invisible }) => [origin.field, title, !!invisible])).toEqual([
      ['note', 'Note', false],
      ['value', 'Value', false],
      ['name', 'Client', false],
      ['extra', 'Extra', false],
    ]);
  });

  it('lets a value nobody changed follow the option, such as a title in another language', () => {
    const stored = setup({ code: { width: '140px' } });
    const now = columns.map((column) =>
      column.field === 'code' ? { ...column, title: 'Mã', fixed: false } : column,
    );
    expect(configuredColumns(now, stored)[0]).toMatchObject({ title: 'Mã', width: '140px', fixed: false });
  });

  it('compares setups by the table they build', () => {
    expect(sameColumnSetup(undefined, { columns: [] })).toBe(true);
    // An empty title or width shows the original one.
    expect(sameColumnSetup(setup(), setup({ code: { title: '', width: undefined } }))).toBe(true);
    expect(sameColumnSetup(setup(), setup({ code: { fixed: false } }))).toBe(false);
    expect(sameColumnSetup(setup(), { columns: [...setup().columns!].reverse() })).toBe(false);
  });
});

describe('hasCustomSetup', () => {
  const option = { columns };
  it('is false for the defaults, for nothing stored and for values set back', () => {
    expect(hasCustomSetup(option, undefined, all)).toBe(false);
    expect(hasCustomSetup(option, setup(), all)).toBe(false);
    expect(hasCustomSetup(option, setup({ code: { title: '', width: '' } }), all)).toBe(false);
  });

  it.each<[string, Record<string, Partial<ConfiguredColumn>>]>([
    ['hidden', { name: { invisible: true } }],
    ['shown', { note: { invisible: false } }],
    ['renamed', { name: { title: 'Client' } }],
    ['resized', { code: { width: '120px' } }],
    ['no longer fixed', { code: { fixed: false } }],
    ['no longer shortened', { note: { truncate: false } }],
  ])('is true for a column that is %s', (_, changes) => {
    expect(hasCustomSetup(option, setup(changes), all)).toBe(true);
  });

  it('is true for another order and for the width of a column inside a group', () => {
    expect(hasCustomSetup(option, { columns: [...setup().columns!].reverse() }, all)).toBe(true);
    expect(hasCustomSetup(option, { ...setup(), childWidths: { price: '90px' } }, all)).toBe(true);
    expect(hasCustomSetup(option, { ...setup(), childWidths: { price: '80px' } }, all)).toBe(false);
  });

  it('ignores columns the application added, removed or renamed since', () => {
    const now = [
      { field: 'extra' as never, type: 'string' as const, title: 'Extra' },
      ...columns
        .filter(({ field }) => field !== 'name')
        .map((column) => (column.field === 'code' ? { ...column, title: 'No.' } : column)),
    ];
    expect(hasCustomSetup({ columns: now }, setup(), all)).toBe(false);
  });

  it('counts the filters and the filter form only when the user can change them', () => {
    const filter = {
      search: {
        filters: [
          { field: 'a', title: 'A', type: 'string' as const },
          { field: 'b', title: 'B', type: 'string' as const, required: true },
          { field: 'c', title: 'C', type: 'string' as const, hidden: true },
        ],
      },
    };
    const custom = (
      own: object,
      stored: { visible?: Record<string, boolean>; mode?: 'query-bar' | 'search-bar' },
    ) => hasCustomSetup({ columns, filter: { ...filter, ...own } }, undefined, { visible: {}, ...stored });
    expect(custom({}, { visible: { a: false } })).toBe(true);
    expect(custom({}, { visible: { a: true, b: false, c: false } })).toBe(false);
    expect(custom({}, { mode: 'query-bar' })).toBe(true);
    expect(custom({}, { mode: 'search-bar' })).toBe(false);
    expect(custom({ modeSelectable: false }, { mode: 'query-bar' })).toBe(false);
    expect(custom({ disabled: true }, { visible: { a: false }, mode: 'query-bar' })).toBe(false);
  });
});

describe('tableLayout', () => {
  it('draws the option without a setup, and a group with the columns it shows', () => {
    const { headers, shown, grouped } = tableLayout(columns);
    expect(fields(headers)).toEqual(['code', 'name', 'value']);
    expect(fields(shown)).toEqual(['code', 'name', 'price']);
    expect(grouped).toBe(true);
  });

  it('draws the setup: order, visibility, title, width, fixed and shortened columns', () => {
    const stored = setup({
      code: { invisible: true },
      name: { title: 'Client', width: '200px', truncate: true },
      value: { fixed: true, title: 'Amounts' },
      note: { invisible: false },
    });
    stored.columns!.reverse();
    const { headers, shown } = tableLayout(columns, { ...stored, childWidths: { price: '120px' } });
    expect(fields(shown)).toEqual(['note', 'price', 'name']);
    expect(headers[1]).toMatchObject({ title: 'Amounts', fixed: true });
    // A fixed group fixes the columns in it.
    expect(shown[1]).toMatchObject({ fixed: true, width: '120px' });
    expect(shown[2]).toMatchObject({
      title: { title: 'Client', templateRef: expect.any(Function) },
      width: '200px',
      cell: { truncate: { enable: true } },
    });
  });

  it('leaves out a group without columns and gives the same leaves for the same list', () => {
    const group = { type: 'children' as const, field: 'g', title: 'G', children: [] };
    expect(tableLayout([columns[0]!, group])).toMatchObject({ grouped: false, shown: [{ field: 'code' }] });
    expect(leafColumns(columns)).toBe(leafColumns(columns));
    expect(fields(leafColumns(columns))).toEqual(['code', 'name', 'price', 'amount', 'note']);
  });
});

describe('widths', () => {
  it('stores the width of a column, or of a column inside a group', () => {
    const first = withColumnWidth(columns, undefined, 'code', '150px');
    const second = withColumnWidth(columns, first, 'price', '95px');
    expect(second.childWidths).toEqual({ price: '95px' });
    expect(columnWidths(tableLayout(columns, second).shown)).toEqual({ code: '150px', price: '95px' });
  });

  it('reads px values and bare numbers', () => {
    expect(['120px', ' 80 ', '12.5PX', '', undefined, '20%', 'calc(1px)'].map(widthPx)).toEqual([
      120,
      80,
      12.5,
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('turns what was typed into a width', () => {
    expect(['120', '80px', '1e2', '0', '-5', '', null, 'abc', '20%', '10rem'].map(widthFromInput)).toEqual([
      '120px',
      '80px',
      '100px',
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      '20%',
      '10rem',
    ]);
  });

  it('keeps px widths in px limits', () => {
    expect(clampWidth('30.4px', '40px', '90px')).toBe('40px');
    expect(clampWidth('120px', '40px', '90px')).toBe('90px');
    expect(clampWidth('60.6px', '10%', '50vw')).toBe('61px');
    expect(clampWidth('20%', '40px')).toBe('20%');
    expect(clampWidth(undefined, '40px')).toBeUndefined();
  });
});
