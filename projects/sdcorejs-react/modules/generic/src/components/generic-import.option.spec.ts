import { describe, expect, it, vi } from 'vitest';
import type { SdI18n } from '../../../../core/index.js';
import { sdGenericImportColumns } from '../core/index.js';
import { schemaOf } from '../generic.harness.js';
import type { SdGenericImportRowResult } from '../services/index.js';
import { genericImportOption } from './generic-import.option.js';

const schema = schemaOf({}, [
  { key: 'code', label: 'Code', dataType: 'string', validation: { required: true } },
  { key: 'amount', label: 'Amount', dataType: 'number' },
  {
    key: 'status',
    label: 'Status',
    dataType: 'enum',
    enums: [
      { value: 'NEW', label: 'New' },
      { value: 'DONE', label: 'Done' },
    ],
  },
]);
const t = ((key: string, params?: object) =>
  params
    ? `${key.split('.').at(-1)} ${Object.values(params).join(' ')}`
    : key.split('.').at(-1)) as SdI18n['t'];

function setup(results: SdGenericImportRowResult[]) {
  const run = vi.fn(async () => results);
  const notify = { success: vi.fn() };
  const onImported = vi.fn();
  const option = genericImportOption({
    schema,
    importer: { columns: sdGenericImportColumns, run },
    t,
    notify,
    onImported,
  });
  const accept = (rows: Record<string, unknown>[]) =>
    option.accept(rows, { file: new File([], 'orders.xlsx') });
  return { option, run, notify, onImported, accept };
}

describe('the Excel import of an entity', () => {
  it('has the import columns of the schema in its template', () => {
    const { option } = setup([]);
    expect(option.title).toBe('title Order');
    expect(option.fileName).toBe('tms-order');
    expect(option.columns.map(({ field, title, type, required }) => [field, title, type, required])).toEqual([
      ['code', 'Code', 'string', true],
      ['amount', 'Amount', 'number', false],
      ['status', 'Status', 'string', false],
    ]);
    expect(option.columns[2]!.description).toBe('New, Done');
  });

  it('saves the rows, counts them, and answers with the errors at their rows', async () => {
    const { accept, run, notify, onImported } = setup([
      { index: 0, status: 'created', errors: [] },
      { index: 1, status: 'updated', errors: [] },
      { index: 2, status: 'error', errors: [{ key: 'status', code: 'enum-unknown', value: 'Lost' }] },
      { index: 3, status: 'error', errors: [], message: 'duplicate' },
    ]);
    const rows = [{ code: 'A' }, { code: 'B' }, { code: 'C', status: 'Lost' }, { code: 'D' }];
    expect(await accept(rows)).toEqual([
      { idx: 2, errorMessage: 'enum-unknown Status Lost' },
      { idx: 3, errorMessage: 'duplicate' },
    ]);
    expect(run).toHaveBeenCalledExactlyOnceWith(schema, rows);
    expect(notify.success).toHaveBeenCalledExactlyOnceWith('created: 1 · updated: 1');
    expect(onImported).toHaveBeenCalledOnce();
  });

  it('keeps text of the file and of the backend as text', async () => {
    const { accept } = setup([
      { index: 0, status: 'error', errors: [], message: '<img src=x onerror=alert(1)>' },
      { index: 1, status: 'error', errors: [{ key: 'amount', code: 'number-invalid', value: '<b>"5"</b>' }] },
    ]);
    expect(await accept([{ code: 'A' }, { code: 'B' }])).toEqual([
      { idx: 0, errorMessage: '&lt;img src=x onerror=alert(1)&gt;' },
      { idx: 1, errorMessage: 'number-invalid Amount &lt;b&gt;&quot;5&quot;&lt;/b&gt;' },
    ]);
  });

  it('reports no success when nothing was saved', async () => {
    const { accept, notify, onImported } = setup([
      { index: 0, status: 'error', errors: [], message: 'denied' },
    ]);
    await accept([{ code: 'A' }]);
    expect(notify.success).not.toHaveBeenCalled();
    expect(onImported).not.toHaveBeenCalled();
  });
});
