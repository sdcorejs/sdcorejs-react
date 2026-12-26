import '@testing-library/jest-dom/vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdServicesProvider } from '../../../services/provider.js';
import { SdImportExcel, type SdImportExcelOption, type SdImportExcelRef } from '../index.js';

type Row = { code: string; amount: number; tags?: string };
type Saved = {
  columns: { field: string }[];
  items: Record<string, unknown>[];
  sheets?: { items: object[] }[];
};
const excel = vi.hoisted(() => ({
  upload: vi.fn(),
  export: vi.fn(async (option: unknown) => void option),
  generateTemplate: vi.fn(async (option: unknown) => void option),
}));
vi.mock('../../../services/excel/index.js', async (original) => ({
  ...(await original<object>()),
  useSdExcel: () => excel,
}));
const file = new File(['x'], 'orders.xlsx');
const titles = { code: 'Code', amount: 'Amount' };
const picks = (...rows: object[]) => excel.upload.mockResolvedValueOnce({ file, items: [titles, ...rows] });
const accept = vi.fn<SdImportExcelOption<Row>['accept']>();
const option: SdImportExcelOption<Row> = {
  accept,
  columns: [
    { field: 'code', title: 'Code', type: 'string', required: true },
    { field: 'amount', title: 'Amount', type: 'number', min: 1 },
    { field: 'tags', title: 'Tags', type: 'array', divideString: ';', unitString: 'tags' },
    { field: 'secret', title: 'Secret', type: 'string', hidden: true },
  ],
};
beforeEach(() => {
  vi.resetAllMocks();
  excel.export.mockResolvedValue(undefined);
  excel.generateTemplate.mockResolvedValue(undefined);
});

async function setup(value: Partial<SdImportExcelOption<Row>> = {}, onClosed?: () => void) {
  const ref = { current: null as SdImportExcelRef | null };
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <ConfigProvider theme={{ token: { motion: false } }}>
        <SdServicesProvider>
          <SdImportExcel ref={ref} option={{ ...option, ...value }} onClosed={onClosed} />
        </SdServicesProvider>
      </ConfigProvider>
    </SdCoreProvider>,
  );
  act(() => ref.current!.open());
  const dialog = await screen.findByRole('dialog', { name: value.title ?? 'Import Excel data' });
  // Each render gives a new handle.
  const latest = new Proxy({} as SdImportExcelRef, {
    get: (_, name) => Reflect.get(ref.current!, name) as unknown,
  });
  return { ref: latest, dialog, user: userEvent.setup() };
}
const choose = () => screen.getByRole('button', { name: 'Choose Excel file' });
const save = () => screen.getByRole('button', { name: 'Confirm & Save' });
const filter = (name: RegExp) => screen.getByRole('button', { name });
/** The numbers of the rows on show. */
const shown = () => screen.queryAllByRole('rowheader').map((cell) => cell.textContent);

it('reads a file, hands the rows over once and says so', async () => {
  const { user } = await setup();
  expect(screen.queryByRole('table')).toBeNull();
  picks({ code: 'A', amount: '2', tags: 'x; y' }, { code: 'B', amount: null });
  await user.click(choose());
  // The dialog fades in.
  await waitFor(() => expect(screen.getByText('orders.xlsx')).toBeVisible());
  expect(shown()).toEqual(['3', '4']);
  await user.click(screen.getByText('2 tags'));
  expect(screen.getByText('y')).toBeVisible();
  let done = () => {};
  accept.mockReturnValueOnce(new Promise<void>((resolve) => (done = resolve)));
  await user.click(save());
  expect(accept).toHaveBeenCalledWith(
    [
      { code: 'A', amount: 2, tags: 'x; y' },
      { code: 'B', amount: undefined },
    ],
    { file },
  );
  // Nothing is saved until the application says so.
  expect(screen.queryByText('Data has been submitted for processing.')).toBeNull();
  await act(async () => done());
  expect(screen.getByText('Data has been submitted for processing.')).toBeVisible();
  expect(save()).toBeDisabled();
});

it('blocks a file with errors and shows every message', async () => {
  const { user } = await setup({
    validateItem: ({ amount }) => (amount === 7 ? { warningMessage: 'Rare <b>amount</b>' } : undefined),
  });
  picks({ code: 'A', amount: 7 }, { code: null, amount: 0 }, { code: 'C', amount: 3 });
  await user.click(choose());
  await screen.findByRole('table');
  expect(filter(/^All 3/)).toHaveAttribute('aria-pressed', 'true');
  expect(save()).toBeDisabled();
  await waitFor(() =>
    expect(screen.getByText(/1 .*row/i, { selector: '.sd-import-excel__error' })).toBeVisible(),
  );
  await user.click(filter(/^Errors 1/));
  expect(shown()).toEqual(['4']);
  await user.click(screen.getByText('[Code]', { selector: 'summary strong' }));
  const issues = within(screen.getByRole('group', { name: '' }).querySelector('ul') ?? document.body);
  expect(issues.getAllByRole('listitem')).toHaveLength(2);
  await user.click(filter(/^Warnings 1/));
  expect(shown()).toEqual(['3']);
  expect(screen.getAllByText('amount', { selector: 'b' })[0]).toBeVisible();
  // A new file starts again.
  picks({ code: 'Z' });
  await user.click(screen.getByRole('button', { name: 'Replace file' }));
  await waitFor(() => expect(shown()).toEqual(['3']));
  expect(filter(/^All 1/)).toHaveAttribute('aria-pressed', 'true');
  expect(save()).toBeEnabled();
});

it('shows ten rows at a time', async () => {
  const { user, ref } = await setup();
  picks(...Array.from({ length: 12 }, (_, index) => ({ code: 'C' + index, amount: 1 })));
  await user.click(choose());
  await screen.findByText('1–10 / 12');
  await user.click(screen.getByRole('button', { name: /next/i }));
  expect(shown()).toEqual(['13', '14']);
  await user.click(filter(/^Warnings 0/));
  expect(screen.getByText('No matching rows')).toBeVisible();
  act(() => ref.view());
  expect(shown()).toHaveLength(10);
});

it('shows what the server refused', async () => {
  const { user, ref } = await setup();
  picks({ code: 'A' }, { code: 'B' });
  accept.mockResolvedValueOnce([{ idx: 1, errorMessage: 'Exists' }]);
  await user.click(choose());
  await screen.findByRole('table');
  await user.click(save());
  expect(await screen.findAllByText('Exists')).not.toHaveLength(0);
  expect(shown()).toEqual(['4']);
  expect(save()).toBeDisabled();
  act(() => ref.setValidation([]));
  act(() => ref.view('SUCCESS'));
  expect(shown()).toEqual(['3', '4']);
  // A failure leaves the rows, so the person can try again.
  const report = vi.spyOn(console, 'error').mockImplementation(() => {});
  accept.mockRejectedValueOnce(new Error('Offline'));
  await act(() => ref.accept());
  expect(await screen.findByText('Offline')).toBeVisible();
  expect(save()).toBeEnabled();
  report.mockRestore();
});

it('keeps the rows when the next file is refused', async () => {
  const { user, ref } = await setup({ limit: 1 });
  picks({ code: 'A' });
  await user.click(choose());
  await screen.findByText('orders.xlsx');
  picks({ code: 'B' }, { code: 'C' });
  await act(() => ref.upload());
  expect(await screen.findByText('Upload limit is 1 rows')).toBeVisible();
  picks();
  await act(() => ref.upload());
  expect(await screen.findByText('File has no data')).toBeVisible();
  // The person closed the file picker.
  excel.upload.mockResolvedValueOnce({ file: null, items: [] });
  await act(() => ref.upload());
  expect(screen.getByRole('cell', { name: 'A' })).toBeVisible();
});

it('drops a file that arrives after the dialog closed', async () => {
  const closed = vi.fn();
  const { ref, user } = await setup({}, closed);
  let arrive: (file: object) => void = () => {};
  excel.upload.mockReturnValueOnce(new Promise((resolve) => (arrive = resolve)));
  await user.click(choose());
  act(() => ref.close());
  await waitFor(() => expect(closed).toHaveBeenCalledOnce());
  act(() => ref.open());
  await act(async () => arrive({ file, items: [titles, { code: 'Late' }] }));
  await waitFor(() => expect(choose()).toBeVisible());
  expect(screen.queryByRole('table')).toBeNull();
});

it('saves a template with the lists it needs', async () => {
  const { user } = await setup({
    sheets: [{ name: 'Codes', headers: [{ value: 'id', display: 'Id' }], items: async () => [{ id: 1 }] }],
  });
  await user.click(screen.getByRole('button', { name: 'Download template' }));
  await waitFor(() => expect(excel.generateTemplate).toHaveBeenCalledOnce());
  const saved = excel.generateTemplate.mock.calls[0]![0] as Saved;
  expect(saved).toMatchObject({ fileName: 'Template', sheets: [{ name: 'Codes', items: [{ id: 1 }] }] });
  expect(saved.columns.map(({ field }) => field)).toEqual(['code', 'amount', 'tags']);
});

it('saves the rows on show as they were, with their messages', async () => {
  const { user } = await setup();
  picks({ code: 'A', amount: 'many' }, { code: 'B', amount: '5' });
  await user.click(choose());
  await screen.findByRole('table');
  // The cell shows what the file has.
  await waitFor(() => expect(screen.getByText('many')).toBeVisible());
  await user.click(screen.getByRole('button', { name: 'Download' }));
  await waitFor(() => expect(excel.export).toHaveBeenCalledOnce());
  const { items } = excel.export.mock.calls[0]![0] as Saved;
  expect(items[0]).toMatchObject({ code: 'A', amount: 'many' });
  expect(items[0]!['sdMessage']).toMatch(/^\[Amount\] many/);
  expect(items[1]).toMatchObject({ amount: '5', sdMessage: 'Success' });
});

it('shows the text of the application for a value', async () => {
  const { user } = await setup({
    columns: [
      { field: 'code', title: 'Code', type: 'string', transform: (code) => `<i>${String(code)}!</i>` },
      { field: 'amount', title: 'Amount', type: 'number', transform: async (_, row) => row.code + ' late' },
    ],
  });
  picks({ code: 'A', amount: 1 });
  await user.click(choose());
  await waitFor(() => expect(screen.getByText('A!', { selector: 'i' })).toBeVisible());
  expect(await screen.findByText('A late')).toBeVisible();
});
