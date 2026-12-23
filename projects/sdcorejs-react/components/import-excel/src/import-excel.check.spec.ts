// Adapted from SDCoreJS Angular v19 at 085d4788d (components/import-excel/src/*.spec.ts), MIT.
import { describe, expect, it, vi } from 'vitest';
import { EN_MESSAGES } from '../../../i18n/index.js';
import { SdDateTimeService } from '../../../services/date-time/index.js';
import { addMessages, plainText, readItems, statusOf } from './import-excel.check.js';
import type { SdImportExcelOption, SdUploadExcelColumn } from './import-excel.model.js';

type Row = Record<string, unknown>;
const t = ((key: keyof typeof EN_MESSAGES, params: Row = {}) =>
  EN_MESSAGES[key].replace(/\{(\w+)\}/g, (_, name: string) => String(params[name]))) as never;
const accept = () => {};
const title: Row = { field: 'title' };
async function read(rows: Row[], option: Partial<SdImportExcelOption<Row>>, zone?: string, limit = 1000) {
  const dates = new SdDateTimeService(zone);
  const items = await readItems(rows, { columns: [], accept, ...option }, t, dates, limit);
  if (typeof items === 'string') throw new Error(items);
  return items;
}
/** The value or the error of one cell. */
async function cell(column: Partial<SdUploadExcelColumn> & { type: string }, value: unknown, zone?: string) {
  const [item] = await read(
    [title, { a: value }],
    { columns: [{ field: 'a', title: 'A', ...column } as SdUploadExcelColumn] },
    zone,
  );
  return item!.meta.error['a'] ?? item!.data['a'];
}

describe('rows', () => {
  it('leaves out the titles and the descriptions and keeps the numbers of the file', async () => {
    const columns: SdUploadExcelColumn[] = [{ field: 'a', title: 'A', type: 'string' }];
    const [first] = await read([title, { a: 'x' }], { columns });
    expect(first!.meta).toMatchObject({ excelIndex: 3, origin: { a: 'x' } });
    const described = [{ ...columns[0]!, description: 'Code' }];
    const [second] = await read([title, title, { a: 'y' }], { columns: described });
    expect(second).toMatchObject({ data: { a: 'y' }, meta: { excelIndex: 4 } });
  });
  it('refuses an empty file and too many rows', async () => {
    await expect(read([title], {})).rejects.toThrow('no data');
    await expect(read([title, {}, {}], {}, undefined, 1)).rejects.toThrow('1');
  });
  it('changes rows before the checks', async () => {
    const [item] = await read([title, { a: ' x ' }], {
      columns: [{ field: 'a', title: 'A', type: 'string', maxlength: 1 }],
      transform: async (items) =>
        items.map((row) => ({ ...row, data: { ...row.data, a: String(row.data['a']).trim() } })),
    });
    expect(item).toMatchObject({ data: { a: 'x' }, meta: { origin: { a: ' x ' }, errorMessages: [] } });
  });
});

describe('cells', () => {
  it('reads text', async () => {
    expect(await cell({ type: 'string' }, 12)).toBe('12');
    expect(await cell({ type: 'string' }, null)).toBe('');
    expect(await cell({ type: 'string', required: true }, null)).toBe('Required data');
    expect(await cell({ type: 'string', minlength: 3 }, 'ab')).toContain('3');
    expect(await cell({ type: 'string', maxlength: 1 }, 'ab')).toContain('1');
    // The pattern covers all of the text.
    expect(await cell({ type: 'string', pattern: '\\d{2}|x' }, '12')).toBe('12');
    expect(await cell({ type: 'string', pattern: '\\d{2}|x' }, '123')).toContain('123');
    expect(await cell({ type: 'string', defaultValue: 'new' }, null)).toBe('new');
  });
  it('reads numbers, and zero is one', async () => {
    const column = { type: 'number', required: true, min: 0, max: 10 } as const;
    expect(await cell(column, 0)).toBe(0);
    expect(await cell(column, '7.5')).toBe(7.5);
    expect(await cell(column, -1)).toContain('-1');
    expect(await cell(column, 11)).toContain('10');
    expect(await cell(column, 'many')).toContain('many');
    expect(await cell({ type: 'number', min: 1 }, null)).toBeUndefined();
  });
  it('reads yes and no', async () => {
    const column = { type: 'bool', required: true } as const;
    expect(await cell(column, false)).toBe(false);
    expect(await cell(column, ' TRUE ')).toBe(true);
    expect(await cell(column, 0)).toBe(false);
    expect(await cell(column, 'maybe')).toContain('true, false');
    expect(await cell({ type: 'bool' }, null)).toBeUndefined();
  });
  it('reads one of a list, and a list', async () => {
    const column = { type: 'values' as const, values: [1, 'B'], checkValueInArray: true };
    expect(await cell(column, '1')).toBe('1');
    expect(await cell(column, 'C')).toContain('1, B');
    expect(await cell({ type: 'values', values: [] }, true)).toContain('true');
    const list = {
      type: 'array',
      divideString: ';',
      unitString: 'codes',
      minlength: 1,
      maxlength: 2,
    } as const;
    expect(await cell(list, 'a; b;')).toBe('a; b;');
    expect(await cell(list, 'a;b;c')).toContain('2');
    expect(await cell(list, null)).toContain('1');
  });
  it('reads dates as clocks of the zone', async () => {
    const zone = 'Asia/Ho_Chi_Minh';
    const column = { type: 'date', format: 'dd/MM/yyyy' } as const;
    const stored = new Date(Date.UTC(1960, 4, 20));
    // Vietnam was at UTC+8 then.
    expect(await cell(column, stored, zone)).toBe('1960-05-19T16:00:00.000Z');
    expect(await cell(column, '20/05/1960', zone)).toEqual(new Date('1960-05-19T16:00:00Z'));
    expect(await cell(column, stored)).toBe(new Date(1960, 4, 20).toISOString());
    const time = (await cell({ type: 'time', format: 'HH:mm' }, '08:30', zone)) as Date;
    expect(new SdDateTimeService(zone).toFormat(time, 'HH:mm')).toBe('08:30');
  });
  it('refuses dates that do not exist or are out of range', async () => {
    const column = {
      type: 'date',
      format: 'dd/MM/yyyy',
      minDate: new Date(2026, 0, 1),
      maxDate: new Date(2026, 11, 31),
    } as const;
    expect(await cell(column, '31/04/2026')).toContain('31/04/2026');
    expect(await cell(column, '1/4/2026')).toContain('dd/MM/yyyy');
    expect(await cell(column, 45000)).toContain('45000');
    expect(await cell(column, '31/12/2025')).toContain('01/01/2026');
    expect(await cell(column, '01/01/2027')).toContain('31/12/2026');
    expect(await cell(column, '01/04/2026')).toEqual(new Date(2026, 3, 1));
    expect(await cell({ type: 'date' }, 'soon')).toContain('soon');
    expect(await cell({ type: 'date' }, '12/31/2026')).toContain('dd/MM/yyyy');
    expect(await cell({ type: 'date' }, '1/2/2026')).toContain('dd/MM/yyyy');
    expect(await cell({ type: 'datetime', format: 'dd/MM/yyyy HH:mm' }, '01/04/2026 24:10')).toContain(
      '24:10',
    );
  });
  it('leaves out hidden columns', async () => {
    expect(await cell({ type: 'string', required: true, hidden: () => true }, null)).toBeNull();
  });
});

describe('checks of the application', () => {
  const columns: SdUploadExcelColumn[] = [
    { field: 'a', title: '<A>', type: 'number', required: true },
    { field: 'b', title: 'B', type: 'date' },
  ];
  it('checks each correct row once', async () => {
    const validateItem = vi.fn(async ({ a }: Row) => {
      if (a === 3) throw new Error('No <access>');
      return a === 2 ? { warningMessage: 'Twice' } : undefined;
    });
    const validateItems = vi.fn();
    const rows = [title, { a: 1, b: new Date(0) }, { a: 2 }, { a: 3 }, { a: null }];
    const items = await read(rows, { columns, validateItem, validateItems });
    expect(validateItem.mock.calls.map(([row]) => row['a'])).toEqual([1, 2, 3]);
    expect(items.map(statusOf)).toEqual(['SUCCESS', 'WARNING', 'ERROR', 'ERROR']);
    // Text of an error is not HTML, and neither is a title.
    expect(items[2]!.meta.errorMessages).toEqual(['No &lt;access&gt;']);
    expect(items[3]!.meta.errorMessages[0]).toMatch(/^<strong>\[&lt;A&gt;\]<\/strong> /);
    expect(plainText(items[3]!.meta.errorMessages[0]!)).toBe('[<A>] Required data');
    expect(validateItems).not.toHaveBeenCalled();
  });
  it('compares all rows when each of them is correct', async () => {
    const items = await read([title, { a: 1 }, { a: 1 }], {
      columns,
      validateItems: async (all) => [
        { idx: 1, errorMessage: `Same as ${all.length - 1}` },
        { idx: 9, errorMessage: 'Nowhere' },
      ],
    });
    expect(items.map(({ meta }) => meta.errorMessages)).toEqual([[], ['Same as 1']]);
  });
  it('replaces messages without touching the rows before', async () => {
    const [item] = await read([title, { a: 'x' }], { columns });
    const [next] = addMessages([item!], [{ idx: 0, warningMessage: 'Late' }], true);
    expect(next!.meta).toMatchObject({ error: {}, errorMessages: [], warningMessages: ['Late'] });
    expect(item!.meta.errorMessages).toHaveLength(1);
  });
});
