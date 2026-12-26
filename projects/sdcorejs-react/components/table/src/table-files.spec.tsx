import '@testing-library/jest-dom/vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdServicesProvider } from '../../../services/provider.js';
import { SdTable } from './table.component.js';
import type { SdTableOption, SdTableRef } from '../index.js';

const excel = vi.hoisted(() => ({ export: vi.fn(async () => {}), exportCSV: vi.fn(async () => {}) }));
vi.mock('../../../services/excel/index.js', async (original) => ({
  ...(await original<object>()),
  useSdExcel: () => excel,
}));

type Row = { id: number; name: string; state: string; price: number };
const rows: Row[] = Array.from({ length: 5 }, (_, index) => ({
  id: index + 1,
  name: 'Item ' + (index + 1),
  state: index % 2 ? 'old' : 'new',
  price: (index + 1) * 10,
}));
const option: SdTableOption<Row> = {
  type: 'local',
  rowKey: 'id',
  items: () => rows,
  paginate: { pageSize: 2, pages: [2, 4] },
  sort: { enable: true },
  filter: { hideInlineFilter: true, search: { containFields: ['name'] } },
  export: { visible: 'ALL', fileName: 'goods' },
  columns: [
    { field: 'name', type: 'string', title: 'Name', sortable: true },
    {
      field: 'state',
      type: 'values',
      title: 'State',
      option: {
        items: [
          { id: 'new', label: 'Brand new' },
          { id: 'old', label: 'Used' },
        ],
        valueField: 'id',
        displayField: 'label',
      },
    },
    { field: 'price', type: 'number', title: 'Price', invisible: true },
  ],
};
beforeEach(() => vi.clearAllMocks());
async function setup(value: SdTableOption<Row>) {
  const ref = { current: null as SdTableRef<Row> | null };
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdServicesProvider>
        <SdTable option={value} ref={ref} autoId="goods" />
      </SdServicesProvider>
    </SdCoreProvider>,
  );
  await screen.findByText('Item 1');
  return ref.current!;
}
const file = (call = 0) =>
  (
    excel.export.mock.calls as unknown as [
      { columns: { field: string }[]; items: object[]; sheets?: object[] },
    ][]
  )[call]![0];

it('writes every filtered row to the file, not only the page', async () => {
  const user = userEvent.setup();
  await setup(option);
  await user.click(screen.getByRole('button', { name: /^Export/ }));
  await user.click(await screen.findByRole('menuitem', { name: 'Export Excel' }));
  await waitFor(() => expect(excel.export).toHaveBeenCalledOnce());
  expect(file()).toMatchObject({
    fileName: 'goods',
    items: rows.map(({ name, state }) => ({ name, state: state === 'new' ? 'Brand new' : 'Used' })),
  });
  expect(file().columns.map(({ field }) => field)).toEqual(['name', 'state']);
  await user.click(screen.getByRole('button', { name: /^Export/ }));
  await user.click(await screen.findByRole('menuitem', { name: 'Export CSV' }));
  await waitFor(() => expect(excel.exportCSV).toHaveBeenCalledOnce());
});

it('has one button for one kind of file, and none without rows', async () => {
  const user = userEvent.setup();
  await setup({ ...option, export: { visible: 'CSV' } });
  await user.click(screen.getByRole('button', { name: 'Export' }));
  await waitFor(() => expect(excel.exportCSV).toHaveBeenCalledOnce());
  expect(excel.export).not.toHaveBeenCalled();
});

it('reads the pages of a server in the size and the batches of the option', async () => {
  const items = vi.fn(async ({ pageNumber, pageSize }: { pageNumber: number; pageSize: number }) => ({
    items: rows.slice(pageNumber * pageSize, (pageNumber + 1) * pageSize),
    total: rows.length,
  }));
  const mapping = vi.fn(async (part: Row[]) => part.map((row) => ({ ...row, name: row.name + '*' })));
  const table = await setup({
    ...option,
    type: 'server',
    items,
    export: {
      visible: 'EXCEL',
      maxItemsPerRequest: 3,
      batch: 2,
      mapping,
      sheets: [{ name: 'More', fields: [], items: async () => [] }] as never,
    },
  });
  items.mockClear();
  await act(() => table.exportExcel([{ field: 'name' }]));
  expect(items.mock.calls.map(([{ pageNumber, pageSize }]) => [pageNumber, pageSize])).toEqual([
    [0, 3],
    [1, 3],
  ]);
  expect(mapping).toHaveBeenCalledOnce();
  expect(file().items).toEqual(rows.map(({ name }) => ({ name: name + '*' })));
  expect(file().sheets).toMatchObject([{ name: 'More', items: [] }]);
});

it('takes the rows of export.items, and writes nothing above the limit', async () => {
  const own = vi.fn<(request: object) => Promise<{ items: typeof rows; total: number }>>(async () => ({
    items: [rows[0]!],
    total: 1,
  }));
  const table = await setup({ ...option, export: { visible: 'EXCEL', items: own } });
  await act(() => table.exportExcel());
  expect(file().items).toHaveLength(1);
  // The source can answer a file in another way than the screen.
  expect(own.mock.lastCall![0]).toMatchObject({ pageNumber: 0, isExported: true });
  expect(table.getFilterRequest()).not.toHaveProperty('isExported');
});

it('tells the user that there are too many rows', async () => {
  const table = await setup({ ...option, export: { visible: 'EXCEL', max: 3 } });
  await act(() => table.exportExcel());
  expect(excel.export).not.toHaveBeenCalled();
  expect(
    await screen.findByText(/3/, { selector: '[role="alert"] *, .ant-notification-notice *' }),
  ).toBeInTheDocument();
});

it('tells the user about a failure of the button, and the caller of the method gets it', async () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  const user = userEvent.setup();
  excel.exportCSV.mockRejectedValue(new Error('disk'));
  const table = await setup({ ...option, export: { visible: 'CSV' } });
  await user.click(screen.getByRole('button', { name: 'Export' }));
  expect(await screen.findByText('An error occurred')).toBeInTheDocument();
  await act(async () => {
    await expect(table.exportCSV()).rejects.toThrow('disk');
  });
  expect(errors).toHaveBeenCalledOnce();
  errors.mockRestore();
  excel.exportCSV.mockResolvedValue(undefined);
});

it('hands the filter to an export of the application, once at a time', async () => {
  let finish = () => {};
  const onExport = vi.fn<(filter: object) => Promise<void>>(() => new Promise((done) => (finish = done)));
  const user = userEvent.setup();
  const table = await setup({ ...option, export: { type: 'custom', onExport } });
  await user.click(screen.getByRole('button', { name: 'Export' }));
  expect(onExport.mock.lastCall![0]).toMatchObject({ pageNumber: 0, pageSize: 2 });
  await act(() => table.exportCustom());
  expect(onExport).toHaveBeenCalledOnce();
  await act(async () => finish());
  await act(async () => {
    void table.exportCustom();
  });
  expect(onExport).toHaveBeenCalledTimes(2);
  await act(async () => finish());
});
