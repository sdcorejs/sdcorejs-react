import '@testing-library/jest-dom/vitest';
import { StrictMode, type ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import {
  SdAutocomplete,
  SdCheckbox,
  SdChip,
  SdChipCalendar,
  SdDate,
  SdDateRange,
  SdDatetime,
  SdInput,
  SdInputNumber,
  SdRadio,
  SdSelect,
  SdSwitch,
  SdTextarea,
  SdTime,
  SdTimeRange,
  SdTreeSelect,
} from '../../../forms/index.js';
import { SdUtilities } from '../../../utilities/extensions/index.js';
import {
  SD_AUTOID_INSPECTOR_CONFIGURATION,
  SdAutoidInspector,
  type SdAutoidInspectorProps,
  type SdAutoidInspectorRef,
} from '../index.js';

const STORAGE_KEY = 'sd-autoid-inspector.steps';
const onSave = vi.fn();
let api: SdAutoidInspectorRef;
const ref = (value: SdAutoidInspectorRef | null) => {
  if (value) api = value;
};

beforeEach(() => {
  sessionStorage.clear();
  onSave.mockReset();
  document.title = 'Đơn hàng';
  HTMLElement.prototype.checkVisibility = function () {
    return !this.closest('[style*="display: none"]');
  };
});
afterEach(() => {
  document.title = '';
});

function Page({ children, ...props }: Partial<SdAutoidInspectorProps> & { children?: ReactNode }) {
  return (
    <StrictMode>
      <SdCoreProvider configuration={{ language: 'en' }}>
        <SD_AUTOID_INSPECTOR_CONFIGURATION value={{ extraRequireSelectors: ['.shared'] }}>
          <main>
            <button data-autoid="save" aria-label="Lưu bộ lọc" onClick={onSave}>
              Save
            </button>
            <button data-autoid="save" data-invalid="true" data-error-message="Bắt buộc">
              Again
            </button>
            <input data-autoid="hidden-field" style={{ display: 'none' }} />
            <div className="sd-table" data-autoid="orders">
              <input data-autoid="table-search" />
            </div>
            <div className="shared" />
            <div className="own" />
            {children}
          </main>
          <SdAutoidInspector ref={ref} config={{ extraRequireSelectors: ['.own'] }} {...props} />
        </SD_AUTOID_INSPECTOR_CONFIGURATION>
      </SdCoreProvider>
    </StrictMode>
  );
}
const launcher = () => screen.queryByRole('button', { name: 'Mở AutoId Inspector' });
const panel = () => screen.getByRole('complementary', { name: 'AutoId Inspector' });
const inside = (name: string) => within(panel()).getByRole('button', { name });
const rows = () => [...panel().querySelectorAll<HTMLElement>('.sd-autoid-inspector__row')];
const saveButton = () => document.querySelector<HTMLElement>('[data-autoid="save"]')!;
const marked = () => document.querySelectorAll('[data-sd-autoid-highlight]').length;
const open = () => act(() => api.openPanel());

it('opens beside a page that keeps working, and closes with Escape', async () => {
  const user = userEvent.setup();
  render(<Page />);
  expect(launcher()).toHaveAttribute('data-opened', 'false');
  await user.click(launcher()!);
  expect(launcher()).toBeNull();
  expect(panel()).toHaveFocus();
  expect({ ...panel().dataset }).toMatchObject({
    view: 'list',
    highlightOn: 'true',
    picking: 'false',
    elementCount: '7',
    missingCount: '2',
    duplicateCount: '1',
    stepCount: '0',
  });
  expect(api.elements).toHaveLength(7);
  expect(api.audit.duplicates).toEqual({ save: 2 });
  await user.click(saveButton());
  expect(onSave).toHaveBeenCalledOnce();
  expect(marked()).toBe(7);
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('complementary')).toBeNull();
  // The marks help while the application is used.
  expect(marked()).toBe(7);
  act(() => api.togglePanel());
  await user.click(inside('Đóng panel'));
  await waitFor(() => expect(launcher()).toHaveFocus());
});

it('leaves the page as it was while disabled and after it goes away', () => {
  const { container, rerender, unmount } = render(<Page disabled />);
  const before = container.innerHTML;
  expect(launcher()).toBeNull();
  open();
  expect(screen.queryByRole('complementary')).toBeNull();
  expect(api.captureStep()).toBeUndefined();
  rerender(<Page />);
  open();
  act(() => api.startPick());
  expect(document.documentElement.style.cursor).toBe('crosshair');
  rerender(<Page disabled />);
  expect(document.documentElement.style.cursor).toBe('');
  expect(container.innerHTML).toBe(before);
  rerender(<Page />);
  expect(launcher()).toBeInTheDocument();
  open();
  expect(marked()).toBe(7);
  const main = document.querySelector('main')!;
  unmount();
  expect(main.querySelectorAll('[data-sd-autoid-highlight]')).toHaveLength(0);
});

it('hides the button for this page view', async () => {
  const user = userEvent.setup();
  render(<Page />);
  await user.click(screen.getByRole('button', { name: 'Ẩn tạm FAB' }));
  expect(launcher()).toBeNull();
  open();
  expect(panel()).toBeInTheDocument();
});

it('scans again when a dialog opens and closes', async () => {
  render(<Page />);
  open();
  const dialog = document.createElement('div');
  dialog.className = 'ant-modal-wrap';
  dialog.innerHTML =
    '<div role="dialog" aria-label="Xác nhận"><button data-autoid="confirm">OK</button></div>';
  act(() => document.body.append(dialog));
  expect(await within(panel()).findByText('Xác nhận')).toBeInTheDocument();
  expect(panel().querySelector('[data-region-kind]')).toHaveAttribute('data-region-kind', 'overlay');
  expect(api.elements[0]!.autoid).toBe('confirm');
  act(() => dialog.remove());
  await waitFor(() => expect(within(panel()).queryByText('Xác nhận')).toBeNull());
});

it('filters by text and by problem', async () => {
  const user = userEvent.setup();
  render(<Page />);
  open();
  expect(panel()).toHaveTextContent('2 thiếu autoid · 1 autoid trùng');
  await user.click(inside('Xem'));
  expect(rows()).toHaveLength(4);
  await user.click(inside('Bỏ lọc'));
  const field = within(panel()).getByRole('textbox', { name: /Tìm theo tên/ });
  await user.type(field, 'LƯU BỘ');
  expect(rows()).toHaveLength(1);
  expect(rows()[0]).toHaveTextContent('Lưu bộ lọc');
  await user.type(field, '!');
  expect(panel()).toHaveTextContent('Không có phần tử khớp.');
  await user.click(inside('Xoá tìm kiếm'));
  expect(field).toHaveFocus();
  expect(rows()).toHaveLength(7);
});

it('shows the state of a row and points at its element', () => {
  render(<Page />);
  open();
  const row = (text: string) => rows().find((item) => item.textContent?.includes(text))!;
  expect(row('hidden-field')).toHaveTextContent('ẩn');
  expect(panel()).toHaveTextContent('invalid: Bắt buộc');
  expect(panel()).toHaveTextContent('trùng ×2');
  const outline = saveButton().style.outline;
  fireEvent.mouseEnter(row('Lưu bộ lọc'));
  expect(saveButton().style.outline).toContain('--sd-primary');
  expect(document.querySelector('.sd-autoid-inspector__active-label')).toHaveTextContent('save');
  fireEvent.mouseLeave(row('Lưu bộ lọc'));
  expect(saveButton().style.outline).toBe(outline);
  expect(document.querySelector('.sd-autoid-inspector__active-label')).toBeNull();
  fireEvent.mouseEnter(row('hidden-field'));
  expect(document.querySelector('.sd-autoid-inspector__active-label')).toBeNull();
  fireEvent.click(inside('Highlight'));
  expect(marked()).toBe(0);
  fireEvent.click(inside('Highlight'));
  expect(marked()).toBe(7);
});

it('finds the row of an element on the page without using the element', async () => {
  const user = userEvent.setup();
  render(<Page />);
  open();
  await user.click(inside('Thu nhóm Trang'));
  expect(rows()).toHaveLength(1);
  await user.click(inside('Chọn trên trang'));
  expect(screen.getByText(/Bấm vào phần tử/)).toBeInTheDocument();
  await user.click(saveButton());
  expect(onSave).not.toHaveBeenCalled();
  expect(panel()).toHaveAttribute('data-picking', 'false');
  const chosen = panel().querySelector<HTMLElement>('[data-selected]')!;
  expect(chosen).toHaveTextContent('Lưu bộ lọc');
  await waitFor(() => expect(chosen.querySelector('button')).toHaveFocus());
  await user.click(inside('Chọn trên trang'));
  await user.keyboard('{Escape}');
  expect(panel()).toHaveAttribute('data-picking', 'false');
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('complementary')).toBeNull();
});

it('collects screens and keeps them for the browser tab', async () => {
  const user = userEvent.setup();
  const first = render(<Page config={{ params: { id: '7' } }} />);
  open();
  await user.click(inside('Xuất nhóm orders'));
  act(() => {
    const step = api.captureStep('Khách hàng');
    expect(step!.elements.some((item) => item.autoid === 'table-search')).toBe(false);
    expect(step!.meta).toMatchObject({ pageTitle: 'Đơn hàng', pathname: '/', params: { id: '7' } });
    expect(api.captureStep('Khách hàng')!.label).toBe('Khách hàng (2)');
  });
  expect(panel()).toHaveTextContent('Đã thêm bước 2');
  await user.click(inside('Xuất cho AI'));
  fireEvent.change(within(panel()).getByRole('textbox'), { target: { value: 'AC1' } });
  expect(panel().querySelector('pre')).toHaveTextContent('AC1');
  await user.click(inside('Thêm màn hình hiện tại · Đơn hàng'));
  expect(api.steps).toHaveLength(3);
  first.unmount();
  render(<Page />);
  expect(api.steps.map((step) => step.label)).toEqual(['Khách hàng', 'Khách hàng (2)', 'Đơn hàng']);
  open();
  await user.click(inside('Xuất cho AI'));
  expect(within(panel()).getByRole('textbox')).toHaveValue('AC1');
  await user.click(inside('Bỏ bước 1'));
  expect(api.steps).toHaveLength(2);
  act(() => api.clearSteps());
  expect(inside('Copy')).toBeDisabled();
  await user.click(inside('Quay lại danh sách'));
  expect(panel()).toHaveAttribute('data-view', 'list');
});

it('copies and downloads the bundle', async () => {
  const user = userEvent.setup();
  const copy = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  const download = vi.spyOn(SdUtilities, 'downloadBlob').mockImplementation(() => {});
  render(<Page />);
  open();
  await user.click(within(rows()[0]!).getByRole('button', { name: 'Copy XPath' }));
  expect(copy).toHaveBeenLastCalledWith('//*[@data-autoid="save"]');
  expect(panel()).toHaveTextContent('Đã copy XPath · save');
  // An empty bundle starts with the current screen.
  await user.click(inside('Xuất cho AI'));
  expect(panel()).toHaveAttribute('data-step-count', '1');
  expect(panel().querySelector('pre')).toHaveTextContent('# Ngữ cảnh màn hình');
  await user.click(within(panel()).getByRole('radio', { name: 'JSON' }));
  await user.click(inside('Copy'));
  expect((JSON.parse(copy.mock.lastCall![0]) as { version: number }).version).toBe(2);
  await user.click(within(panel()).getByRole('radio', { name: 'CSV' }));
  await user.click(inside('Tải .csv'));
  const [blob, name] = download.mock.lastCall!;
  expect(name).toMatch(/^don-hang-\d+\.csv$/);
  expect(await blob.text()).toMatch(/^step,region/);
  copy.mockRejectedValueOnce(new Error('no'));
  // A button ignores a second press within 300 ms.
  await new Promise((resolve) => setTimeout(resolve, 310));
  await user.click(inside('Copy'));
  await waitFor(() => expect(panel()).toHaveTextContent('Không thể ghi vào clipboard'));
});

it('copies a bundle from code before the export view was open', async () => {
  const copy = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  render(<Page />);
  open();
  act(() => api.captureStep());
  await act(() => api.copyBundle('json'));
  const { meta } = JSON.parse(copy.mock.lastCall![0]) as { meta: { generatedAt: string } };
  expect(Date.now() - Date.parse(meta.generatedAt)).toBeLessThan(60_000);
});

it('ignores a bundle it cannot read', () => {
  for (const saved of ['not-json', '{"version":2,"steps":[{}]}', '{"version":1,"steps":[]}']) {
    sessionStorage.setItem(STORAGE_KEY, saved);
    const { unmount } = render(<Page />);
    expect(api.steps).toEqual([]);
    unmount();
  }
});

it('knows every field of the library, with and without an id', () => {
  const items = [{ id: 1, name: 'One' }];
  const list = { items, valueField: 'id', displayField: 'name', model: null } as const;
  const fields = (autoId?: string) => [
    <SdInput key={1} autoId={autoId} model="" />,
    <SdInputNumber key={2} autoId={autoId} model={null} />,
    <SdTextarea key={3} autoId={autoId} model="" />,
    <SdSelect key={4} autoId={autoId} {...list} />,
    <SdAutocomplete key={5} autoId={autoId} {...list} />,
    <SdCheckbox key={6} autoId={autoId} model={false} />,
    <SdRadio key={7} autoId={autoId} {...list} />,
    <SdSwitch key={8} autoId={autoId} model={false} />,
    <SdDate key={9} autoId={autoId} model={null} />,
    <SdDatetime key={10} autoId={autoId} model={null} />,
    <SdDateRange key={11} autoId={autoId} model={null} />,
    <SdTime key={12} autoId={autoId} model={null} />,
    <SdTimeRange key={13} autoId={autoId} model={null} />,
    <SdChip key={14} autoId={autoId} model={[]} />,
    <SdChipCalendar key={15} autoId={autoId} model={[]} />,
    <SdTreeSelect key={16} autoId={autoId} items={[]} valueField="id" displayField="name" model={null} />,
  ];
  const tags = [
    'input',
    'input-number',
    'textarea',
    'select',
    'autocomplete',
    'checkbox',
    'radio',
    'switch',
    'date',
    'datetime',
    'date-range',
    'time',
    'time-range',
    'chip',
    'chip-calendar',
    'tree-select',
  ].map((name) => 'sd-' + name);
  const found = () => {
    open();
    const items = api.elements.filter((item) => item.tag.startsWith('sd-') && item.tag !== 'sd-table');
    return {
      tags: [...new Set(items.map((item) => item.tag))],
      missing: items.filter((item) => item.missingAutoid).map((item) => item.tag),
    };
  };
  const { rerender } = render(<Page>{fields('x')}</Page>);
  expect(found()).toEqual({ tags, missing: [] });
  rerender(<Page>{fields()}</Page>);
  expect(found().missing).toEqual(tags);
});
