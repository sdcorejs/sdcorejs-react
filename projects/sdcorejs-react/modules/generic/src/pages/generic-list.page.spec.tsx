import '@testing-library/jest-dom/vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SdI18n } from '../../../../core/index.js';
import {
  ALL_CODES,
  button,
  codeOf,
  createAdapter,
  open,
  PROPERTIES,
  recordLink,
  schemaOf,
} from '../generic.harness.js';
import type { SdGenericEntityConfiguration, SdGenericRecord, SdGenericSchema } from '../models/index.js';
import { SdGenericScope } from '../registry/generic-scope.js';
import { SdGenericDataService, type SdGenericAccess } from '../services/index.js';
import { genericTableOption } from './generic-list.table.js';

const LIST = '/generic/tms/order';
const t = ((key: string) => key) as unknown as SdI18n['t'];

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});

/** The option of the table without a page around it. */
function optionOf(
  schema: SdGenericSchema = schemaOf(),
  {
    denied = [],
    configuration,
  }: { denied?: string[]; configuration?: Partial<SdGenericEntityConfiguration> } = {},
) {
  const adapter = createAdapter(schema, [{ id: '1', code: 'SO1', amount: 5 }]);
  const refused = (action: string | undefined) => !action || !denied.includes(action);
  const access: SdGenericAccess = {
    loaded: true,
    can: refused,
    hides: (action) => !!configuration?.hiddenDefaults?.some((hidden) => hidden === action),
    allows: (action) =>
      refused(action) && !configuration?.hiddenDefaults?.some((hidden) => hidden === action),
    canCode: refused,
  };
  const calls = {
    reload: vi.fn(),
    open: vi.fn(),
    remove: vi.fn(),
    run: vi.fn(),
  };
  const option = genericTableOption({
    schema,
    configuration: configuration && { module: 'tms', entity: 'order', ...configuration },
    data: new SdGenericDataService(new SdGenericScope({ adapters: [adapter] })),
    access,
    t,
    ...calls,
  });
  const links = option.columns.flatMap((column) =>
    'click' in column && column.click ? [{ field: column.field, click: column.click }] : [],
  );
  return { adapter, option, links, ...calls };
}

describe('the table of a schema', () => {
  it('has its columns, orders, filters and pages', async () => {
    const { adapter, option } = optionOf(
      schemaOf({
        list: {
          columns: [{ key: 'code' }, { key: 'amount', visible: false }],
          orders: [{ field: 'code', direction: 'DESC' }],
          externalFilters: [{ key: 'code', default: 'SO' }],
          pageSize: 50,
        },
      }),
    );
    expect(option.key).toBe('sd-generic.tms.order');
    expect(option.columns.map((column) => [column.field, !!column.invisible])).toEqual([
      ['code', false],
      ['amount', true],
    ]);
    expect(option.paginate).toEqual({ pageSize: 50 });
    expect(option.filter?.search).toMatchObject({
      hideTerm: true,
      filters: [{ field: 'code', default: 'SO' }],
    });
    expect(option.export).toBeUndefined();
    const filters = [{ field: 'code', operator: 'CONTAIN' as const, data: 'SO' }];
    const items = option.items as unknown as (raw: object, req: object) => Promise<unknown>;
    expect(await items({}, { pageNumber: 2, pageSize: 20, filters })).toEqual({
      items: [{ id: '1', code: 'SO1', amount: 5 }],
      total: 1,
    });
    expect(adapter.query).toHaveBeenLastCalledWith('order', {
      pageNumber: 2,
      pageSize: 20,
      filters,
      orders: [{ field: 'code', direction: 'DESC' }],
    });
    await items({}, { pageNumber: 0, pageSize: 20, orders: [{ field: 'amount', direction: 'ASC' }] });
    expect(adapter.query.mock.lastCall?.[1].orders).toEqual([{ field: 'amount', direction: 'ASC' }]);
  });

  it('opens a record from its first own column, and repeats no detail, edit or delete on the rows', () => {
    const detail = optionOf();
    expect(detail.option.commands).toEqual([]);
    expect(detail.links.map(({ field }) => field)).toEqual(['code']);
    detail.links[0]!.click('SO1', { id: '1', code: 'SO1' });
    expect(detail.open).toHaveBeenCalledExactlyOnceWith('detail', '1');
    const update = optionOf(schemaOf(), { denied: ['detail'] });
    update.links[0]!.click('SO1', { id: '1', code: 'SO1' });
    expect(update.open).toHaveBeenCalledExactlyOnceWith('update', '1');
    expect(optionOf(schemaOf(), { denied: ['detail', 'update'] }).links).toEqual([]);
  });

  it('asks the primary key of the entity for the record', () => {
    const {
      option,
      links,
      open: opened,
    } = optionOf(schemaOf({ general: { label: 'Order', primaryKey: 'code', properties: PROPERTIES } }));
    expect(option.rowKey).toBe('code');
    links[0]!.click('SO1', { id: '1', code: 'SO1' });
    expect(opened).toHaveBeenCalledExactlyOnceWith('detail', 'SO1');
  });

  it('exports only when the schema allows it and the entity does not hide it', () => {
    const schema = schemaOf({ list: { export: true } });
    expect(optionOf(schema).option.export).toEqual({ visible: 'EXCEL', fileName: 'tms-order' });
    expect(optionOf(schema, { configuration: { hiddenDefaults: ['export'] } }).option.export).toBeUndefined();
  });

  it('has the commands of the application behind their permission and their condition', () => {
    const run = vi.fn();
    const { option, run: ran } = optionOf(schemaOf(), {
      denied: ['REJECT'],
      configuration: {
        hiddenDefaults: ['delete'],
        rowCommands: [
          {
            id: 'approve',
            label: 'Approve',
            icon: 'check',
            permission: 'APPROVE',
            visible: ({ row }) => row?.['code'] === 'SO1',
            run,
          },
          { id: 'reject', label: 'Reject', permission: 'REJECT', run },
        ],
        bulkActions: [
          { id: 'close', label: 'Close', run },
          { id: 'never', label: 'Never', visible: () => false, run },
        ],
      },
    });
    expect(option.commands?.map((command) => 'title' in command && command.title)).toEqual(['Approve']);
    const approve = option.commands![0] as unknown as {
      hidden: (row: SdGenericRecord) => boolean;
      click: (row: SdGenericRecord) => void;
    };
    expect(approve.hidden({ code: 'SO1' })).toBe(false);
    expect(approve.hidden({ code: 'SO2' })).toBe(true);
    approve.click({ id: '1' });
    expect(ran).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'approve' }), { row: { id: '1' } });
    const bulk = option.selector?.actions as unknown as {
      title: string;
      click: (rows: SdGenericRecord[]) => void;
    }[];
    expect(bulk.map(({ title }) => title)).toEqual(['Close']);
    bulk[0]!.click([{ id: '1' }, { id: '2' }]);
    expect(ran).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'close' }), {
      rows: [{ id: '1' }, { id: '2' }],
    });
  });

  it('has nothing to select when there is nothing to do with rows', () => {
    expect(optionOf(schemaOf(), { denied: ['delete'] }).option.selector).toBeUndefined();
  });
});

describe('the list screen', () => {
  it('shows its title as text', async () => {
    open(LIST, { schema: schemaOf({ list: { title: 'Orders <b>today</b>' } }) });
    const heading = await screen.findByRole('heading', { level: 1, name: 'Orders <b>today</b>' });
    expect(heading.querySelector('b')).toBeNull();
  });

  it('asks before it deletes, deletes one row after another and reads the list again', async () => {
    let running = 0;
    let peak = 0;
    const { adapter } = open(LIST, {
      prepare: ({ delete: remove }) =>
        remove.mockImplementation(async () => {
          peak = Math.max(peak, ++running);
          await new Promise((resolve) => setTimeout(resolve, 5));
          running--;
        }),
    });
    await recordLink('SO1');
    const pick = async () => {
      fireEvent.click(screen.getAllByRole('checkbox')[0]!);
      fireEvent.click(await button('Delete'));
      return screen.findByRole('dialog', { name: 'Delete record' });
    };
    let dialog = await pick();
    expect(within(dialog).getByText('Delete 2 selected records?')).toBeInTheDocument();
    const [cancel, accept] = within(dialog).getAllByRole('button').slice(-2);
    fireEvent.click(cancel!);
    await act(async () => undefined);
    expect(adapter.delete).not.toHaveBeenCalled();
    expect(accept).toBeDefined();

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    adapter.query.mockClear();
    await act(() => new Promise((resolve) => setTimeout(resolve, 320)));
    fireEvent.click(await button('Delete'));
    dialog = await screen.findByRole('dialog', { name: 'Delete record' });
    fireEvent.click(within(dialog).getAllByRole('button').at(-1)!);
    await waitFor(() => expect(adapter.query).toHaveBeenCalled());
    expect(adapter.delete.mock.calls).toEqual([
      ['order', '1'],
      ['order', '2'],
    ]);
    expect(peak).toBe(1);
    expect(await screen.findByText('Deleted.')).toBeInTheDocument();
  });

  it('says why rows could not be deleted, and goes on with the others', async () => {
    const { adapter } = open(LIST, {
      prepare: ({ delete: remove }) =>
        remove.mockImplementation(async (_entity, id) => {
          throw new Error(`${id} is in use`);
        }),
    });
    await recordLink('SO1');
    fireEvent.click(screen.getAllByRole('checkbox')[0]!);
    fireEvent.click(await button('Delete'));
    const dialog = await screen.findByRole('dialog', { name: 'Delete record' });
    fireEvent.click(within(dialog).getAllByRole('button').at(-1)!);
    expect(await screen.findByText('1 is in use')).toBeInTheDocument();
    expect(screen.getByText('2 is in use')).toBeInTheDocument();
    expect(adapter.delete).toHaveBeenCalledTimes(2);
  });

  it('tells about a broken configuration only to users who can repair it', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const stored = { ...schemaOf(), version: 2 };
    const first = open(LIST, { stored });
    const banner = await screen.findByRole('alert', { name: /configuration/i }).catch(() => null);
    expect(banner ?? (await screen.findByRole('button', { name: 'Open configuration' }))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open configuration' }));
    expect(first.visited).toEqual([LIST + '/configuration']);
    first.unmount();
    open(LIST, { stored, codes: ALL_CODES.filter((code) => code !== codeOf('configuration')) });
    await recordLink('SO1');
    expect(screen.queryByRole('button', { name: 'Open configuration' })).toBeNull();
  });

  it('has the buttons of the application, and says when one of them fails', async () => {
    const run = vi.fn(async () => {
      throw new Error('no printer');
    });
    const { adapter } = open(LIST, {
      codes: [...ALL_CODES, 'PRINT'],
      entity: {
        listActions: [
          { id: 'print', label: 'Print', icon: 'print', permission: 'PRINT', run },
          { id: 'secret', label: 'Secret', permission: 'SECRET', run },
          {
            id: 'refresh',
            label: 'Refresh',
            visible: ({ schema }) => schema.entity === 'order',
            run: ({ reload }) => reload(),
          },
        ],
      },
    });
    await recordLink('SO1');
    expect(screen.queryByRole('button', { name: 'Secret' })).toBeNull();
    fireEvent.click(await button('Print'));
    expect(await screen.findByText('no printer')).toBeInTheDocument();
    adapter.query.mockClear();
    fireEvent.click(await button('Refresh'));
    await waitFor(() => expect(adapter.query).toHaveBeenCalledOnce());
  });

  it('keeps a heading and says what is wrong when there is no schema', async () => {
    open(LIST, {
      prepare: ({ schema }) => schema.mockRejectedValue(new Error('the backend is away')),
    });
    expect(await screen.findByText('the backend is away')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'order' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create' })).toBeNull();
  });

  it('names the module without an adapter', async () => {
    open('/generic/wms/stock', { permission: false });
    expect(await screen.findByText('No adapter is registered for module wms.')).toBeInTheDocument();
  });
});
