import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { act, render, screen, fireEvent, renderHook, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { useSdForm } from '../../models/index.js';
import { SdDatetime, type SdDatetimeRef, type SdDatetimeProps, type SdDatetimeModelValue } from '../index.js';

function Example({ model: initial = '2026/11/19 10:30:42', ...props }: SdDatetimeProps) {
  const [value, change] = useState<SdDatetimeModelValue>(initial);
  return (
    <SdDatetime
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
const edit = (value: string) => fireEvent.change(box(), { target: { value } });
const enter = () => fireEvent.keyDown(box(), { key: 'Enter' });
describe('SdDatetime', () => {
  it('keeps the previous model while retyping the month, year, hour or minute', () => {
    const ref = createRef<SdDatetimeRef>();
    const seen: string[] = [];
    render(
      <Example
        ref={ref}
        onModelChange={(v) => seen.push('model ' + v)}
        onSdChange={(v) => seen.push('change ' + v)}
      />,
    );
    expect(box()).toHaveValue('19/11/2026 10:30');
    for (const text of [
      '19/1/2026 10:30',
      '19/11/202 10:30',
      '19/11/2026 1:30',
      '19/11/2026 10:3',
      '19/11/2026 10:30',
    ]) {
      edit(text);
      expect(ref.current?.formControl.value).toBe('19/11/2026 10:30');
      expect(seen).toEqual([]);
    }
    edit('19/11/2026 10:38');
    enter();
    fireEvent.blur(box());
    expect(seen).toEqual(['model 2026/11/19 10:38:00', 'change 2026/11/19 10:38:00']);
    expect(ref.current?.formControl).toMatchObject({ touched: true, dirty: true });
  });
  it('changes display precision silently, waits for the seconds and accepts shorthand on confirmation', () => {
    const change = vi.fn();
    const { rerender } = render(<Example onSdChange={change} />);
    rerender(<Example showSeconds onSdChange={change} />);
    expect(box()).toHaveValue('19/11/2026 10:30:42');
    edit('19/11/2026 10:34');
    edit('19/11/2026 10:34:4');
    expect(change).not.toHaveBeenCalled();
    edit('19/11/2026 10:34:46');
    edit('1/2/2027 9:05');
    expect(change).toHaveBeenCalledExactlyOnceWith('2026/11/19 10:34:46');
    enter();
    expect(box()).toHaveValue('01/02/2027 09:05:00');
    expect(change).toHaveBeenLastCalledWith('2027/02/01 09:05:00');
  });
  it.each([
    ['31/02/2026 10:30', 'Ngày giờ không hợp lệ'],
    ['29/02/2027 25:00', 'Ngày giờ không hợp lệ'],
    ['19/13/2026 10:30', 'Sai định dạng'],
    // The field adds the separator that comes next.
    ['19/11', 'Sai định dạng', '19/11/'],
  ])('keeps %s on blur, rechecks on correction', (text, error, shown = text) => {
    const send = vi.fn();
    render(<Example onSdChange={send} />);
    edit(text);
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.blur(box());
    expect(box()).toHaveValue(shown);
    expect(screen.getByRole('alert')).toHaveTextContent(error);
    expect(send).not.toHaveBeenCalled();
    edit('29/02/2028 10:30');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(send).toHaveBeenCalledExactlyOnceWith('2028/02/29 10:30:00');
  });
  it('writes the separators while digits come in, and takes them back', async () => {
    const user = userEvent.setup();
    const send = vi.fn();
    render(<Example onSdChange={send} />);
    await user.clear(box());
    await user.type(box(), '281220260905');
    expect(box()).toHaveValue('28/12/2026 09:05');
    await user.tab();
    expect(send).toHaveBeenLastCalledWith('2026/12/28 09:05:00');
    await user.clear(box());
    await user.type(box(), '28');
    expect(box()).toHaveValue('28/');
    // The separator that the user writes as well
    await user.type(box(), '/');
    expect(box()).toHaveValue('28/');
    await user.type(box(), '{Backspace}');
    expect(box()).toHaveValue('28');
    // A paste
    edit('2026-12-28T10:30');
    expect(box()).toHaveValue('28/12/2026 10:30');
  });
  it('discards bad drafts on parent writes, preserves the last model on a partial empty input and emits one null', () => {
    const send = vi.fn();
    const { rerender } = render(<SdDatetime model="2026/08/15 08:20" onSdChange={send} />);
    edit('1');
    enter();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    rerender(<SdDatetime model={new Date(2027, 2, 4, 8, 15)} onSdChange={send} />);
    expect(box()).toHaveValue('04/03/2027 08:15');
    expect(screen.queryByRole('alert')).toBeNull();
    edit('');
    expect(send).not.toHaveBeenCalled();
    fireEvent.blur(box());
    expect(send).toHaveBeenCalledExactlyOnceWith(null);
  });
  it('marks required on clear and uses primary bounds before aliases', () => {
    const send = vi.fn();
    render(
      <Example
        required
        clearable
        min="2026/11/19 10:00"
        minDate="2026/01/01"
        maxDate="2026/11/19 11:00"
        onSdChange={send}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Xóa' })).toBeNull();
    edit('19/11/2026 09:59');
    expect(screen.getByRole('alert')).toHaveTextContent('Ngày nhỏ nhất');
    edit('19/11/2026 11:01');
    expect(screen.getByRole('alert')).toHaveTextContent('Ngày lớn nhất');
    edit('');
    enter();
    fireEvent.blur(box());
    expect(screen.getByRole('alert')).toHaveTextContent('Vui lòng nhập thông tin');
    expect(send.mock.calls.map(([v]) => v)).toEqual(['2026/11/19 09:59:00', '2026/11/19 11:01:00', null]);
  });
  it.each([
    [undefined, '2026/08/16 00:20:30'],
    ['ISOString', '2026-08-15T17:20:30.000Z'],
    ['UTCString', 'Sat, 15 Aug 2026 17:20:30 GMT'],
  ] as const)('converts exactly once in the configured zone with %s', (transform, wire) => {
    const { result } = renderHook(() => useSdForm());
    const change = vi.fn();
    render(
      <SdCoreProvider configuration={{ timeZone: 'Asia/Ho_Chi_Minh' }}>
        <Example
          showSeconds
          form={result.current}
          name="start"
          model="2026-08-15T16:20:30Z"
          transform={transform}
          onSdChange={change}
        />
      </SdCoreProvider>,
    );
    expect(box()).toHaveValue('15/08/2026 23:20:30');
    edit('16/08/2026 00:20:30');
    expect(change).toHaveBeenCalledExactlyOnceWith(wire);
    expect(result.current.value).toEqual({ start: wire });
    expect(box()).toHaveValue('16/08/2026 00:20:30');
  });
  it('preserves local time through an ISO transform while normalizing invisible seconds', async () => {
    const user = userEvent.setup();
    const send = vi.fn();
    render(<Example model={null} transform="ISOString" onSdChange={send} />);
    await user.type(box(), '18/01/2027 09:04');
    expect(send).toHaveBeenCalledExactlyOnceWith(new Date(2027, 0, 18, 9, 4).toISOString());
    expect(box()).toHaveValue('18/01/2027 09:04');
  });
  it('protects readonly and disabled refs, safe links and inline rendering', () => {
    const ref = createRef<SdDatetimeRef>();
    const change = vi.fn();
    const props = { ref, model: '2026/11/19 10:30', onSdChange: change };
    const { rerender } = render(<SdDatetime {...props} readonly />);
    act(() => {
      ref.current?.open();
      ref.current?.clear();
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(<SdDatetime {...props} disabled />);
    expect(box()).toBeDisabled();
    rerender(<SdDatetime {...props} viewed="inline" />);
    expect(ref.current?.formControl.isInline).toBe(true);
    rerender(<SdDatetime {...props} viewed hyperlink="/calendar" />);
    expect(screen.getByRole('link')).toHaveTextContent('19/11/2026 10:30');
    expect(change).not.toHaveBeenCalled();
  });
});

const openButton = () => screen.getByRole('button', { name: 'Mở lịch' });
const spin = (name: string) => screen.getByRole('spinbutton', { name });
const confirm = () => screen.getByRole('button', { name: 'Xác nhận' });
const cell = (n: number) => within(screen.getByRole('table')).getByText(String(n));

describe('calendar and clock', () => {
  it('keeps the draft day and time independent, wraps units without carry and applies once', async () => {
    const user = userEvent.setup();
    const events: unknown[] = [];
    render(
      <Example
        showSeconds
        autoId="meeting"
        onModelChange={(v) => events.push(['model', v])}
        onSdChange={(v) => events.push(['change', v])}
      />,
    );
    await user.click(openButton());
    expect(screen.getByRole('dialog')).toHaveAttribute('data-autoid', 'forms-datetime-meeting-panel');
    expect(cell(19)).toHaveFocus();
    await user.click(cell(20));
    expect(spin('Giờ')).toHaveAttribute('aria-valuenow', '10');
    await user.click(spin('Phút'));
    await user.keyboard('{End}{ArrowUp}');
    expect(spin('Phút')).toHaveAttribute('aria-valuenow', '0');
    expect(spin('Giờ')).toHaveAttribute('aria-valuenow', '10');
    await user.click(spin('Giờ'));
    await user.keyboard('{Home}{ArrowDown}');
    expect(spin('Giờ')).toHaveAttribute('aria-valuenow', '23');
    fireEvent.change(spin('Giây'), { target: { value: '88' } });
    expect(spin('Giây')).toHaveAttribute('aria-valuenow', '59');
    await user.click(screen.getByRole('button', { name: 'Tăng giây' }));
    expect(spin('Giây')).toHaveAttribute('aria-valuenow', '0');
    expect(cell(20)).toHaveAttribute('aria-pressed', 'true');
    expect(events).toEqual([]);
    await user.click(confirm());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(box()).toHaveFocus();
    const value = '2026/11/20 23:00:00';
    expect(events).toEqual([
      ['model', value],
      ['change', value],
    ]);
  });
  it('rejects out-of-range times but keeps the boundary day selectable and allows corrections', async () => {
    const user = userEvent.setup();
    const send = vi.fn();
    render(<Example min="2026/11/19 10:30" max="2026/11/20 10:29" onSdChange={send} />);
    await user.click(openButton());
    expect(screen.getAllByRole('spinbutton')).toHaveLength(2);
    expect(cell(18)).toHaveAttribute('aria-disabled', 'true');
    expect(cell(21)).toHaveAttribute('aria-disabled', 'true');
    expect(confirm()).toBeEnabled();
    await user.click(cell(20));
    expect(confirm()).toBeDisabled();
    await user.click(confirm());
    expect(send).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Giảm phút' }));
    expect(confirm()).toBeEnabled();
    await user.click(confirm());
    expect(send).toHaveBeenCalledExactlyOnceWith('2026/11/20 10:29:00');
  });
  it('discards spinner edits on cancel and Escape without discarding a rejected input', async () => {
    const user = userEvent.setup();
    const send = vi.fn();
    render(<Example onSdChange={send} />);
    edit('31/02/2026 13:30');
    enter();
    expect(screen.getByRole('alert')).toBeVisible();
    await user.click(openButton());
    await user.click(cell(20));
    await user.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(box()).toHaveValue('31/02/2026 13:30');
    await user.click(openButton());
    expect(cell(19)).toHaveFocus();
    await user.click(spin('Giờ'));
    await user.keyboard('{ArrowUp}{Escape}');
    expect(box()).toHaveFocus();
    expect(send).not.toHaveBeenCalled();
    await user.click(openButton());
    await user.click(confirm());
    expect(screen.queryByRole('alert')).toBeNull();
    expect(box()).toHaveValue('19/11/2026 10:30');
    expect(send).not.toHaveBeenCalled();
  });
  it('retires an obsolete draft on a parent write and prevents disabled ref actions', async () => {
    const user = userEvent.setup();
    const send = vi.fn(),
      ref = createRef<SdDatetimeRef>();
    const props = { ref, onSdChange: send, model: '2026/11/19 10:30' };
    const { rerender } = render(<SdDatetime {...props} />);
    await user.click(openButton());
    await user.click(cell(20));
    rerender(<SdDatetime {...props} model="2026/12/17 12:30" />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(box()).toHaveValue('17/12/2026 12:30');
    act(() => ref.current?.open());
    expect(cell(17)).toHaveFocus();
    rerender(<SdDatetime {...props} disabled />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });
});
it('opens from the inline action, keeps the label and display readable and restores focus after apply and clear', async () => {
  const user = userEvent.setup(),
    send = vi.fn();
  render(
    <Example
      viewed="inline"
      label="Appointment"
      clearable
      onSdChange={send}
      renderLabel={(label) => <b>{label} time</b>}
      renderView={(_, text) => <em>{text || 'Not scheduled'}</em>}
    />,
  );
  const edit = () => screen.getByRole('button', { name: 'Chỉnh sửa Appointment' });
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.getByText('Appointment time')).toBeVisible();
  expect(edit()).toHaveAccessibleDescription('19/11/2026 10:30');
  await user.click(edit());
  await user.click(cell(23));
  await user.click(confirm());
  expect(edit()).toHaveFocus();
  expect(edit()).toHaveAccessibleDescription('23/11/2026 10:30');
  expect(send).toHaveBeenCalledExactlyOnceWith('2026/11/23 10:30:00');
  await user.click(screen.getByRole('button', { name: 'Xóa' }));
  expect(edit()).toHaveFocus();
  expect(edit()).toHaveAccessibleDescription('Not scheduled');
  expect(send).toHaveBeenLastCalledWith(null);
});
it('applies a selected local day and clock once in the provider zone without changing the editor representation', async () => {
  const user = userEvent.setup();
  const { result } = renderHook(() => useSdForm());
  const ref = createRef<SdDatetimeRef>(),
    send = vi.fn();
  render(
    <SdCoreProvider configuration={{ timeZone: 'America/New_York' }}>
      <Example
        ref={ref}
        form={result.current}
        name="period"
        model="2026-03-07T16:00:00.000Z"
        transform="ISOString"
        onSdChange={send}
      />
    </SdCoreProvider>,
  );
  expect(ref.current?.formControl.value).toBe('07/03/2026 11:00');
  expect(box()).toHaveAttribute('data-value', '07/03/2026 11:00');
  act(() => ref.current?.open());
  expect(ref.current?.isOpen).toBe(true);
  await user.click(cell(8));
  await user.click(confirm());
  expect(send).toHaveBeenCalledExactlyOnceWith('2026-03-08T15:00:00.000Z');
  expect(result.current.value).toEqual({ period: '2026-03-08T15:00:00.000Z' });
  expect(ref.current?.formControl.value).toBe('08/03/2026 11:00');
  expect(ref.current?.isOpen).toBe(false);
});

it('registers a missing or unreadable zoned datetime as null unless a transform preserves the source', () => {
  const { result } = renderHook(() => useSdForm());
  const view = (model: SdDatetimeModelValue, transform?: 'ISOString') => (
    <SdCoreProvider configuration={{ timeZone: 'Asia/Kathmandu' }}>
      <SdDatetime name="when" form={result.current} model={model} transform={transform} />
    </SdCoreProvider>
  );
  const { rerender } = render(view(undefined));
  for (const value of [undefined, null, '', 'bad']) {
    rerender(view(value));
    expect(result.current.value).toStrictEqual({ when: null });
    rerender(view(value, 'ISOString'));
    expect(result.current.value).toStrictEqual({ when: value });
  }
  rerender(view(0));
  expect(result.current.value).toEqual({ when: 0 });
});
it('keeps spinner focus even if a bound forced the calendar into a different month', async () => {
  const user = userEvent.setup();
  render(<Example min="2026/12/05 10:00" />);
  await user.click(openButton());
  expect(cell(5)).toHaveFocus();
  await user.click(spin('Giờ'));
  await user.keyboard('{ArrowUp}');
  expect(spin('Giờ')).toHaveFocus();
  await user.keyboard('{ArrowUp}');
  expect(spin('Giờ')).toHaveAttribute('aria-valuenow', '12');
});

it('matches local clock normalization on confirmation and still rejects calendar and digit overflow', () => {
  const send = vi.fn();
  render(<Example showSeconds model={null} onSdChange={send} />);
  const local = new Date(2026, 2, 8, 2, 15, 47);
  const hour = String(local.getHours()).padStart(2, '0');
  edit('8/3/2026 2:15:47');
  enter();
  expect(send).toHaveBeenCalledExactlyOnceWith('2026/03/08 ' + hour + ':15:47');
  expect(box()).toHaveValue('08/03/2026 ' + hour + ':15:47');
  for (const invalid of [
    '31/02/2026 02:15:47',
    '08/03/2026 24:00:00',
    '08/03/2026 03:60:00',
    '08/03/2026 02:00:60',
  ]) {
    edit(invalid);
    enter();
    expect(screen.getByRole('alert')).toHaveTextContent('Ngày giờ không hợp lệ');
  }
  expect(send).toHaveBeenCalledOnce();
});
it('accepts boolean attributes, changes precision silently and exposes the shared validation description', () => {
  const send = vi.fn();
  const { rerender } = render(
    <SdDatetime
      showSeconds=""
      disabled="false"
      clearable="false"
      model="2026/08/15 09:30:45"
      onSdChange={send}
    />,
  );
  expect(box()).toBeEnabled();
  expect(box()).toHaveValue('15/08/2026 09:30:45');
  expect(screen.queryByRole('button', { name: 'Xóa' })).toBeNull();
  rerender(<SdDatetime required="" showSeconds="false" hideInlineError="" model={null} onSdChange={send} />);
  expect(box()).toHaveAttribute('data-error-message', 'Vui lòng nhập thông tin');
  expect(box()).toHaveAttribute('aria-invalid', 'false');
  fireEvent.blur(box());
  expect(box()).toHaveAccessibleDescription('Vui lòng nhập thông tin');
  expect(screen.getByTitle('Vui lòng nhập thông tin')).toHaveAttribute('aria-hidden', 'true');
  expect(screen.getByRole('alert')).toHaveClass('sd-input__hidden');
  rerender(<SdDatetime disabled="" showSeconds="false" model="2026/08/15 09:30:45" onSdChange={send} />);
  expect(box()).toBeDisabled();
  expect(box()).toHaveValue('15/08/2026 09:30');
  expect(send).not.toHaveBeenCalled();
});
