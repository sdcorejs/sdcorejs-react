import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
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
const openCalendar = () => screen.getByRole('button', { name: 'Mở lịch' });
const day = (n: number) => within(screen.getByRole('table')).getByText(String(n));
it('announces the pending end, restarts earlier and completes a bounded range on the second day', async () => {
  const user = userEvent.setup();
  const change = vi.fn(),
    send = vi.fn();
  const { result } = renderHook(() => useSdForm());
  render(
    <Example
      model={null}
      form={result.current}
      name="period"
      min="2031/03/12"
      max="2031/03/22"
      onModelChange={change}
      onSdChange={send}
      autoId="booking"
    />,
  );
  await user.click(openCalendar());
  expect(screen.getByRole('dialog')).toHaveAttribute('data-autoid', 'forms-date-range-booking-panel');
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
  expect(day(11)).toHaveAttribute('aria-disabled', 'true');
  expect(day(23)).toHaveAttribute('aria-disabled', 'true');
  await user.click(day(11));
  expect(change).not.toHaveBeenCalled();
  await user.click(day(16));
  expect(screen.getByRole('status')).toHaveTextContent('Chọn ngày kết thúc');
  await user.click(day(15));
  expect(start()).toHaveValue('15/03/2031');
  expect(end()).toHaveValue('');
  expect(result.current.value).toEqual({ period: { from: new Date(2031, 2, 15), to: null } });
  expect(send).not.toHaveBeenCalled();
  await user.click(day(18));
  const complete = { from: '2031/03/15', to: '2031/03/18' };
  expect(change.mock.calls).toEqual([
    [{ from: '2031/03/16', to: null }],
    [{ from: complete.from, to: null }],
    [complete],
  ]);
  expect(send).toHaveBeenCalledExactlyOnceWith(complete);
  expect(start()).toHaveFocus();
  expect(screen.queryByRole('dialog')).toBeNull();
  await user.click(openCalendar());
  expect(screen.getByRole('status')).toHaveTextContent('15/03 – 18/03/2031 · 4 ngày');
  expect(day(15)).toHaveFocus();
  expect(day(16)).toHaveClass('sd-date-range-in-range');
  expect(day(18)).toHaveAttribute('aria-pressed', 'true');
  expect(day(19)).toHaveAttribute('aria-pressed', 'false');
});
it('keeps a new start across Escape and reports unchanged closes without duplicating blur', async () => {
  const user = userEvent.setup();
  const send = vi.fn(),
    change = vi.fn();
  render(
    <>
      <Example onModelChange={change} onSdChange={send} />
      <button>Outside</button>
    </>,
  );
  await user.click(end());
  await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
  await user.click(day(10));
  const partial = { from: '2026/03/10', to: null };
  expect(change).toHaveBeenCalledExactlyOnceWith(partial);
  expect(send).not.toHaveBeenCalled();
  await user.keyboard('{Escape}');
  expect(start()).toHaveFocus();
  expect(end()).toHaveValue('');
  expect(send).toHaveBeenCalledExactlyOnceWith(partial);
  await user.click(openCalendar());
  await user.click(screen.getByText('Outside'));
  expect(screen.getByText('Outside')).toHaveFocus();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(send.mock.calls).toEqual([[partial], [partial]]);
  expect(change).toHaveBeenCalledOnce();
});
it('includes both days across daylight saving, serializes each midnight and counts the same day once', async () => {
  const user = userEvent.setup();
  const send = vi.fn();
  render(
    <SdCoreProvider configuration={{ timeZone: 'America/New_York', language: 'en' }}>
      <Example transform="ISOString" onSdChange={send} />
    </SdCoreProvider>,
  );
  const open = screen.getByRole('button', { name: 'Open calendar' });
  await user.click(open);
  expect(screen.getByRole('status')).toHaveTextContent('07/03 – 09/03/2026 · 3 days');
  await user.click(day(8));
  await user.click(day(9));
  expect(send).toHaveBeenCalledExactlyOnceWith({
    from: '2026-03-08T05:00:00.000Z',
    to: '2026-03-09T04:00:00.000Z',
  });
  await user.click(open);
  await user.click(day(9));
  await user.keyboard('{Enter}');
  await user.click(open);
  expect(screen.getByRole('status')).toHaveTextContent('09/03 – 09/03/2026 · 1 day');
});
it('uses the latest controlled pair and silently releases the calendar on a host lock', async () => {
  const user = userEvent.setup();
  const send = vi.fn();
  const { rerender } = render(<SdDateRange model={initial} onSdChange={send} />);
  await user.click(openCalendar());
  rerender(<SdDateRange model={null} onSdChange={send} />);
  expect(day(7)).toHaveAttribute('aria-pressed', 'false');
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
  rerender(<SdDateRange readonly model={initial} onSdChange={send} />);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(openCalendar()).toBeDisabled();
  expect(send).not.toHaveBeenCalled();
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

it('keeps readable inline dates, named form values and an edit action through a pending selection', async () => {
  const user = userEvent.setup();
  const ref = createRef<SdDateRangeRef>();
  const send = vi.fn();
  render(
    <form aria-label="Search">
      <Example
        name="period"
        label="Report"
        viewed="inline"
        ref={ref}
        onSdChange={send}
        renderLabel={(label) => <em>{label} dates</em>}
        renderView={(_, text) => <strong>{text || 'Not set'}</strong>}
      />
    </form>,
  );
  const edit = () => screen.getByRole('button', { name: 'Chỉnh sửa Report' });
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.getByText('Report dates')).toBeVisible();
  expect(edit()).toHaveAccessibleDescription('07/03/2026 → 09/03/2026');
  const values = () => Object.fromEntries(new FormData(screen.getByRole<HTMLFormElement>('form')));
  expect(values()).toEqual({ 'period-from': '07/03/2026', 'period-to': '09/03/2026' });
  act(() => ref.current?.focus());
  expect(edit()).toHaveFocus();
  await user.keyboard('{Enter}');
  await user.click(day(12));
  expect(edit()).toHaveAccessibleDescription('12/03/2026 →');
  await user.keyboard('{Escape}');
  expect(edit()).toHaveFocus();
  expect(send).toHaveBeenCalledExactlyOnceWith({ from: '2026/03/12', to: null });
  await user.keyboard(' ');
  await user.click(day(15));
  expect(edit()).toHaveFocus();
  expect(values()).toEqual({ 'period-from': '12/03/2026', 'period-to': '15/03/2026' });
  await user.click(screen.getByRole('button', { name: 'Xóa khoảng ngày' }));
  expect(edit()).toHaveAccessibleDescription('Not set');
  expect(edit()).toHaveFocus();
  expect(send).toHaveBeenCalledTimes(3);
  expect(screen.queryByRole('button', { name: 'Xóa khoảng ngày' })).toBeNull();
});
it('keeps static templates and one-sided labels for viewed, disabled and readonly periods', () => {
  const { rerender } = render(
    <SdDateRange
      viewed
      label="Period"
      model={{ to: '2026/03/08' }}
      renderView={(_, text) => <b>{text}</b>}
    />,
  );
  expect(screen.getByText('→ 08/03/2026').tagName).toBe('B');
  rerender(
    <SdDateRange disabled viewed="inline" label="Period" model={initial} renderLabel={() => 'Custom'} />,
  );
  expect(screen.getByText('Custom')).toBeVisible();
  expect(screen.queryByRole('button')).toBeNull();
  rerender(<SdDateRange readonly viewed="inline" label="Period" model={initial} />);
  expect(screen.getByText('07/03/2026 → 09/03/2026')).toBeVisible();
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.queryByRole('textbox')).toBeNull();
});
it('raises empty endpoint labels on request and links a single hidden error to both controls', async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <SdDateRange required hideInlineError label="Period" renderLabel={(label) => <b>{label} dates</b>} />,
  );
  const inputs = screen.getAllByRole('textbox');
  expect(screen.getByText('Period dates')).toBeVisible();
  for (const field of inputs)
    expect(field.closest('.sd-input__field')?.querySelector('label')).toHaveAttribute('for', field.id);
  await user.click(inputs[0]!);
  await user.tab();
  const error = screen.getByRole('alert');
  expect(error).toHaveClass('sd-input__hidden');
  for (const field of inputs) expect(field).toHaveAccessibleDescription(error.textContent!);
  rerender(<SdDateRange required label="Period" floatLabel="always" model={{ from: '2026/03/07' }} />);
  for (const field of inputs) expect(field.closest('[data-raised],[data-floating]')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Xóa khoảng ngày' })).toBeNull();
});
it('offers common periods inside the allowed days and applies one with a single change', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 4, 20, 9) });
  try {
    render(
      <SdCoreProvider configuration={{ language: 'en' }}>
        <Example onModelChange={change} max="2026/05/25" />
      </SdCoreProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Open calendar' }));
    await user.click(screen.getByRole('button', { name: 'This quarter' }));
    expect(change).toHaveBeenCalledExactlyOnceWith({ from: '2026/04/01', to: '2026/05/25' });
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Open calendar' }));
    await user.click(screen.getByRole('button', { name: 'Last 7 days' }));
    expect(change).toHaveBeenLastCalledWith({ from: '2026/05/14', to: '2026/05/20' });
  } finally {
    vi.useRealTimers();
  }
});
it('focuses the first date from the visible caption', async () => {
  const user = userEvent.setup();
  render(<SdDateRange label="Period" />);
  await user.click(screen.getByText('Period'));
  expect(screen.getAllByRole('textbox')[0]).toHaveFocus();
});
it('hides periods that fall outside the limits', async () => {
  const user = userEvent.setup();
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <Example max="2020/01/31" model={null} />
    </SdCoreProvider>,
  );
  await user.click(screen.getByRole('button', { name: 'Open calendar' }));
  expect(screen.queryByRole('button', { name: 'This month' })).toBeNull();
});
it('says that the end is before the start', () => {
  render(<Example />);
  enter(end(), '01/03/2026');
  fireEvent.blur(end());
  expect(screen.getByRole('alert')).toHaveTextContent('Ngày kết thúc phải từ ngày bắt đầu trở đi');
});
