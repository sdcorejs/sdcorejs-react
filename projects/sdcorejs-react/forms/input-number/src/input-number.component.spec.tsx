import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { SdInputNumber, type SdInputNumberRef } from '../index.js';

describe('SdInputNumber', () => {
  it.each([
    ['1.234.567,89', '1.234,56'],
    ['1,234,567.89', '1,234.56'],
  ] as const)('pastes both formats and truncates without rounding in %s', (format, expected) => {
    const changes = vi.fn();
    function Example() {
      const [amount, setAmount] = useState<number | null>(null);
      return (
        <SdInputNumber
          model={amount}
          format={format}
          precision={2}
          label="Price"
          onModelChange={setAmount}
          onSdChange={changes}
        />
      );
    }
    render(<Example />);
    const input = screen.getByRole('textbox', { name: 'Price' });
    expect(input).toHaveAttribute('autocomplete', 'off');
    fireEvent.paste(input, { clipboardData: { getData: () => ' 1 234,569 ' } });
    expect(input).toHaveValue(expected);
    expect(changes).toHaveBeenCalledExactlyOnceWith(1234.56);
    for (const text of ['1e3', '12,34,56', '1.2.3', 'NaN', '€10']) {
      fireEvent.paste(input, { clipboardData: { getData: () => text } });
    }
    expect(changes).toHaveBeenCalledOnce();
    expect(input).toHaveValue(expected);
  });
  it('keeps zero, validates bounds and clears in callback order', () => {
    const events: unknown[] = [];
    const ref = createRef<SdInputNumberRef>();
    render(
      <SdInputNumber
        model={0}
        clearable
        ref={ref}
        min={1}
        onModelChange={(value) => events.push(value)}
        onSdChange={(value) => events.push(value)}
        onCleared={() => events.push('cleared')}
      />,
    );
    const input = screen.getByRole('textbox');
    expect(input).toHaveValue('0');
    fireEvent.blur(input);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Xóa' }));
    expect(events).toEqual([null, null, 'cleared']);
    expect(ref.current?.formControl.dirty).toBe(true);
  });
  it('allows an incomplete decimal and reports one numeric blur', () => {
    const onSdBlur = vi.fn();
    const onModelChange = vi.fn();
    render(<SdInputNumber model={12} onSdBlur={onSdBlur} onModelChange={onModelChange} />);
    const editor = screen.getByRole('textbox');
    fireEvent.change(editor, { target: { value: '12.' } });
    expect(editor).toHaveValue('12.');
    fireEvent.blur(editor);
    expect(editor).toHaveValue('12');
    expect(onSdBlur).toHaveBeenCalledExactlyOnceWith(12);
    expect(onModelChange).not.toHaveBeenCalled();
  });
});
