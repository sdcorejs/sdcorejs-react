import type {} from '@testing-library/jest-dom/vitest';
import { createRef } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { SdInputColor, type SdInputColorRef } from '../index.js';

describe('SdInputColor', () => {
  it('keeps swatch and native picker in sync with boolean attributes and required clear guards', () => {
    const ref = createRef<SdInputColorRef>();
    const change = vi.fn();
    const props = { ref, model: '#abc', onModelChange: change };
    const view = render(
      <SdInputColor {...props} disabled="false" readonly="false" required="" clearable="" />,
    );
    const picker = view.container.querySelector('input[type=color]')!;
    const swatch = screen.getByRole('button');
    expect(swatch).toBeEnabled();
    expect(picker).toBeEnabled();
    expect(screen.getByRole('textbox')).toBeRequired();
    ref.current?.clear();
    expect(change).not.toHaveBeenCalled();
    view.rerender(<SdInputColor {...props} readonly="" required="false" />);
    expect(picker).toBeDisabled();
    expect(swatch).toBeDisabled();
    ref.current?.clear();
    expect(change).not.toHaveBeenCalled();
    view.rerender(<SdInputColor {...props} required="false" />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '' } });
    expect(change).toHaveBeenCalledExactlyOnceWith(null);
  });

  it.each([
    ['#ABC', '#AABBCC'],
    ['#123456AA', '#123456'],
    ['bad', '#000000'],
  ])('derives safe native color for %s', (model, expected) => {
    const ref = createRef<SdInputColorRef>();
    render(<SdInputColor ref={ref} model={model} />);
    expect(ref.current?.pickerSafeValue).toBe(expected);
    expect(ref.current?.swatchColor).toBe(model === 'bad' ? 'transparent' : model);
    expect(screen.getByPlaceholderText('#RRGGBB')).toHaveValue(model);
  });
  it('commits picker and text clear once each and blocks readonly changes', () => {
    const model = vi.fn();
    const sd = vi.fn();
    const ref = createRef<SdInputColorRef>();
    const props = { ref, model: '#abcdef', onModelChange: model, onSdChange: sd, clearable: true };
    const view = render(<SdInputColor {...props} />);
    const picker = view.container.querySelector('input[type=color]')!;
    fireEvent.input(picker, { target: { value: '#888888' } });
    expect(model).toHaveBeenCalledExactlyOnceWith('#888888');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '' } });
    expect(sd.mock.calls).toEqual([['#888888'], [null]]);
    view.rerender(<SdInputColor {...props} readonly />);
    ref.current?.clear();
    expect(model).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('button', { name: 'Xóa' })).toBeNull();
  });
});
