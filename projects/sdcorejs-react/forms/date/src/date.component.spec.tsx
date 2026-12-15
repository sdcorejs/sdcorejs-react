import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { act, render, screen, fireEvent, renderHook } from '@testing-library/react';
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
