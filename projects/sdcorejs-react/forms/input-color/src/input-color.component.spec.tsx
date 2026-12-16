import type {} from '@testing-library/jest-dom/vitest';
import { createRef } from 'react';
import { act, render, renderHook, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { useSdForm } from '../../models/index.js';
import { SD_INPUT_COLOR_HEX_PATTERN, SdInputColor, type SdInputColorRef } from '../index.js';

describe('SdInputColor', () => {
  it('keeps a transparent selection distinct from malformed or empty text without leaking the alpha byte into the picker', () => {
    const ref = createRef<SdInputColorRef>();
    const change = vi.fn();
    const props = { label: 'Accent', ref, onSdChange: change };
    const view = render(<SdInputColor {...props} />);
    const swatch = screen.getByRole('button');
    const picker = view.container.querySelector('input[type=color]');
    expect(swatch).toHaveClass('sd-input-color__swatch--empty');
    expect(ref.current?.hexPattern).toBe(SD_INPUT_COLOR_HEX_PATTERN);
    expect(SD_INPUT_COLOR_HEX_PATTERN).toBe('^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$');
    expect(picker).toHaveAttribute('aria-hidden', 'true');
    expect(picker).toHaveAttribute('tabindex', '-1');
    view.rerender(<SdInputColor {...props} model="#abcdef00" />);
    expect(swatch).not.toHaveClass('sd-input-color__swatch--empty');
    expect(ref.current?.swatchColor).toBe('#abcdef00');
    expect(ref.current?.pickerSafeValue).toBe('#abcdef');
    expect(picker).toHaveValue('#abcdef');
    view.rerender(<SdInputColor {...props} model="#abcd" />);
    expect(swatch).toHaveClass('sd-input-color__swatch--empty');
    expect(ref.current?.swatchColor).toBe('transparent');
    expect(picker).toHaveValue('#000000');
    expect(change).not.toHaveBeenCalled();
  });

  it('registers explicitly named colors only and does not submit the picker proxy', () => {
    const form = renderHook(() => useSdForm()).result.current;
    const view = render(
      <form>
        <SdInputColor label="Brand" form={form} model="#123" />
      </form>,
    );
    expect(form.value).toEqual({});
    view.rerender(
      <form>
        <SdInputColor label="Brand" form={form} name="brand" model="#12345678" />
      </form>,
    );
    expect(form.value).toEqual({ brand: '#12345678' });
    expect([...new FormData(view.container.querySelector('form')!).entries()]).toEqual([
      ['brand', '#12345678'],
    ]);
    view.rerender(
      <form>
        <SdInputColor label="Brand" form={form} name="other" model="#1234" />
      </form>,
    );
    expect(form.get('brand')).toBeUndefined();
    expect(form.invalid).toBe(true);
    view.unmount();
    expect(form.value).toEqual({});
  });

  it('localizes the picker action and the error, including with hidden inline errors', () => {
    const example = (language: 'en' | 'vi') => (
      <SdCoreProvider configuration={{ language }}>
        <SdInputColor label="Accent" model="bad" hideInlineError="" />
      </SdCoreProvider>
    );
    const view = render(example('en'));
    const input = screen.getByRole('textbox');
    fireEvent.blur(input);
    expect(screen.getByRole('button', { name: 'Choose Accent' })).toBeEnabled();
    expect(input).toHaveAccessibleDescription('Invalid hex color');
    view.rerender(example('vi'));
    expect(screen.getByRole('button', { name: 'Chọn Accent' })).toBeEnabled();
    expect(input).toHaveAccessibleDescription('Mã màu HEX không hợp lệ');
  });

  it.each([false, 'inline'] as const)(
    'keeps the proxy outside the tab order and honors picker and clear guards, viewed=%s',
    (viewed) => {
      const ref = createRef<SdInputColorRef>();
      const events: unknown[] = [];
      const props = {
        label: 'Accent',
        model: '#aBc',
        viewed,
        ref,
        onModelChange: (v: string | null) => events.push(['model', v]),
        onSdChange: (v: string | null) => events.push(['sd', v]),
      };
      const view = render(<SdInputColor {...props} />);
      expect(ref.current?.isInline).toBe(viewed === 'inline');
      expect(ref.current?.isViewed).toBe(false);
      expect(ref.current?.pickerSafeValue).toBe('#aaBBcc');
      const picker = view.container.querySelector<HTMLInputElement>('input[type=color]')!;
      const open = vi.spyOn(picker, 'click');
      ref.current?.openPicker();
      fireEvent.click(screen.getByRole('button'));
      expect(open).toHaveBeenCalledTimes(2);
      fireEvent.input(picker, { target: { value: '#654321' } });
      expect(events).toEqual([
        ['model', '#654321'],
        ['sd', '#654321'],
      ]);
      view.rerender(<SdInputColor {...props} readonly="" />);
      ref.current?.openPicker();
      ref.current?.clear();
      expect(open).toHaveBeenCalledTimes(2);
      const stop = vi.fn();
      view.rerender(<SdInputColor {...props} required="" />);
      ref.current?.clear({ stopPropagation: stop });
      expect(stop).toHaveBeenCalledOnce();
      expect(events).toHaveLength(2);
      view.rerender(<SdInputColor {...props} />);
      act(() => ref.current?.clear());
      expect(events.slice(2)).toEqual([
        ['model', null],
        ['sd', null],
      ]);
      view.rerender(<SdInputColor {...props} disabled="" />);
      expect(ref.current?.isViewed).toBe(viewed === 'inline');
      expect(ref.current?.isInline).toBe(false);
      view.rerender(<SdInputColor {...props} viewed />);
      expect(ref.current?.isViewed).toBe(true);
      expect(screen.queryByRole('textbox')).toBeNull();
      expect(view.container.querySelector('input[type=color]')).toBeNull();
      ref.current?.openPicker();
      ref.current?.clear();
      expect(events).toHaveLength(4);
    },
  );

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
