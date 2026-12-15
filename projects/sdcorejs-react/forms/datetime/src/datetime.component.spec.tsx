import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { act, render, screen, fireEvent, renderHook } from '@testing-library/react';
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
    ['19/11', 'Sai định dạng'],
  ])('keeps %s on blur, rechecks on correction', (text, error) => {
    const send = vi.fn();
    render(<Example onSdChange={send} />);
    edit(text);
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.blur(box());
    expect(box()).toHaveValue(text);
    expect(screen.getByRole('alert')).toHaveTextContent(error);
    expect(send).not.toHaveBeenCalled();
    edit('29/02/2028 10:30');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(send).toHaveBeenCalledExactlyOnceWith('2028/02/29 10:30:00');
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
