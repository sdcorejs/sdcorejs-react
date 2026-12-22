import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { SdInputNumber, type SdInputNumberRef, type SdInputNumberProps } from '../index.js';
const box = () => screen.getByRole<HTMLInputElement>('textbox');
function Editor({ model: initial, onModelChange, ...props }: SdInputNumberProps) {
  const [model, write] = useState(initial);
  return (
    <SdInputNumber
      {...props}
      model={model}
      onModelChange={(v) => {
        write(v);
        onModelChange?.(v);
      }}
    />
  );
}
const iso = '1,234,567.89',
  vn = '1.234.567,89';
it.each([iso, vn] as const)(
  'enforces the next key before inserting text, with automatic regrouping in %s',
  async (format) => {
    const ref = createRef<SdInputNumberRef>();
    const decimal = format === iso ? '.' : ',',
      group = format === iso ? ',' : '.';
    const user = userEvent.setup();
    render(<Editor model={1234} ref={ref} format={format} precision={2} label="Cost" />);
    await user.click(box());
    await user.keyboard('5' + decimal + '67');
    expect(box()).toHaveValue('12' + group + '345' + decimal + '67');
    expect(fireEvent.keyDown(box(), { key: '8' })).toBe(false);
    expect(fireEvent.keyDown(box(), { key: 'x' })).toBe(false);
    expect(fireEvent.keyDown(box(), { key: decimal })).toBe(false);
    expect(fireEvent.keyDown(box(), { key: 'ArrowLeft' })).toBe(true);
    expect(fireEvent.keyDown(box(), { key: 'v', ctrlKey: true })).toBe(true);
    box().setSelectionRange(0, box().value.length);
    expect(fireEvent.keyDown(box(), { key: '0' })).toBe(true);
    const pattern = new RegExp('^' + ref.current?.regexPattern);
    expect(pattern.test('1' + group + '234' + decimal + '00')).toBe(true);
    expect(pattern.test('1' + group + '23' + decimal + '00')).toBe(false);
  },
);

it.each([
  { model: 22 },
  { precision: 0 },
  { type: 'positive' as const },
  { format: vn as typeof vn },
  { readonly: true },
])('retires a stale composition after %o', (replacement) => {
  const send = vi.fn();
  const props = { model: 12, label: 'Cost', format: iso as typeof iso, precision: 2, onSdChange: send };
  const view = render(<SdInputNumber {...props} />);
  fireEvent.compositionStart(box());
  fireEvent.change(box(), { target: { value: '127' } });
  expect(box()).toHaveValue('127');
  view.rerender(<SdInputNumber {...props} {...replacement} />);
  expect(box()).toHaveValue(String(replacement.model ?? 12));
  fireEvent.compositionEnd(box(), { data: '7' });
  expect(send).not.toHaveBeenCalled();
});

it('does not commit invalid composition or an Enter key from the IME', () => {
  const change = vi.fn(),
    enter = vi.fn();
  render(<Editor label="Price" model={12} onModelChange={change} onKeyupEnter={enter} />);
  fireEvent.compositionStart(box());
  fireEvent.change(box(), { target: { value: '12á' } });
  fireEvent.keyUp(box(), { key: 'Enter' });
  fireEvent.compositionEnd(box(), { data: 'á' });
  expect(box()).toHaveValue('12');
  expect(change).not.toHaveBeenCalled();
  expect(enter).not.toHaveBeenCalled();
  fireEvent.compositionStart(box());
  fireEvent.change(box(), { target: { value: '123' } });
  fireEvent.compositionEnd(box(), { data: '3' });
  expect(change).toHaveBeenCalledExactlyOnceWith(123);
});

it('keeps field IDs, inline and static state, live focus and custom view templates on the same ref', () => {
  const ref = createRef<SdInputNumberRef>();
  const props = {
    ref,
    label: 'Price',
    autoId: 'price',
    id: 'amount',
    model: 0,
    renderLabel: (label: string | undefined) => <strong>{label} label</strong>,
    renderView: (value: number | null | undefined, display: string) => (
      <span>
        {value} shown as {display}
      </span>
    ),
  };
  const view = render(<SdInputNumber {...props} viewed="inline" />);
  expect(ref.current).toMatchObject({
    id: 'amount',
    autoId: 'forms-input-number-price',
    isInline: true,
    isViewed: false,
    isFocused: false,
  });
  act(() => ref.current?.enterInlineEdit());
  expect(ref.current?.isFocused).toBe(true);
  act(() => ref.current?.blur());
  expect(ref.current?.isFocused).toBe(false);
  view.rerender(<SdInputNumber {...props} viewed />);
  expect(ref.current?.isViewed).toBe(true);
  expect(screen.getByText('Price label')).toBeVisible();
  expect(screen.getByText('0 shown as 0')).toBeVisible();
});

it('keeps failed clipboard content out of the model and positions the caret after selection replacement', async () => {
  const change = vi.fn();
  render(<Editor model={123456} label="Cost" format={iso} onModelChange={change} />);
  box().setSelectionRange(1, 3);
  fireEvent.paste(box(), { clipboardData: { getData: () => '0.1.2' } });
  expect(change).not.toHaveBeenCalled();
  expect(box().selectionStart).toBe(1);
  expect(box().selectionEnd).toBe(3);
  fireEvent.paste(box(), { clipboardData: { getData: () => ' 99 ' } });
  await Promise.resolve();
  expect(change).toHaveBeenCalledExactlyOnceWith(199456);
  expect(box()).toHaveValue('199,456');
  expect(box().selectionStart).toBe(3);
});

it('links live bounds errors on touch and retires obsolete text when the value is disabled', () => {
  const props = { label: 'Budget', model: 0, min: 1, hideInlineError: '' as const };
  const view = render(<SdInputNumber {...props} />);
  expect(box()).not.toHaveAttribute('aria-invalid');
  fireEvent.blur(box());
  expect(box()).toHaveAccessibleDescription('Giá trị không được nhỏ hơn 1');
  expect(screen.getByRole('alert')).toHaveClass('sd-input__hidden');
  view.rerender(<SdInputNumber {...props} min={0} inlineError="Rejected" />);
  expect(box()).toHaveAccessibleDescription('Rejected');
  view.rerender(<SdInputNumber {...props} disabled />);
  expect(box()).not.toHaveAttribute('aria-invalid');
  expect(screen.queryByRole('alert')).toBeNull();
});

it('restores the exact unfinished decimal after an invalid composition', () => {
  const change = vi.fn();
  render(<Editor label="Cost" model={12} format={vn} onModelChange={change} />);
  fireEvent.change(box(), { target: { value: '12,00' } });
  expect(box()).toHaveValue('12,00');
  fireEvent.compositionStart(box());
  fireEvent.change(box(), { target: { value: '12,00đ' } });
  fireEvent.compositionEnd(box(), { data: 'đ' });
  expect(box()).toHaveValue('12,00');
  expect(change).not.toHaveBeenCalled();
});

it('ignores intermediate native composing input after parent replacement', () => {
  const change = vi.fn();
  const view = render(<SdInputNumber model={12} onModelChange={change} />);
  fireEvent.compositionStart(box());
  view.rerender(<SdInputNumber model={42} onModelChange={change} />);
  fireEvent.input(box(), { target: { value: '123' }, isComposing: true });
  fireEvent.compositionEnd(box(), { data: '3' });
  expect(box()).toHaveValue('42');
  expect(change).not.toHaveBeenCalled();
});

it.each([
  [{ key: 'a' }, false],
  [{ key: '¡', altKey: true }, false],
  [{ key: '😀' }, false],
  [{ key: 'q', ctrlKey: true, altKey: true, modifierAltGraph: true }, false],
  [{ key: 'c', metaKey: true }, true],
  [{ key: 'z', ctrlKey: true }, true],
  [{ key: 'Enter' }, true],
  [{ key: 'Escape' }, true],
  [{ key: 'k', keyCode: 229 }, true],
])('filters characters and leaves other keys alone: %o', (init, allowed) => {
  render(<Editor label="Price" model={12} />);
  expect(fireEvent.keyDown(box(), init)).toBe(allowed);
});
