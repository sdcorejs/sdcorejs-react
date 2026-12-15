import type {} from '@testing-library/jest-dom/vitest';
import { createRef, StrictMode, useState } from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { useSdForm } from '../../models/index.js';
import {
  SdScanInput,
  type SdScanInputProps,
  type SdScanInputRef,
  type SdScanResult,
  type SdScanEvent,
  type SdScanContext,
} from '../index.js';
import {
  ɵSdScanDuplicateLog,
  ɵsdClassifyScanBurst,
  ɵsdIsPrintableKey,
  ɵSdScanQueue,
} from './scan-input.wedge.js';

function Example({ model: initial = null, ...props }: SdScanInputProps) {
  const [model, change] = useState(initial);
  return (
    <SdScanInput
      camera="off"
      label="Parcel"
      model={model}
      {...props}
      onModelChange={(v) => {
        change(v);
        props.onModelChange?.(v);
      }}
    />
  );
}
const box = () => screen.getByRole('textbox');
function submit(code: string) {
  fireEvent.input(box(), { target: { value: code }, inputType: 'insertFromPaste' });
  fireEvent.keyDown(box(), { key: 'Enter' });
}
const idle = () => waitFor(() => expect(box()).toHaveAttribute('aria-busy', 'false'));
function pending() {
  let resolve!: (value: SdScanResult) => void;
  const promise = new Promise<SdScanResult>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
const accepted = { status: 'accepted' } as const;
it('classifies bursts at a strict threshold, counts the inclusive window and bounds FIFO capacity', () => {
  expect(ɵsdClassifyScanBurst([1, 29, 58], 30)).toBe('scanner');
  expect(ɵsdClassifyScanBurst([0, 30], 30)).toBe('keyboard');
  expect(ɵsdClassifyScanBurst([0], 30)).toBe('keyboard');
  for (const key of ['ê', '😀'])
    expect(ɵsdIsPrintableKey({ key, altKey: false, metaKey: false, ctrlKey: false })).toBe(true);
  const log = new ɵSdScanDuplicateLog();
  expect(log.record('A', 1, 10)).toBe(1);
  expect(log.record('A', 11, 10)).toBe(2);
  expect(log.record('A', 12, 10)).toBe(2);
  log.forget('A', 11);
  expect(log.size).toBe(1);
  log.clear();
  expect(log.size).toBe(0);
  const queue = new ɵSdScanQueue<string>();
  expect(queue.offer('x', 1)).toBe(true);
  expect(queue.offer('y', 1)).toBe(false);
  expect(queue.take()).toBe('x');
});
it('submits trimmed codes only once, leaves the edit buffer empty and registers the last accepted code', async () => {
  const { result } = renderHook(() => useSdForm());
  const events: string[] = [];
  const ref = createRef<SdScanInputRef>();
  render(
    <StrictMode>
      <Example
        form={result.current}
        name="parcel"
        ref={ref}
        required
        helperText="Help"
        autoId="parcel"
        virtualKeyboard={false}
        onModelChange={(v) => events.push('model ' + v)}
        onSdChange={(v) => events.push('change ' + v)}
        onSdScan={(v) => events.push('scan ' + v.code)}
      />
    </StrictMode>,
  );
  expect(box()).toHaveAccessibleDescription('Help');
  expect(box()).toHaveAttribute('inputmode', 'none');
  expect(box()).toHaveAttribute('data-autoid', 'forms-scan-input-parcel');
  act(() => result.current.markAllAsTouched());
  expect(box()).toHaveAttribute('aria-invalid', 'true');
  submit('   ');
  expect(events).toEqual([]);
  submit('  0001  ');
  await idle();
  expect(events).toEqual(['model 0001', 'change 0001', 'scan 0001']);
  expect(box()).toHaveValue('');
  expect(result.current.value).toEqual({ parcel: '0001' });
  expect(result.current.valid).toBe(true);
  expect(ref.current?.formControl.dirty).toBe(true);
  act(() => ref.current?.clear());
  expect(events.slice(-2)).toEqual(['model null', 'change null']);
  expect(result.current.valid).toBe(false);
});
it('keeps focus on a scanner Tab, ignores IME and shift+Tab, and treats paste as typing', async () => {
  const scan = vi.fn();
  render(<Example wedgeInterval={1000} onSdScan={scan} />);
  box().focus();
  fireEvent.keyDown(box(), { key: 'A' });
  fireEvent.input(box(), { target: { value: 'A' }, inputType: 'insertText' });
  fireEvent.keyDown(box(), { key: 'B' });
  fireEvent.input(box(), { target: { value: 'AB' }, inputType: 'insertText' });
  expect(fireEvent.keyDown(box(), { key: 'Tab', shiftKey: true })).toBe(true);
  expect(fireEvent.keyDown(box(), { key: 'Tab' })).toBe(false);
  await idle();
  expect(box()).toHaveFocus();
  expect(scan.mock.calls[0]?.[0]).toMatchObject({ code: 'AB', source: 'scanner' });
  fireEvent.compositionStart(box());
  fireEvent.input(box(), { target: { value: 'mã' } });
  fireEvent.keyDown(box(), { key: 'Enter' });
  expect(scan).toHaveBeenCalledOnce();
  fireEvent.compositionEnd(box());
  expect(fireEvent.keyDown(box(), { key: 'Tab' })).toBe(true);
  fireEvent.keyDown(box(), { key: 'Escape' });
  expect(box()).toHaveValue('');
  submit('QR');
  await idle();
  expect(scan.mock.calls[1]?.[0]).toMatchObject({ code: 'QR', source: 'keyboard' });
});
it('reports warn duplicates after validation, undoes only their own history row and keeps the model', async () => {
  const user = userEvent.setup();
  const undo = vi.fn(),
    change = vi.fn(),
    send = vi.fn();
  const counts: number[] = [];
  render(
    <Example
      historySize={2}
      undoable
      onSdUndo={undo}
      onSdScan={send}
      onSdChange={change}
      validate={async (_, ctx) => {
        counts.push(ctx.count);
        return accepted;
      }}
    />,
  );
  submit('Z');
  await idle();
  submit('Z');
  await idle();
  expect(screen.getByRole('alert')).toHaveTextContent('Đã quét 2 lần Z');
  await user.click(screen.getByRole('button', { name: 'Hoàn tác' }));
  expect(undo.mock.calls[0]?.[0]).toBe(send.mock.calls[1]?.[0]);
  expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2);
  expect(box()).toHaveFocus();
  submit('Z');
  await idle();
  expect(counts).toEqual([1, 2, 2]);
  expect(change).toHaveBeenCalledExactlyOnceWith('Z');
});
it('blocks duplicates before validation, keeps rejection messages and limits history', async () => {
  const check = vi.fn(async (code: string): Promise<SdScanResult> =>
    code === 'A' ? accepted : { status: 'rejected', message: 'Missing order' },
  );
  const errors = vi.fn(),
    scan = vi.fn();
  render(
    <Example historySize={1} duplicate="block" validate={check} onSdScanError={errors} onSdScan={scan} />,
  );
  for (const value of ['A', 'A', 'B']) {
    submit(value);
    await idle();
  }
  expect(check).toHaveBeenCalledTimes(2);
  expect(scan.mock.calls.map(([v]) => v.result.status)).toEqual(['accepted', 'duplicate', 'rejected']);
  expect(errors.mock.calls.map(([v]) => v.reason)).toEqual(['duplicate', 'rejected']);
  expect(box()).toHaveAttribute('data-value', 'A');
  expect(screen.getByRole('table')).toHaveTextContent('Missing order');
  expect(screen.getByRole('table')).not.toHaveTextContent('Trùng');
});
it('runs FIFO validation and forgets refused overflow so it can be retried', async () => {
  const first = pending();
  const seen: string[] = [];
  const report = vi.fn();
  const order: string[] = [];
  render(
    <Example
      queueSize={1}
      historySize={4}
      onSdScanError={report}
      onSdScan={(v) => order.push(v.code)}
      validate={async (code, ctx) => {
        seen.push(code + ctx.count);
        return code === 'A' ? first.promise : accepted;
      }}
    />,
  );
  submit('A');
  submit('B');
  submit('C');
  expect(seen).toEqual(['A1']);
  expect(report).toHaveBeenCalledExactlyOnceWith({ reason: 'queue-full', code: 'C' });
  expect(screen.getByRole('alert')).toHaveTextContent('Đang xử lý 2 mã');
  await act(async () => {
    first.resolve(accepted);
  });
  await idle();
  submit('C');
  await idle();
  expect(seen).toEqual(['A1', 'B1', 'C1']);
  expect(order).toEqual(['A', 'B', 'C']);
  expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(5);
});
it('rejects malformed and thrown validator results without publishing an accepted event', async () => {
  const error = new Error('Server');
  const fail = vi.fn(),
    scan = vi.fn();
  render(
    <Example
      onSdScanError={fail}
      onSdScan={scan}
      validate={async (code) => {
        if (code === 'A') throw error;
        return { status: 'bad' } as unknown as SdScanResult;
      }}
    />,
  );
  submit('A');
  await idle();
  submit('B');
  await idle();
  expect(fail.mock.calls[0]?.[0]).toEqual({ code: 'A', reason: 'validate-failed', error });
  expect(fail.mock.calls[1]?.[0]).toMatchObject({
    code: 'B',
    reason: 'validate-failed',
    error: expect.any(TypeError),
  });
  expect(scan).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toHaveTextContent('Không kiểm tra được B');
});
it('finishes the active validation, discards waiting codes on disable and never replays them', async () => {
  const first = pending();
  const events: SdScanEvent[] = [];
  const validate = vi.fn(async (code: string, ctx: SdScanContext) =>
    code === 'A' ? first.promise : { ...accepted, message: String(ctx.count) },
  );
  const props = { validate, onSdScan: (event: SdScanEvent) => events.push(event) };
  const { rerender } = render(<Example {...props} />);
  submit('A');
  submit('B');
  rerender(<Example {...props} disabled />);
  await act(async () => {
    first.resolve(accepted);
  });
  expect(validate).toHaveBeenCalledOnce();
  expect(box()).toBeDisabled();
  rerender(<Example {...props} />);
  submit('B');
  await idle();
  expect(events.map((v) => v.code)).toEqual(['A', 'B']);
  expect(events[1]?.result.message).toBe('1');
});
it('aborts outstanding validation and silences late answers on unmount', async () => {
  const first = pending();
  let signal: AbortSignal | undefined;
  const send = vi.fn();
  const { unmount } = render(
    <Example
      onSdScan={send}
      validate={(_, ctx) => {
        signal = ctx.signal;
        return first.promise;
      }}
    />,
  );
  submit('A');
  submit('B');
  unmount();
  expect(signal?.aborted).toBe(true);
  await act(async () => {
    first.resolve(accepted);
  });
  expect(send).not.toHaveBeenCalled();
});
it('maintains a stable mode label without stealing focus from another input', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  const { rerender } = render(
    <>
      <Example onKeepFocusChange={change} />
      <button>Other</button>
    </>,
  );
  const mode = screen.getByRole('button', { name: 'Máy quét · giữ focus' });
  await user.click(mode);
  expect(change).toHaveBeenCalledExactlyOnceWith(true);
  expect(box()).toHaveFocus();
  await user.click(screen.getByText('Other'));
  expect(screen.getByText('Other')).toHaveFocus();
  rerender(<SdScanInput size="sm" model="X" camera="off" historySize={3} />);
  expect(screen.queryByRole('table')).toBeNull();
  rerender(<SdScanInput model="X" viewed="inline" />);
  expect(screen.getByText('X')).toBeVisible();
  expect(screen.queryByRole('textbox')).toBeNull();
});
