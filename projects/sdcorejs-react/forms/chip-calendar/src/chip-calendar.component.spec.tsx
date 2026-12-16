import type {} from '@testing-library/jest-dom/vitest';
import { ConfigProvider } from 'antd';
import { createRef, useState } from 'react';
import { act, render, renderHook, screen, within, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdDateTimeService } from '../../../services/date-time/index.js';
import { useSdForm } from '../../models/index.js';
import {
  SdChipCalendar,
  type SdChipCalendarModel,
  type SdChipCalendarProps,
  type SdChipCalendarRef,
} from '../index.js';
import { offsetMonth } from '../../date/src/date-adapter.js';
import { calendarDays, firstDay, wireDays } from './chip-calendar.adapter.js';

function Example({ model: initial, ...props }: SdChipCalendarProps) {
  const [value, change] = useState<SdChipCalendarModel>(initial);
  return (
    <ConfigProvider theme={{ token: { motion: false } }}>
      <SdChipCalendar
        label="Sessions"
        startAt="2026/03/08"
        {...props}
        model={value}
        onModelChange={(v) => {
          change(v);
          props.onModelChange?.(v);
        }}
      />
    </ConfigProvider>
  );
}
const trigger = () => screen.getByRole('combobox', { name: 'Sessions' });
const date = (day: number) => new Date(2026, 2, day);
const cell = (day: number) => within(screen.getByRole('table')).getByText(String(day));
it('normalizes mixed models once and sorts only the visible list', () => {
  const send = vi.fn();
  const ref = createRef<SdChipCalendarRef>();
  const input = [date(11), date(7).getTime(), '2026/03/11', 'bad', date(7).toUTCString()];
  render(<Example model={input} onModelChange={send} ref={ref} />);
  expect(screen.getAllByRole('group').map((v) => v.getAttribute('aria-label'))).toEqual([
    '7 tháng 3, 2026',
    '11 tháng 3, 2026',
  ]);
  expect(send).not.toHaveBeenCalled();
  act(() => ref.current?.onSelectDate(date(9)));
  expect(send).toHaveBeenCalledExactlyOnceWith(['2026/03/11', '2026/03/07', '2026/03/09']);
  expect(input).toHaveLength(5);
  expect(ref.current?.formControl.dirty).toBe(true);
});
it('reads zoned instants and serializes each midnight once across DST', () => {
  const dates = new SdDateTimeService('America/Los_Angeles');
  const days = calendarDays(
    ['2026-03-08T03:00:00.000Z', '2026/03/08', 'Mon, 09 Mar 2026 07:00:00 GMT', 0],
    dates,
  );
  expect(days).toEqual(['2026/03/07', '2026/03/08', '2026/03/09', '1969/12/31']);
  const values = wireDays(days, dates, 'ISOString');
  expect(values.slice(0, 3)).toEqual([
    '2026-03-07T08:00:00.000Z',
    '2026-03-08T08:00:00.000Z',
    '2026-03-09T07:00:00.000Z',
  ]);
  expect(calendarDays(values, dates)).toEqual(days);
  expect(calendarDays(wireDays(days, dates, 'UTCString'), dates)).toEqual(days);
});
it('registers wire values, resolves count errors and preserves one event per toggle', async () => {
  const { result } = renderHook(() => useSdForm());
  const order: string[] = [];
  const ref = createRef<SdChipCalendarRef>();
  render(
    <SdCoreProvider configuration={{ timeZone: 'Asia/Ho_Chi_Minh' }}>
      <Example
        required
        clearable
        minCount={2}
        name="days"
        form={result.current}
        transform="UTCString"
        ref={ref}
        onModelChange={(v) => order.push('model ' + v.length)}
        onSdChange={(v) => order.push('change ' + v.length)}
      />
    </SdCoreProvider>,
  );
  expect(result.current.valid).toBe(false);
  act(() => result.current.markAllAsTouched());
  expect(trigger()).toHaveAccessibleDescription('Vui lòng nhập thông tin');
  act(() => ref.current?.onSelectDate(date(8)));
  expect(trigger()).toHaveAccessibleDescription('Vui lòng nhập ít nhất 2 giá trị');
  act(() => ref.current?.onSelectDate(date(9)));
  expect(result.current.valid).toBe(true);
  expect(result.current.value).toEqual({
    days: ['Sat, 07 Mar 2026 17:00:00 GMT', 'Sun, 08 Mar 2026 17:00:00 GMT'],
  });
  expect(order).toEqual(['model 1', 'change 1', 'model 2', 'change 2']);
  expect(screen.queryByRole('button', { name: 'Bỏ hết ngày' })).toBeNull();
});
it('enforces min, max, filter and locks while allowing removal against a changed filter', async () => {
  const user = userEvent.setup();
  const send = vi.fn();
  render(
    <Example
      minDate="2026/03/05"
      maxDate="2026/03/10"
      model={['2026/03/07', '2026/03/08']}
      maxCount={2}
      dateFilter={(day) => day.getDate() !== 8}
      removable={(key) => key !== '2026/03/07'}
      onSdChange={send}
    />,
  );
  await user.click(trigger());
  expect(cell(8)).toHaveAttribute('aria-pressed', 'true');
  expect(cell(8)).toHaveAttribute('aria-disabled', 'false');
  expect(cell(9)).toHaveAttribute('aria-disabled', 'true');
  await user.click(cell(9));
  await user.click(cell(7));
  expect(send).not.toHaveBeenCalled();
  await user.click(cell(8));
  expect(send).toHaveBeenCalledExactlyOnceWith(['2026/03/07']);
  for (const day of [4, 7, 8, 11]) expect(cell(day)).toHaveAttribute('aria-disabled', 'true');
  for (const day of [5, 9, 10]) expect(cell(day)).toHaveAttribute('aria-disabled', 'false');
  await user.click(cell(10));
  expect(send).toHaveBeenLastCalledWith(['2026/03/07', '2026/03/10']);
  expect(cell(10)).toHaveFocus();
  expect(screen.getByText(/Đã đủ 2 ngày/)).toBeVisible();
});
it('stays open across keyboard selection and clear, then returns focus on Escape', async () => {
  const user = userEvent.setup();
  const ref = createRef<SdChipCalendarRef>();
  const send = vi.fn();
  render(
    <Example
      ref={ref}
      model={['2026/03/12']}
      removable={(day) => day !== '2026/03/12'}
      clearable
      onSdChange={send}
    />,
  );
  trigger().focus();
  await user.keyboard('{ArrowDown}');
  expect(ref.current?.isOpen).toBe(true);
  await waitFor(() => expect(cell(8)).toHaveFocus());
  await user.keyboard('{ArrowRight}{Enter}');
  expect(cell(9)).toHaveAttribute('aria-pressed', 'true');
  await user.keyboard('{ArrowDown}');
  expect(cell(16)).toHaveFocus();
  await user.click(screen.getByRole('button', { name: 'Xoá hết' }));
  expect(cell(12)).toHaveAttribute('aria-pressed', 'true');
  expect(send).toHaveBeenLastCalledWith(['2026/03/12']);
  expect(send).toHaveBeenCalledTimes(2);
  await user.keyboard('{Escape}');
  await waitFor(() => expect(trigger()).toHaveFocus());
  expect(ref.current?.isOpen).toBe(false);
  expect(ref.current?.formControl.touched).toBe(true);
});
it('selects the nearest month, prefers later on ties and clamps month stepping', () => {
  expect(firstDay(['2026/03/09', '2026/03/07'], date(8), null)).toEqual(date(9));
  expect(firstDay([], date(8), date(6))).toEqual(date(6));
  expect(firstDay([], date(8), null)).toEqual(date(8));
  expect(offsetMonth(new Date(2024, 0, 31), 1)).toEqual(new Date(2024, 1, 29));
  expect(offsetMonth(new Date(2024, 1, 29), 12)).toEqual(new Date(2025, 1, 28));
});
it('folds displayed days and protects locked calendar keys during chip deletion and clear', async () => {
  const user = userEvent.setup();
  const send = vi.fn();
  const ref = createRef<SdChipCalendarRef>();
  render(
    <Example
      ref={ref}
      maxVisible={1}
      model={[date(9), date(5)]}
      clearable
      removable={(key) => key !== '2026/03/05'}
      onSdChange={send}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Xem thêm 1 ngày' }));
  expect(screen.getByRole('dialog')).toBeVisible();
  expect(screen.getAllByRole('group')).toHaveLength(2);
  await user.keyboard('{Escape}');
  expect(screen.getAllByRole('group')).toHaveLength(1);
  await user.keyboard('{Backspace}{Delete}');
  expect(screen.getByRole('status')).toHaveTextContent('Không bỏ được ngày này');
  act(() => ref.current?.remove('2026/03/05'));
  expect(send).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Bỏ hết ngày' }));
  expect(send).toHaveBeenCalledExactlyOnceWith(['2026/03/05']);
  act(() => ref.current?.clear());
  expect(send).toHaveBeenCalledOnce();
});
it('follows late model updates and closes the popup when disabled without reopening', () => {
  const ref = createRef<SdChipCalendarRef>();
  const props = { label: 'Sessions', ref, model: [date(7)], onModelChange: vi.fn() };
  const { rerender } = render(<SdChipCalendar {...props} />);
  fireEvent.click(trigger());
  expect(ref.current?.isOpen).toBe(true);
  rerender(<SdChipCalendar {...props} disabled />);
  expect(trigger()).toBeDisabled();
  expect(ref.current?.isOpen).toBe(false);
  act(() => ref.current?.clear());
  rerender(<SdChipCalendar {...props} readonly />);
  fireEvent.click(trigger());
  expect(ref.current?.isOpen).toBe(false);
  rerender(
    <SdChipCalendar {...props} viewed model={[date(9), date(7)]} displayFormat="MM-dd" hyperlink="/dates" />,
  );
  expect(screen.getByRole('link')).toHaveTextContent('03-07, 03-09');
  expect(props.onModelChange).not.toHaveBeenCalled();
});

it('publishes normalized QA data, dialog relationships and full date names independently of the visible format', async () => {
  const user = userEvent.setup();
  const id = 'forms-chip-calendar-duty';
  const ref = createRef<SdChipCalendarRef>();
  render(
    <SdCoreProvider configuration={{ language: 'en', timeZone: 'UTC' }}>
      <Example
        autoId="duty"
        ref={ref}
        model={['2026/03/11', 'bad', '2026/03/07', '2026/03/11']}
        transform="ISOString"
        displayFormat="MM-dd"
        clearable
        maxVisible={1}
      />
    </SdCoreProvider>,
  );
  const input = trigger();
  expect(input).toHaveAttribute('readonly');
  expect(input).toHaveAttribute('data-autoid', id);
  expect(input).toHaveAttribute('data-value', '["2026/03/11","2026/03/07"]');
  expect(input).toHaveAttribute('data-count', '2');
  expect(input).toHaveAttribute('data-disabled', 'false');
  expect(input).toHaveAttribute('data-empty', 'false');
  expect(input).toHaveAttribute('data-required', 'false');
  expect(screen.getByRole('group', { name: 'March 7, 2026' })).toHaveTextContent('03-07');
  expect(screen.getByRole('button', { name: /March 7, 2026/ })).toBeVisible();
  const action = screen.getByRole('button', { name: 'Open calendar' });
  expect(action).toHaveAttribute('data-autoid', id + '-open');
  await user.click(action);
  const panel = screen.getByRole('dialog', { name: 'Sessions' });
  expect(panel).toHaveAttribute('data-autoid', id + '-panel');
  expect(input).toHaveAttribute('aria-controls', panel.id);
  expect(action).toHaveAttribute('aria-controls', panel.id);
  expect(ref.current?.days).toEqual(['2026/03/11', '2026/03/07']);
  expect(ref.current?.hiddenCount).toBe(0);
  await user.click(action);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(input).not.toHaveAttribute('aria-controls');
  expect(action).toHaveAttribute('aria-expanded', 'false');
  expect(ref.current?.hiddenCount).toBe(1);
});
it('keeps the dialog inside the focus boundary until Done, including a dirty incomplete list', async () => {
  const user = userEvent.setup();
  const ref = createRef<SdChipCalendarRef>();
  render(<Example name="dates" ref={ref} required="" minCount={2} hideInlineError clearable autoId="duty" />);
  const input = trigger();
  expect(input).toHaveAttribute('placeholder', 'Chọn ngày');
  expect(input).toHaveAttribute('data-required', 'true');
  await user.click(input);
  expect(ref.current?.formControl.touched).toBe(false);
  expect(cell(8)).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(ref.current?.formControl.dirty).toBe(true);
  expect(ref.current?.formControl.touched).toBe(false);
  expect(screen.queryByRole('alert')).toBeNull();
  const done = screen.getByRole('button', { name: 'Xong' });
  expect(done).toHaveAttribute('data-autoid', 'components-button-forms-chip-calendar-duty-done');
  expect(screen.getByRole('button', { name: 'Xoá hết' })).toHaveAttribute(
    'data-autoid',
    'components-button-forms-chip-calendar-duty-clear-all',
  );
  await user.click(done);
  expect(input).toHaveFocus();
  expect(input).toHaveAccessibleDescription('Vui lòng nhập ít nhất 2 giá trị');
  expect(screen.getByTitle('Vui lòng nhập ít nhất 2 giá trị')).toBeVisible();
});
it('restores a custom preview on exit and never steals outside focus', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  render(
    <>
      <Example
        model={['2026/03/11', '2026/03/07']}
        renderPreview={(days) => <b>Edit {days[0]}</b>}
        onSdChange={change}
      />
      <button>Elsewhere</button>
    </>,
  );
  const preview = screen.getByRole('button', { name: 'Edit 2026/03/11' });
  await user.tab();
  expect(preview).toHaveFocus();
  await user.keyboard(' ');
  expect(trigger()).toHaveFocus();
  await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
  expect(cell(8)).toHaveFocus();
  const external = screen.getByText('Elsewhere');
  await user.click(external);
  expect(external).toHaveFocus();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('button', { name: 'Edit 2026/03/11' })).toBeVisible();
  expect(change).not.toHaveBeenCalled();
});

it('separates transformed parent imports, normalized keys, user payloads and absence', () => {
  const ref = createRef<SdChipCalendarRef>();
  const form = renderHook(() => useSdForm()).result.current;
  const send = vi.fn();
  const imported: SdChipCalendarModel = [new Date('2026-03-08T02:00:00Z'), '2026/03/08', 0, 'bad'];
  const props = { ref, form, name: 'dates', label: 'Sessions', required: true, onSdChange: send };
  function field(model: SdChipCalendarModel, transform?: 'ISOString' | 'UTCString', disabled = false) {
    return (
      <SdCoreProvider configuration={{ timeZone: 'UTC' }}>
        <SdChipCalendar {...props} model={model} transform={transform} disabled={disabled} />
      </SdCoreProvider>
    );
  }
  const { rerender, unmount } = render(field(undefined));
  expect(ref.current?.formControl.value).toBeNull();
  expect(form.value).toStrictEqual({ dates: null });
  expect(trigger()).toHaveAttribute('data-value', '');
  rerender(field(undefined, 'ISOString'));
  expect(form.value).toStrictEqual({ dates: undefined });
  rerender(field(null, 'UTCString'));
  expect(form.value).toStrictEqual({ dates: null });
  rerender(field([]));
  expect(form.value).toStrictEqual({ dates: [] });
  expect(trigger()).toHaveAttribute('data-value', '[]');
  rerender(field(imported, 'ISOString'));
  expect(ref.current?.formControl.value).toEqual(['2026/03/08', '1970/01/01']);
  expect(form.value.dates).toBe(imported);
  expect(form.valid).toBe(true);
  expect(ref.current?.formControl.dirty).toBe(false);
  expect(send).not.toHaveBeenCalled();
  act(() => ref.current?.onSelectDate(date(9)));
  expect(send).toHaveBeenCalledExactlyOnceWith([
    '2026-03-08T00:00:00.000Z',
    '1970-01-01T00:00:00.000Z',
    '2026-03-09T00:00:00.000Z',
  ]);
  expect(form.value.dates).toBe(imported);
  rerender(field(imported));
  expect(form.value.dates).toEqual(['2026/03/08', '1970/01/01']);
  rerender(field(['bad'], 'ISOString'));
  expect(form.invalid).toBe(true);
  expect(form.value.dates).toEqual(['bad']);
  rerender(field(imported, 'UTCString', true));
  expect(form.value).toEqual({});
  expect(send).toHaveBeenCalledTimes(1);
  unmount();
  expect(form.value).toEqual({});
});
it('formats readable days for display without modifying day keys or the accessible date', () => {
  const { rerender } = render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdChipCalendar label="Session" model={['2026/03/07']} displayFormat="EEE, d MMM yyyy" />
    </SdCoreProvider>,
  );
  expect(screen.getByRole('group', { name: 'March 7, 2026' })).toHaveTextContent('Sat, 7 Mar 2026');
  expect(screen.getByRole('combobox')).toHaveAttribute('data-value', '["2026/03/07"]');
  rerender(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdChipCalendar viewed model={['2026/03/07']} displayFormat="EEEE 'on' M/d/yy" />
    </SdCoreProvider>,
  );
  expect(screen.getByText('Saturday on 3/7/26')).toBeVisible();
  rerender(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdChipCalendar viewed model={['2026/03/07']} displayFormat="longDate" />
    </SdCoreProvider>,
  );
  expect(screen.getByText('March 7, 2026')).toBeVisible();
});

function nav(action: 'period' | 'previous' | 'next') {
  const button = screen
    .getByRole('dialog')
    .querySelector<HTMLButtonElement>('[data-chip-calendar-' + action + ']');
  expect(button).toBeInstanceOf(HTMLButtonElement);
  return button!;
}

it('drills into a leap month without writing until a day is activated', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  const ref = createRef<SdChipCalendarRef>();
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <Example startAt="2026/03/31" onModelChange={change} ref={ref} />
    </SdCoreProvider>,
  );
  await user.click(trigger());
  await user.click(nav('next'));
  expect(cell(30)).toHaveFocus();
  await user.click(nav('previous'));
  await user.click(nav('period'));
  expect(screen.getByRole('table')).toHaveAccessibleName('2016 – 2039');
  expect(cell(2026)).toHaveFocus();
  await user.click(cell(2024));
  expect(screen.getByRole('button', { name: 'March 2024' })).toHaveFocus();
  await user.click(screen.getByRole('button', { name: 'February 2024' }));
  expect(cell(29)).toHaveFocus();
  expect(change).not.toHaveBeenCalled();
  expect(ref.current?.formControl.dirty).toBe(false);
  await user.keyboard('{Enter}');
  expect(change).toHaveBeenCalledExactlyOnceWith(['2024/02/29']);
  expect(cell(29)).toHaveAttribute('aria-pressed', 'true');
  expect(cell(29)).toHaveClass('sd-chip-calendar-selected');
  await user.keyboard('{Escape}');
  expect(trigger()).toHaveFocus();
});

it('aligns year pages from max, disables empty periods and clamps when bounds change', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  const props = {
    startAt: '2026/03/08',
    minDate: '2021/01/02',
    maxDate: '2030/06/30',
    onModelChange: change,
    dateFilter: (day: Date) => day.getFullYear() === 2027 && day.getMonth() === 5,
  };
  const { rerender } = render(<Example {...props} />);
  await user.click(trigger());
  await user.click(nav('period'));
  expect(screen.getByRole('table')).toHaveAccessibleName('2007 – 2030');
  expect(nav('previous')).toBeDisabled();
  expect(nav('next')).toBeDisabled();
  expect(cell(2026)).toHaveAttribute('aria-disabled', 'true');
  await user.keyboard('{Enter}');
  expect(cell(2026)).toHaveFocus();
  await user.keyboard('{ArrowRight}{Enter}');
  const months = within(screen.getByRole('table')).getAllByRole('button');
  expect(months.map((month) => month.getAttribute('aria-disabled') === 'false')).toEqual(
    Array.from({ length: 12 }, (_, n) => n === 5),
  );
  await user.click(months[5]!);
  expect(cell(8)).toHaveFocus();
  rerender(<Example {...props} minDate="2027/06/21" maxDate="2027/06/29" />);
  expect(cell(21)).toHaveFocus();
  await user.keyboard('{End}');
  expect(cell(29)).toHaveFocus();
  await user.keyboard('{Home}');
  expect(cell(21)).toHaveFocus();
  expect(change).not.toHaveBeenCalled();
});

it('supports page, row and edge keys in all three panels', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <Example onModelChange={change} />
    </SdCoreProvider>,
  );
  await user.click(trigger());
  await user.keyboard('{Home}');
  expect(cell(1)).toHaveFocus();
  await user.keyboard('{End}{PageUp}');
  expect(cell(28)).toHaveFocus();
  await user.keyboard('{Alt>}{PageUp}{/Alt}');
  expect(screen.getByRole('table')).toHaveAccessibleName('February 2025');
  await user.click(nav('period'));
  await user.keyboard('{Home}');
  expect(cell(2016)).toHaveFocus();
  await user.keyboard('{End}{PageDown}{ArrowUp}');
  expect(cell(2059)).toHaveFocus();
  await user.keyboard('{Alt>}{PageUp}{/Alt}');
  expect(cell(1819)).toHaveFocus();
  await user.keyboard('{Enter}{End}{ArrowUp}{PageDown}');
  expect(screen.getByRole('button', { name: 'August 1820' })).toHaveFocus();
  await user.keyboard('{Home}{ArrowDown}{Alt>}{PageDown}{/Alt}');
  expect(screen.getByRole('button', { name: 'May 1830' })).toHaveFocus();
  await user.click(nav('period'));
  expect(screen.getByRole('table')).toHaveAccessibleName('May 1830');
  expect(change).not.toHaveBeenCalled();
});

it('keeps only periods with removable days enabled once the count is full', async () => {
  const user = userEvent.setup();
  const ref = createRef<SdChipCalendarRef>();
  render(
    <Example
      ref={ref}
      maxVisible={1}
      model={['2026/05/20', '2025/03/31']}
      removable={(day) => day !== '2025/03/31'}
      maxCount={2}
      dateFilter={() => false}
    />,
  );
  expect(ref.current?.visibleDays).toEqual(['2025/03/31']);
  expect(ref.current?.isRemovable('2025/03/31')).toBe(false);
  expect(ref.current?.dateClass(new Date(2025, 2, 31))).toBe(
    'sd-chip-calendar-selected sd-chip-calendar-locked',
  );
  await user.click(trigger());
  expect(ref.current?.visibleDays).toEqual(['2025/03/31', '2026/05/20']);
  await user.click(nav('period'));
  expect(cell(2025)).toHaveAttribute('aria-disabled', 'true');
  expect(cell(2026)).toHaveAttribute('aria-disabled', 'false');
  await user.click(cell(2026));
  const months = within(screen.getByRole('table')).getAllByRole('button');
  expect(months.filter((m) => m.getAttribute('aria-disabled') === 'false')).toEqual([months[4]]);
  await user.click(months[4]!);
  await user.click(cell(20));
  expect(ref.current?.days).toEqual(['2025/03/31']);
});
