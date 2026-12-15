import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { it, expect, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { useSdForm } from '../../models/index.js';
import {
  SdDateRange,
  type SdDateRangeRef,
  type SdDateRangeProps,
  type SdDateRangeModelValue,
} from '../index.js';

const initial = { from: '2026/03/07', to: '2026/03/09' };
const start = () => screen.getByRole('textbox', { name: 'Từ' });
const end = () => screen.getByRole('textbox', { name: 'đến' });
const enter = (input: HTMLElement, value: string) => {
  fireEvent.change(input, { target: { value } });
  fireEvent.keyDown(input, { key: 'Enter' });
};
function Example({ model: initialValue = initial, ...props }: SdDateRangeProps) {
  const [model, update] = useState<SdDateRangeModelValue>(initialValue);
  return (
    <SdDateRange
      {...props}
      model={model}
      onModelChange={(next) => {
        update(next);
        props.onModelChange?.(next);
      }}
    />
  );
}
it('exposes only the local aggregate, moves between endpoints and notifies once on exit', async () => {
  const user = userEvent.setup();
  const { result } = renderHook(() => useSdForm());
  const change = vi.fn(),
    send = vi.fn();
  const { unmount } = render(
    <>
      <Example form={result.current} name="booking" onModelChange={change} onSdChange={send} />
      <button>Outside</button>
    </>,
  );
  expect(result.current.value).toEqual({ booking: { from: new Date(2026, 2, 7), to: new Date(2026, 2, 9) } });
  await user.click(start());
  fireEvent.change(start(), { target: { value: '08032026' } });
  await user.tab();
  expect(end()).toHaveFocus();
  expect(change).toHaveBeenCalledExactlyOnceWith({ from: '2026/03/08', to: '2026/03/09' });
  expect(send).not.toHaveBeenCalled();
  fireEvent.change(end(), { target: { value: '10032026' } });
  await user.click(screen.getByText('Outside'));
  expect(send).toHaveBeenCalledExactlyOnceWith({ from: '2026/03/08', to: '2026/03/10' });
  unmount();
  expect(result.current.value).toEqual({});
});
it('keeps incomplete dates out of the model, handles reset and rejects backwards order', () => {
  const send = vi.fn();
  const { rerender } = render(<SdDateRange model={initial} onModelChange={send} />);
  enter(start(), '31022026');
  expect(screen.getByRole('alert')).toHaveTextContent('Ngày không hợp lệ');
  expect(send).not.toHaveBeenCalled();
  rerender(<SdDateRange model={null} onModelChange={send} />);
  expect(start()).toHaveValue('');
  rerender(<SdDateRange model={{ from: '2026/03/10', to: '2026/03/09' }} onModelChange={send} />);
  expect(screen.getByRole('alert')).toBeVisible();
  expect(send).not.toHaveBeenCalled();
});
it('serializes each endpoint at its own midnight in the configured zone', () => {
  const { result } = renderHook(() => useSdForm());
  const send = vi.fn();
  render(
    <SdCoreProvider configuration={{ timeZone: 'America/New_York' }}>
      <Example transform="ISOString" form={result.current} name="booking" onSdChange={send} />
    </SdCoreProvider>,
  );
  enter(start(), '08032026');
  const range = { from: '2026-03-08T05:00:00.000Z', to: '2026-03-09T04:00:00.000Z' };
  expect(send).toHaveBeenCalledExactlyOnceWith(range);
  expect(result.current.value).toEqual({ booking: range });
  expect(end()).toHaveValue('09/03/2026');
  fireEvent.blur(start());
  expect(send).toHaveBeenCalledOnce();
});
it('includes both calendar days across daylight saving and handles same-day summaries', async () => {
  const user = userEvent.setup();
  render(
    <SdCoreProvider configuration={{ timeZone: 'America/New_York' }}>
      <Example />
    </SdCoreProvider>,
  );
  await user.click(screen.getByRole('button', { name: 'Mở lịch' }));
  expect(await screen.findByRole('status')).toHaveTextContent('07/03 – 09/03/2026 · 3 ngày');
  const dialog = screen.getByRole('dialog');
  const input = dialog.querySelector('input[type=date]');
  if (!input) throw Error('Missing date field');
  fireEvent.change(input, { target: { value: '2026-03-09' } });
  expect(screen.getByRole('status')).toHaveTextContent('09/03 – 09/03/2026 · 1 ngày');
});
it('guards disabled clear and emits a single null pair when enabled', () => {
  const ref = createRef<SdDateRangeRef>();
  const send = vi.fn();
  const { rerender } = render(<Example ref={ref} disabled onSdChange={send} />);
  act(() => {
    ref.current?.clear();
    ref.current?.open();
  });
  expect(screen.queryByRole('button', { name: 'Xóa khoảng ngày' })).toBeNull();
  expect(send).not.toHaveBeenCalled();
  rerender(<Example ref={ref} onSdChange={send} />);
  fireEvent.click(screen.getByRole('button', { name: 'Xóa khoảng ngày' }));
  expect(send).toHaveBeenCalledExactlyOnceWith({ from: null, to: null });
  expect(start()).toHaveFocus();
  expect(end()).toHaveValue('');
});
it('requires both dates, enforces bounds and hides the editor in viewed mode', () => {
  const ref = createRef<SdDateRangeRef>();
  const { rerender } = render(<SdDateRange required ref={ref} model={{ from: '2026/01/01' }} />);
  fireEvent.blur(start());
  expect(ref.current?.formControl.invalid).toBe(true);
  expect(screen.getByRole('alert')).toHaveTextContent('Vui lòng');
  rerender(<SdDateRange model={initial} min="2026/04/08" />);
  expect(screen.getByRole('alert')).toHaveTextContent('Ngày bắt đầu');
  rerender(<SdDateRange model={initial} max="2026/02/08" />);
  expect(screen.getByRole('alert')).toHaveTextContent('Ngày kết thúc');
  rerender(<SdDateRange viewed model={initial} />);
  expect(screen.getByText('07/03/2026 → 09/03/2026')).toBeVisible();
});
it('does not replay a pending edit after a parent reset while focus is inside the range', async () => {
  const user = userEvent.setup();
  const send = vi.fn();
  function Demo() {
    const [range, update] = useState<SdDateRangeModelValue>(initial);
    return (
      <>
        <SdDateRange model={range} onModelChange={update} onSdChange={send} />
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => update(null)}>
          Reset
        </button>
        <button type="button">Exit</button>
      </>
    );
  }
  render(<Demo />);
  await user.click(start());
  fireEvent.change(start(), { target: { value: '08032026' } });
  await user.tab();
  await user.click(screen.getByText('Reset'));
  expect(end()).toHaveValue('');
  await user.click(screen.getByText('Exit'));
  expect(send).not.toHaveBeenCalled();
});
