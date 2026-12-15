import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { act, fireEvent, render, screen, renderHook } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { it, vi, expect } from 'vitest';
import { useSdForm } from '../../models/index.js';
import { SdChip, type SdChipProps, type SdChipRef } from '../index.js';

function Example({ model: initial = [], ...props }: SdChipProps) {
  const [model, change] = useState(initial);
  return (
    <SdChip
      label="Tags"
      {...props}
      model={model}
      onModelChange={(v) => {
        change(v);
        props.onModelChange?.(v);
      }}
    />
  );
}
const box = () => screen.getByRole('textbox');
const paste = (s: string) => fireEvent.paste(box(), { clipboardData: { getData: () => s } });
it('preserves zeros, rejects equivalent duplicates, trims and commits once on a separator', async () => {
  const initial = Object.freeze([0, 1]);
  const order: string[] = [];
  const user = userEvent.setup();
  render(
    <Example
      model={initial}
      onModelChange={(v) => order.push('model ' + v)}
      onSdChange={(v) => order.push('event ' + v)}
    />,
  );
  expect(screen.getByText('0')).toBeVisible();
  await user.type(box(), '1{Enter}');
  expect(screen.getByRole('status')).toHaveTextContent('đã có');
  expect(box()).toHaveValue('');
  await user.type(box(), ' Mai ,');
  expect(initial).toEqual([0, 1]);
  expect(order).toEqual(['model 0,1,Mai', 'event 0,1,Mai']);
});
it('publishes a list paste once, retains refusals and announces duplicates and overflow', () => {
  const send = vi.fn();
  render(
    <Example
      model={['A']}
      maxCount={3}
      chipTransform={(s) => s.trim().toUpperCase() || null}
      chipValidator={(v) => (v === 'BAD' ? 'core.form.input.invalid-pattern' : null)}
      onSdChange={send}
    />,
  );
  expect(paste('plain')).toBe(true);
  expect(paste('a, b\n bad\tc,d')).toBe(false);
  expect(send).toHaveBeenCalledExactlyOnceWith(['A', 'B', 'C']);
  expect(screen.getByRole('alert')).toHaveTextContent('Định dạng không hợp lệ');
  expect(box()).toHaveValue('bad, d');
  expect(screen.getByRole('status')).toHaveTextContent('Đã thêm 2 · bỏ 1 trùng · Đã đủ 3 giá trị');
  fireEvent.change(box(), { target: { value: 'x' } });
  expect(screen.queryByRole('alert')).toBeNull();
  fireEvent.keyDown(box(), { key: 'Enter' });
  expect(send).toHaveBeenCalledOnce();
  expect(box()).toHaveValue('x');
});
it('uses the configured keys and honors IME and addOnBlur=false', async () => {
  const user = userEvent.setup();
  const send = vi.fn();
  render(<Example separators={[';']} addOnBlur={false} onModelChange={send} />);
  await user.type(box(), 'a,b');
  fireEvent.keyDown(box(), { key: ';', isComposing: true });
  expect(send).not.toHaveBeenCalled();
  await user.keyboard(';drop');
  await user.tab();
  expect(box()).toHaveValue('');
  expect(send).toHaveBeenCalledExactlyOnceWith(['a,b']);
});
it('handles submission, required and count rules with a single registration', async () => {
  const user = userEvent.setup();
  const { result } = renderHook(() => useSdForm());
  render(<Example required min={9} minCount={2} maxCount={3} clearable name="tags" form={result.current} />);
  expect(result.current.valid).toBe(false);
  expect(screen.queryByRole('alert')).toBeNull();
  act(() => result.current.markAllAsTouched());
  expect(screen.getByRole('alert')).toHaveTextContent('Vui lòng nhập thông tin');
  await user.type(box(), 'one{Enter}');
  expect(screen.getByRole('alert')).toHaveTextContent('ít nhất 2');
  await user.type(box(), 'two');
  await user.tab();
  expect(result.current.value).toEqual({ tags: ['one', 'two'] });
  expect(result.current.valid).toBe(true);
  expect(screen.queryByRole('button', { name: 'Xoá tất cả' })).toBeNull();
});
it('respects protected chips during Backspace, Delete, direct removal and clear', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  const ref = createRef<SdChipRef>();
  render(<Example ref={ref} model={['A', 0]} removable={(v) => v !== 0} clearable onModelChange={change} />);
  await user.click(box());
  await user.keyboard('{Backspace}{Backspace}');
  expect(screen.getByRole('status')).toHaveTextContent('Không xoá được');
  expect(ref.current?.formControl.touched).toBe(false);
  act(() => ref.current?.remove(0));
  expect(change).not.toHaveBeenCalled();
  await user.keyboard('{ArrowLeft}{Delete}');
  expect(change).toHaveBeenCalledExactlyOnceWith([0]);
  expect(box()).toHaveFocus();
  await user.keyboard('B{Enter}C{Enter}');
  await user.click(screen.getByRole('button', { name: 'Xoá tất cả' }));
  expect(change).toHaveBeenLastCalledWith([0]);
  expect(screen.getByRole('button', { name: 'Xoá tất cả' })).toBeDisabled();
  expect(box()).toHaveFocus();
});
it('folds on blur, opens all tokens on focus and follows late parent writes', async () => {
  const user = userEvent.setup();
  const props = { label: 'Tags', maxVisible: 1 };
  const { rerender } = render(<SdChip {...props} model={['a', 'b', 'c']} />);
  expect(screen.queryByText('b')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Xem thêm 2' }));
  expect(box()).toHaveFocus();
  expect(screen.getByText('b')).toBeVisible();
  rerender(<SdChip {...props} model={[]} disabled />);
  expect(box()).toBeDisabled();
  expect(screen.queryByText('a')).toBeNull();
  rerender(<SdChip {...props} model={['Q', 0]} viewed hyperlink="/tags" />);
  expect(screen.getByRole('link')).toHaveTextContent('Q, 0');
});
it('uses the caller refusal until editing and keeps label/error associations in hidden mode', async () => {
  const user = userEvent.setup();
  const send = vi.fn();
  render(
    <Example chipValidator={(v) => (v === 'X' ? 'Invalid tag' : null)} hideInlineError onSdChange={send} />,
  );
  await user.type(box(), 'X{Enter}');
  expect(box()).toHaveValue('X');
  expect(box()).toHaveAccessibleDescription('Invalid tag');
  expect(send).not.toHaveBeenCalled();
  await user.keyboard('1{Enter}');
  expect(send).toHaveBeenCalledExactlyOnceWith(['X1']);
  expect(box()).not.toHaveAttribute('aria-describedby');
});
it('blocks text changes when adding is disabled but allows explicit removal', () => {
  const change = vi.fn();
  const ref = createRef<SdChipRef>();
  render(<Example ref={ref} model={['A']} addable={false} onSdChange={change} />);
  expect(box()).toHaveAttribute('readonly');
  expect(box()).toHaveAttribute('tabindex', '-1');
  act(() => ref.current?.add('B'));
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Xoá A' }));
  expect(change).toHaveBeenCalledExactlyOnceWith([]);
});
