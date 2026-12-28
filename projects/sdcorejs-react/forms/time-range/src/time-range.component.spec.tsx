import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { useSdForm } from '../../models/index.js';
import { SdTimeRange, type SdTimeRangeModelValue, type SdTimeRangeRef } from '../index.js';

describe('SdTimeRange', () => {
  it('completes digits without a colon in both ends', () => {
    const [change, blur] = [vi.fn(), vi.fn()];
    render(<SdTimeRange model={{ from: '08:00', to: null }} onModelChange={change} onSdBlur={blur} />);
    const to = screen.getByRole('textbox', { name: 'Đến' });
    fireEvent.change(to, { target: { value: '17' } });
    expect(change).not.toHaveBeenCalled();
    fireEvent.blur(to);
    expect(change).toHaveBeenCalledExactlyOnceWith({ from: '08:00', to: '17:00' });
    expect(blur).toHaveBeenCalledExactlyOnceWith({ from: '08:00', to: '17:00' });
  });
  it('registers one field, keeps a draft across edits to its peer and clears once', () => {
    const { result } = renderHook(() => useSdForm());
    const form = result.current;
    const ref = createRef<SdTimeRangeRef>();
    const send = vi.fn();
    function Example() {
      const [range, set] = useState<SdTimeRangeModelValue>({ from: '08:00', to: '17:00' });
      return (
        <SdTimeRange ref={ref} name="shift" form={form} model={range} onModelChange={set} onSdChange={send} />
      );
    }
    const { unmount } = render(<Example />);
    const from = screen.getByRole('textbox', { name: 'Từ' });
    const to = screen.getByRole('textbox', { name: 'Đến' });
    act(() => ref.current?.focus());
    expect(from).toHaveFocus();
    expect(form.value).toEqual({ shift: { from: '08:00', to: '17:00' } });
    fireEvent.change(from, { target: { value: '25' } });
    expect(send).not.toHaveBeenCalled();
    expect(form.invalid).toBe(true);
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.blur(from);
    expect(screen.getByRole('alert')).toHaveTextContent('HH:mm');
    fireEvent.change(to, { target: { value: '19:00' } });
    fireEvent.blur(to);
    expect(from).toHaveValue('25');
    expect(screen.getByRole('alert')).toHaveTextContent('HH:mm');
    expect(send).toHaveBeenLastCalledWith({ from: '08:00', to: '19:00' });
    fireEvent.change(from, { target: { value: '20:00' } });
    expect(screen.getByRole('alert')).toHaveTextContent('không được sau');
    fireEvent.change(from, { target: { value: '9:30' } });
    expect(form.valid).toBe(true);
    expect(send).toHaveBeenLastCalledWith({ from: '09:30', to: '19:00' });
    act(() => ref.current?.clear());
    act(() => ref.current?.clear());
    expect(send).toHaveBeenCalledTimes(4);
    expect(form.value).toEqual({ shift: { from: null, to: null } });
    expect(form.get('shift')?.touched).toBe(true);
    unmount();
    expect(form.get('shift')).toBeUndefined();
  });
  it('enforces required before allowing an open end and names each field', () => {
    const model = { from: '08:00', to: null };
    const props = { label: 'Shift', model };
    const { rerender } = render(<SdTimeRange {...props} />);
    const box = screen.getByRole('textbox', { name: 'Shift: Đến' });
    fireEvent.blur(box);
    expect(screen.getByRole('alert')).toHaveTextContent('nhập đủ giờ bắt đầu và giờ kết thúc');
    rerender(<SdTimeRange {...props} allowOpenEnded />);
    expect(screen.queryByRole('alert')).toBeNull();
    rerender(<SdTimeRange {...props} allowOpenEnded required />);
    expect(screen.getByRole('alert')).toHaveTextContent('Vui lòng nhập cả');
    rerender(<SdTimeRange {...props} viewed hyperlink="/hours" />);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/hours');
  });
  it('honors numeric step and disabled state for the aggregate control', () => {
    const ref = createRef<SdTimeRangeRef>();
    const send = vi.fn();
    const props = {
      ref,
      step: '15',
      model: { from: '08:02', to: '10:01' },
      min: '08:02',
      onModelChange: send,
    };
    const { rerender } = render(<SdTimeRange {...props} />);
    fireEvent.blur(screen.getByRole('textbox', { name: 'Đến' }));
    expect(screen.getByRole('alert')).toHaveTextContent('15');
    rerender(<SdTimeRange {...props} disabled />);
    act(() => ref.current?.clear());
    expect(screen.getByRole('textbox', { name: 'Đến' })).toBeDisabled();
    expect(ref.current?.formControl.invalid).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });
});
