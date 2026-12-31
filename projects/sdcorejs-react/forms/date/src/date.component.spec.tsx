import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { act, render, screen, fireEvent, renderHook, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { useSdForm } from '../../models/index.js';
import { SdDate, type SdDateRef, type SdDateProps, type SdDateModelValue } from '../index.js';

function Example({ model: initial = '2026/11/19', ...props }: SdDateProps) {
  const [value, change] = useState<SdDateModelValue>(initial);
  return (
    <SdDate
      {...props}
      model={value}
      onModelChange={(v) => {
        change(v);
        props.onModelChange?.(v);
      }}
    />
  );
}
const box = () => screen.getByRole('textbox');
function edit(value: string) {
  fireEvent.change(box(), { target: { value } });
}
describe('SdDate', () => {
  it('keeps an incomplete month, marks dirty and commits only a complete day', async () => {
    const events: string[] = [];
    const ref = createRef<SdDateRef>();
    const user = userEvent.setup();
    render(
      <Example
        label="Ngày"
        required
        ref={ref}
        onModelChange={(v) => events.push('model ' + v)}
        onSdChange={(v) => events.push('change ' + v)}
      />,
    );
    expect(box()).toHaveValue('19/11/2026');
    await user.clear(box());
    await user.type(box(), '191');
    expect(box()).toHaveValue('19/1');
    expect(ref.current?.formControl.dirty).toBe(true);
    expect(ref.current?.formControl.value).toEqual(new Date(2026, 10, 19));
    expect(screen.queryByRole('alert')).toBeNull();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Sai định dạng');
    expect(events).toEqual([]);
    await user.keyboard('02026{Enter}');
    await user.tab();
    expect(box()).toHaveValue('19/10/2026');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(events).toEqual(['model 2026/10/19', 'change 2026/10/19']);
  });
  it('rejects impossible days and restores the last committed day on external reset', () => {
    const change = vi.fn();
    const { rerender } = render(<SdDate model="2024/02/29" onModelChange={change} />);
    edit('29022025');
    expect(screen.getByRole('alert')).toHaveTextContent('Ngày không hợp lệ');
    fireEvent.blur(box());
    expect(box()).toHaveValue('29/02/2025');
    rerender(<SdDate model={null} onModelChange={change} />);
    expect(box()).toHaveValue('');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(change).not.toHaveBeenCalled();
  });
  it('commits null on blur, Enter or clear without duplicates', () => {
    const change = vi.fn();
    const ref = createRef<SdDateRef>();
    render(<Example ref={ref} onSdChange={change} clearable />);
    edit('');
    expect(change).not.toHaveBeenCalled();
    fireEvent.blur(box());
    edit('01012026');
    edit('');
    fireEvent.keyDown(box(), { key: 'Enter' });
    edit('02012026');
    fireEvent.click(screen.getByRole('button', { name: 'Xóa' }));
    act(() => ref.current?.clear());
    expect(change.mock.calls.map(([v]) => v)).toEqual([null, '2026/01/01', null, '2026/01/02', null]);
    expect(box()).toHaveFocus();
  });
  it('denies filtered dates, restores the original after rule changes and rechecks the model', () => {
    const change = vi.fn();
    const { rerender } = render(
      <SdDate model="2026/01/01" dateFilter={(d) => d.getDate() !== 2} onSdChange={change} />,
    );
    edit('02012026');
    expect(screen.getByRole('alert')).toHaveTextContent('Không thể chọn ngày này');
    rerender(<SdDate model="2026/01/01" onSdChange={change} />);
    expect(box()).toHaveValue('01/01/2026');
    rerender(<SdDate model="2026/01/01" dateFilter={() => false} onSdChange={change} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Không thể chọn ngày này');
    expect(change).not.toHaveBeenCalled();
  });
  it('prioritizes the filter over required and the current bounds over the aliases', () => {
    const { rerender } = render(<Example required model={null} dateFilter={() => false} />);
    edit('22081991');
    expect(screen.getByRole('alert')).toHaveTextContent('Không thể chọn ngày này');
    rerender(<Example model={null} min="2025/01/01" minDate="2020/01/01" maxDate="2025/12/31" />);
    edit('01012024');
    expect(screen.getByRole('alert')).toHaveTextContent('Ngày nhỏ nhất');
    edit('01012026');
    expect(screen.getByRole('alert')).toHaveTextContent('Ngày lớn nhất');
    edit('01012025');
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it.each([
    ['Asia/Ho_Chi_Minh', '20/05/1960', '1960-05-20T16:00:00.000Z'],
    ['Asia/Bangkok', '19/05/1960', '1960-05-20T17:00:00.000Z'],
  ])('registers the serialized model in %s', (timeZone, shown, instant) => {
    const { result } = renderHook(() => useSdForm());
    const send = vi.fn();
    render(
      <SdCoreProvider configuration={{ timeZone }}>
        <Example
          name="day"
          form={result.current}
          model="1960-05-19T16:00:00Z"
          transform="ISOString"
          onSdChange={send}
        />
      </SdCoreProvider>,
    );
    expect(box()).toHaveValue(shown);
    edit('21051960');
    expect(send).toHaveBeenCalledExactlyOnceWith(instant);
    expect(result.current.value).toEqual({ day: instant });
    expect(box()).toHaveValue('21/05/1960');
  });
  it('keeps UTC strings stable, guards readonly actions and renders safe static links', () => {
    const ref = createRef<SdDateRef>();
    const change = vi.fn();
    const props = { ref, model: 'Sat, 15 Aug 2026 00:00:00 GMT', onSdChange: change };
    const { rerender } = render(
      <SdCoreProvider configuration={{ timeZone: 'UTC' }}>
        <SdDate {...props} readonly />
      </SdCoreProvider>,
    );
    expect(box()).toHaveValue('15/08/2026');
    act(() => {
      ref.current?.open();
      ref.current?.clear();
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(<SdDate {...props} model="2026/08/15" viewed hyperlink="/orders" />);
    expect(screen.getByRole('link')).toHaveTextContent('15/08/2026');
    expect(change).not.toHaveBeenCalled();
  });
});

describe('SdDate calendar', () => {
  const picker = () => screen.getByRole('dialog');
  const cell = (d: number) => within(screen.getByRole('table')).getByText(String(d));
  const nav = (key: 'previous' | 'next' | 'period') =>
    picker().querySelector<HTMLButtonElement>('[data-chip-calendar-' + key + ']')!;
  it('DP-03 and DP-04 label the panel, enforce limits and commit a single permitted day', async () => {
    const user = userEvent.setup();
    const events: string[] = [];
    const ref = createRef<SdDateRef>();
    render(
      <Example
        ref={ref}
        label="Booking"
        model="2031/03/15"
        min="2031/03/10"
        max="2031/04/03"
        dateFilter={(date) => date.getDate() !== 16}
        autoId="book"
        onModelChange={(v) => events.push('model ' + v)}
        onSdChange={(v) => events.push('change ' + v)}
      />,
    );
    const toggle = screen.getByRole('button', { name: 'Mở lịch' });
    await user.click(toggle);
    expect(picker()).toHaveAccessibleName(/Booking/);
    expect(picker()).toHaveClass('sd-date-panel');
    expect(picker()).toHaveAttribute('data-autoid', 'forms-date-book-panel');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(box()).toHaveAttribute('aria-controls', picker().id);
    expect(ref.current?.isOpen).toBe(true);
    expect(nav('previous')).toBeDisabled();
    expect(nav('next')).toBeEnabled();
    expect(document.getElementById(nav('period').getAttribute('aria-describedby')!)).toHaveAttribute(
      'aria-live',
      'polite',
    );
    expect(cell(15)).toHaveFocus();
    expect(cell(15)).toHaveAttribute('aria-pressed', 'true');
    expect(cell(9)).toHaveAttribute('aria-disabled', 'true');
    expect(cell(16)).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(cell(16));
    expect(events).toEqual([]);
    await user.click(nav('next'));
    expect(nav('next')).toBeDisabled();
    expect(cell(3)).toHaveFocus();
    expect(cell(4)).toHaveAttribute('aria-disabled', 'true');
    await user.click(nav('previous'));
    await user.click(cell(17));
    expect(box()).toHaveFocus();
    expect(box()).toHaveValue('17/03/2031');
    expect(events).toEqual(['model 2031/03/17', 'change 2031/03/17']);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(ref.current?.formControl.dirty).toBe(true);
    expect(ref.current?.formControl.touched).toBe(true);
  });

  it('keeps a rejected draft through Escape, accepts the displayed day without an extra event and keeps outside focus', async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    render(
      <>
        <Example model="2024/02/29" onSdChange={change} />
        <button>Continue</button>
      </>,
    );
    await user.click(box());
    edit('31022024');
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    expect(cell(29)).toHaveFocus();
    await user.keyboard('{PageDown}{Escape}');
    expect(box()).toHaveFocus();
    expect(box()).toHaveValue('31/02/2024');
    expect(screen.getByRole('alert')).toBeVisible();
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}{Enter}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(box()).toHaveValue('29/02/2024');
    expect(screen.queryByRole('alert')).toBeNull();
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    const next = screen.getByText('Continue');
    await user.click(next);
    expect(next).toHaveFocus();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(change).not.toHaveBeenCalled();
  });

  it('uses the provider wall day for navigation and serializes a real selection once at zoned midnight', async () => {
    const ref = createRef<SdDateRef>();
    const { result } = renderHook(() => useSdForm());
    const user = userEvent.setup();
    const change = vi.fn();
    render(
      <SdCoreProvider configuration={{ language: 'en', timeZone: 'America/Los_Angeles' }}>
        <Example
          form={result.current}
          ref={ref}
          name="trip"
          model="2026-03-09T01:00:00.000Z"
          transform="ISOString"
          onSdChange={change}
        />
      </SdCoreProvider>,
    );
    expect(ref.current?.formControl.value).toEqual(new Date(2026, 2, 8));
    expect(box()).toHaveAttribute('data-value', new Date(2026, 2, 8).toISOString());
    act(() => ref.current?.open());
    expect(cell(8)).toHaveFocus();
    await user.keyboard('{ArrowRight}{Enter}');
    expect(change).toHaveBeenCalledExactlyOnceWith('2026-03-09T07:00:00.000Z');
    expect(result.current.value.trip).toBe('2026-03-09T07:00:00.000Z');
    expect(ref.current?.formControl.value).toEqual(new Date(2026, 2, 9));
  });

  it('rechecks filters and date bounds, dismisses on disable and drops listeners on unmount', async () => {
    const user = userEvent.setup();
    const ref = createRef<SdDateRef>();
    const change = vi.fn();
    const p = { ref, model: '2026/03/12', onSdChange: change };
    const { rerender, unmount } = render(<SdDate {...p} />);
    act(() => ref.current?.open());
    await user.click(nav('period'));
    await user.click(cell(2026));
    rerender(<SdDate {...p} dateFilter={(d) => d.getMonth() === 1} />);
    const months = within(screen.getByRole('table')).getAllByRole('button');
    expect(months.filter((m) => m.getAttribute('aria-disabled') === 'false')).toEqual([months[1]]);
    await user.click(months[1]!);
    rerender(<SdDate {...p} minDate="2026/03/14" />);
    expect(cell(14)).toHaveFocus();
    rerender(<SdDate {...p} disabled />);
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(<SdDate {...p} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => ref.current?.focus());
    expect(cell(12)).toHaveFocus();
    unmount();
    fireEvent.pointerDown(document.body);
    expect(change).not.toHaveBeenCalled();
  });
});

describe('Inline dates', () => {
  it('keeps the text in place, returns to the trigger and clears through a separate action', async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    const ref = createRef<SdDateRef>();
    render(
      <form data-testid="booking">
        <Example
          label="Visit"
          ref={ref}
          model="2026/03/07"
          viewed="inline"
          name="visit"
          clearable
          autoId="visit"
          onSdChange={change}
          renderLabel={(label) => <b>{label} day</b>}
          renderView={(_, text) => <strong>{text || 'Pick a date'}</strong>}
        />
      </form>,
    );
    const editAction = screen.getByRole('button', { name: 'Chỉnh sửa Visit' });
    expect(screen.getByText('Visit day')).toBeVisible();
    expect(editAction).toHaveAccessibleDescription('07/03/2026');
    expect(editAction).toHaveAttribute('data-autoid', 'forms-date-visit');
    expect(screen.queryByRole('textbox')).toBeNull();
    const data = () => new FormData(screen.getByTestId('booking') as HTMLFormElement).get('visit');
    expect(data()).toBe('07/03/2026');
    await user.tab();
    expect(editAction).toHaveFocus();
    await user.keyboard(' ');
    expect(screen.getByText('07/03/2026')).toBeVisible();
    expect(editAction).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{ArrowRight}{Enter}');
    expect(editAction).toHaveFocus();
    expect(screen.getByText('08/03/2026')).toBeVisible();
    expect(change).toHaveBeenCalledExactlyOnceWith('2026/03/08');
    await user.keyboard('{Enter}{Escape}');
    expect(editAction).toHaveFocus();
    const clear = screen.getByRole('button', { name: 'Xóa' });
    await user.click(clear);
    expect(change.mock.calls).toEqual([['2026/03/08'], [null]]);
    expect(editAction).toHaveFocus();
    expect(clear).not.toBeInTheDocument();
    expect(data()).toBe('');
    expect(screen.getByText('Pick a date')).toBeVisible();
    act(() => ref.current?.open());
    expect(screen.getByRole('dialog')).toBeVisible();
    act(() => ref.current?.close(true));
    expect(editAction).toHaveFocus();
  });

  it('keeps links independent and guards required, disabled, readonly and static values', async () => {
    const user = userEvent.setup();
    const p = {
      model: '2026/03/08',
      label: 'Visit',
      viewed: 'inline' as const,
      clearable: true,
      hyperlink: '#visit',
      onSdChange: vi.fn(),
    };
    const { rerender } = render(<SdDate {...p} required />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await user.click(screen.getByRole('link'));
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(screen.getByRole('button'));
    expect(screen.getByRole('dialog')).toBeVisible();
    for (const guard of [{ disabled: true }, { readonly: true }, { viewed: true }]) {
      rerender(<SdDate {...p} {...guard} />);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(screen.queryByRole('button')).toBeNull();
      expect(screen.getByRole('link')).toHaveTextContent('08/03/2026');
    }
    expect(p.onSdChange).not.toHaveBeenCalled();
  });

  it('connects a custom top label and describes inline errors without a second editor', async () => {
    const user = userEvent.setup();
    const p = { label: 'Visit', renderLabel: (label?: string) => <span>{label} date</span>, required: true };
    const { rerender } = render(<SdDate {...p} />);
    expect(box()).toHaveAccessibleName('Visit date');
    await user.click(screen.getByText('Visit date'));
    expect(box()).toHaveFocus();
    rerender(<SdDate {...p} viewed="inline" hideInlineError />);
    const trigger = screen.getByRole('button', { name: 'Chỉnh sửa Visit' });
    await user.click(trigger);
    await user.keyboard('{Escape}');
    expect(trigger).toHaveAttribute('aria-invalid', 'true');
    expect(trigger).toHaveAccessibleDescription(/Vui lòng nhập thông tin/);
    rerender(<SdDate {...p} viewed />);
    expect(screen.getByText('Visit date')).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

it.each([undefined, '', 'bad'])(
  'registers an unreadable zoned day as null and keeps the raw transform model (%s)',
  (model) => {
    const { result } = renderHook(() => useSdForm());
    const send = vi.fn();
    const ref = createRef<SdDateRef>();
    const editor = (value: SdDateModelValue, transformed = false) => (
      <SdCoreProvider configuration={{ timeZone: 'Asia/Ho_Chi_Minh' }}>
        <SdDate
          name="delivery"
          form={result.current}
          ref={ref}
          model={value}
          onSdChange={send}
          transform={transformed ? 'ISOString' : undefined}
          required
        />
      </SdCoreProvider>
    );
    const { rerender } = render(editor(model));
    expect(result.current.value).toEqual({ delivery: null });
    expect(result.current.invalid).toBe(true);
    expect(ref.current?.formControl.value).toBeNull();
    expect(box()).toHaveValue('');
    rerender(editor(0));
    expect(result.current.value.delivery).toBe(0);
    expect(result.current.valid).toBe(true);
    rerender(editor(model, true));
    expect(result.current.value).toStrictEqual({ delivery: model });
    expect(ref.current?.formControl.value).toBeNull();
    rerender(editor('2026-03-10T17:00:00.000Z'));
    expect(box()).toHaveValue('11/03/2026');
    expect(result.current.value.delivery).toBe('2026-03-10T17:00:00.000Z');
    expect(send).not.toHaveBeenCalled();
  },
);

it.each([
  ['vi', 'Mở lịch', 1],
  ['zh', '打开日历', 1],
  ['en', 'Open calendar', 0],
  ['ja', 'カレンダーを開く', 0],
  ['ko', '달력 열기', 0],
] as const)('starts the week where people who read %s do', async (language, open, first) => {
  render(
    <SdCoreProvider configuration={{ language }}>
      <Example label="Booking" model="2026/11/19" />
    </SdCoreProvider>,
  );
  await userEvent.click(screen.getByRole('button', { name: open }));
  const weekday = (index: number) =>
    new Intl.DateTimeFormat(language, { weekday: 'long' }).format(new Date(2026, 10, 1 + index));
  const heads = screen.getAllByRole('columnheader');
  expect(heads).toHaveLength(7);
  expect(heads[0]).toHaveAttribute('abbr', weekday(first));
  expect(heads[6]).toHaveAttribute('abbr', weekday(first + 6));
  // 1 November 2026 is a Sunday: in the first column, or in the last one after six empty cells.
  const days = screen.getAllByRole('cell');
  expect(days.findIndex((cell) => cell.textContent === '1')).toBe(first ? 6 : 0);
});

it('normalizes bare attributes consistently with the other calendars', () => {
  const { rerender } = render(<SdDate required="" disabled="false" hideInlineError="" label="Day" />);
  const input = screen.getByRole('textbox');
  expect(input).toBeEnabled();
  expect(input).toHaveAttribute('data-required', 'true');
  fireEvent.blur(input);
  expect(screen.getByRole('alert')).toHaveClass('sd-input__hidden');
  expect(screen.getByTitle(screen.getByRole('alert').textContent!)).toHaveAttribute('aria-hidden', 'true');
  rerender(<SdDate clearable="false" required="false" model="2026/03/08" label="Day" />);
  expect(screen.queryByRole('button', { name: 'Xóa' })).toBeNull();
  rerender(<SdDate disabled="" label="Day" />);
  expect(input).toBeDisabled();
});

it('submits the form with Enter, after the text became a date', async () => {
  const user = userEvent.setup();
  const events: string[] = [];
  render(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        events.push('submit');
      }}
    >
      <Example onSdChange={(value) => events.push(String(value))} />
      <button>Save</button>
    </form>,
  );
  await user.clear(box());
  await user.type(box(), '20112026{Enter}');
  expect(events).toEqual(['2026/11/20', 'submit']);
});
