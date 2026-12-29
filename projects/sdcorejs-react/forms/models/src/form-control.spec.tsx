import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { sdViewedTransform, useSdForm, useSdFormControl } from '../index.js';

describe('controlled form state', () => {
  it('restores displaced controls, unregisters on rename and excludes disabled fields', () => {
    const { result } = renderHook(() => useSdForm({ appearance: 'fill' }));
    const form = result.current;
    const first = renderHook(() => useSdFormControl({ form, name: 'code', model: 0 }));
    const second = renderHook(
      ({ name, disabled }) => useSdFormControl({ form, name, disabled, model: false }),
      { initialProps: { name: 'code', disabled: false } },
    );
    expect(form.value).toEqual({ code: false });
    act(() => first.result.current.markAsDirty());
    expect(form.get('code')?.dirty).toBe(false);
    second.rerender({ name: 'flag', disabled: false });
    expect(form.value).toEqual({ code: 0, flag: false });
    expect(form.get('code')?.dirty).toBe(true);
    second.rerender({ name: 'flag', disabled: true });
    expect(form.value).toEqual({ code: 0 });
    first.unmount();
    second.unmount();
    expect(form.value).toEqual({});
  });

  it('separates submission validity from visible errors and resets only interaction', () => {
    const form = renderHook(() => useSdForm()).result.current;
    const { result } = renderHook(() =>
      useSdFormControl<string>({ model: '', form, name: 'email', required: true }),
    );
    expect(form.invalid).toBe(true);
    expect(result.current.visibleErrorMessage).toBeUndefined();
    act(() => form.markAllAsTouched());
    expect(result.current.visibleErrorMessage).toBe('Vui lòng nhập thông tin');
    act(() => result.current.markAsDirty());
    act(() => form.reset());
    expect(form.get('email')).toMatchObject({ dirty: false, touched: false, invalid: true, value: '' });
    expect(sdViewedTransform('inline')).toBe('inline');
    expect(sdViewedTransform('')).toBe(true);
    expect(sdViewedTransform(null)).toBe(false);
  });

  it('discards stale responses and reports rejected validators without exposing internal messages', async () => {
    let finish!: (message: string) => void;
    const old = new Promise<string>((resolve) => {
      finish = resolve;
    });
    const validator = vi.fn(async (value: string | null) => {
      if (value === 'old') return old;
      if (value === 'failed') throw new Error('private failure');
      return '';
    });
    const form = renderHook(() => useSdForm()).result.current;
    const { result, rerender } = renderHook(
      (model: string) => useSdFormControl({ form, name: 'contact', model, required: true, validator }),
      { initialProps: '' },
    );
    expect(validator).not.toHaveBeenCalled();
    rerender('old');
    expect(form.pending).toBe(true);
    expect(form.valid).toBe(false);
    rerender('new');
    await waitFor(() => expect(form.valid).toBe(true));
    await act(async () => {
      finish('Obsolete');
    });
    expect(form.valid).toBe(true);
    rerender('failed');
    await waitFor(() => expect(form.invalid).toBe(true));
    expect(result.current.errorMessage).toContain('contact');
    expect(result.current.errorMessage).not.toContain('private failure');
    act(() => result.current.reValidate());
    await waitFor(() => expect(form.pending).toBe(false));
    expect(validator).toHaveBeenCalledTimes(4);
  });

  it('keeps the last answer for the same value while a validator from the JSX runs again', async () => {
    const waits: ((message: string) => void)[] = [];
    const validator = () => () => new Promise<string>((resolve) => waits.push(resolve));
    const { result, rerender } = renderHook(
      ({ model, check }) => useSdFormControl({ model, validator: check }),
      { initialProps: { model: 'a', check: validator() } },
    );
    act(() => result.current.markAsTouched());
    await waitFor(() => expect(waits).toHaveLength(1));
    await act(async () => waits[0]!('Taken'));
    expect(result.current.visibleErrorMessage).toBe('Taken');
    rerender({ model: 'a', check: validator() });
    expect(result.current).toMatchObject({ visibleErrorMessage: 'Taken', pending: true });
    await waitFor(() => expect(waits).toHaveLength(2));
    await act(async () => waits[1]!(''));
    expect(result.current).toMatchObject({ visibleErrorMessage: undefined, pending: false });
    // Another value never shows the answer for this one.
    rerender({ model: 'a', check: validator() });
    await waitFor(() => expect(waits).toHaveLength(3));
    await act(async () => waits[2]!('Taken'));
    rerender({ model: 'b', check: validator() });
    expect(result.current.visibleErrorMessage).toBeUndefined();
  });

  it('matches the Angular validator normalization while preserving the actual model', async () => {
    const validator = vi.fn(() => '');
    const { result, rerender } = renderHook(
      (model: number | boolean) => useSdFormControl({ model, validator }),
      { initialProps: 0 as number | boolean },
    );
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(validator).toHaveBeenLastCalledWith(0);
    rerender(false);
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(validator).toHaveBeenLastCalledWith(null);
    expect(result.current.value).toBe(false);
  });
});
