import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import {
  HandleSdCustomValidator,
  SdInlineErrorValidator,
  sdFormControlState,
  sdViewedTransform,
  sdViewedInline,
  useSdForm,
  useSdFormControl,
  type SdFormControlSnapshot,
  type SdSearch,
  type SdSearchReq,
  type SdSelectionData,
  type SdViewedInlineApi,
  type SdViewedInput,
} from '../index.js';
import type * as Select from '../../select/index.js';

describe('form models', () => {
  it('creates a fresh neutral snapshot without a control', () => {
    const empty = { value: undefined, disabled: false, invalid: false, touched: false };
    expect(sdFormControlState(null)).toStrictEqual(empty);
    expect(sdFormControlState(undefined)).toStrictEqual(empty);
  });

  it.each([0, false, '', null, undefined, 'X'])(
    'preserves %s and separates submission errors from visible errors',
    (model) => {
      const { result } = renderHook(() => useSdFormControl({ model, inlineError: 'Rejected' }));
      const snapshot = () => sdFormControlState(result.current);
      const initial = snapshot();
      expect(result.current.invalid).toBe(true);
      expect(initial).toStrictEqual({ value: model, invalid: false, touched: false, disabled: false });
      act(() => result.current.markAsDirty());
      expect(snapshot()).toMatchObject({ invalid: true, touched: false });
      act(() => {
        result.current.markAsPristine();
        result.current.markAsTouched();
      });
      expect(snapshot()).toMatchObject({ invalid: true, touched: true });
      expect(initial.invalid).toBe(false);
      act(() => result.current.reset());
      expect(snapshot()).toStrictEqual(initial);
    },
  );

  it('reads disabled and inactive state from the committed registry on each call', () => {
    const { result: form } = renderHook(() => useSdForm());
    const field = renderHook(
      (disabled: boolean) =>
        useSdFormControl({ form: form.current, name: 'price', model: 0, inlineError: 'Check', disabled }),
      { initialProps: false },
    );
    const read = () => sdFormControlState(form.current.get('price'));
    act(() => form.current.markAllAsTouched());
    expect(read()).toStrictEqual({ value: 0, disabled: false, invalid: true, touched: true });
    field.rerender(true);
    expect(read()).toStrictEqual({ value: 0, disabled: true, invalid: false, touched: true });
    expect(form.current.value).toEqual({});
    field.unmount();
    expect(read().value).toBeUndefined();
  });

  it('keeps a new registration after an old cleanup is repeated', () => {
    const form = renderHook(() => useSdForm()).result.current;
    const field = renderHook(() => useSdFormControl({ name: 'code', model: 0 })).result.current;
    const read = () => field;
    const cleanup = form.register('code', read);
    cleanup();
    const release = form.register('code', read);
    cleanup();
    expect(form.value).toEqual({ code: 0 });
    release();
    expect(form.value).toEqual({});
  });

  it('releases only the requested duplicate when two registrations use the same reader', () => {
    const form = renderHook(() => useSdForm()).result.current;
    const first = renderHook(() => useSdFormControl({ name: 'code', model: 1 })).result.current;
    const second = renderHook(() => useSdFormControl({ name: 'code', model: 2 })).result.current;
    const read = () => first;
    const releaseFirst = form.register('code', read);
    const releaseSecond = form.register('code', () => second);
    const releaseLast = form.register('code', read);
    expect(form.value).toEqual({ code: 1 });
    releaseLast();
    expect(form.value).toEqual({ code: 2 });
    releaseSecond();
    expect(form.value).toEqual({ code: 1 });
    releaseFirst();
    expect(form.value).toEqual({});
  });

  const modes: [SdViewedInput, boolean | 'inline'][] = [
    [undefined, false],
    [false, false],
    [true, true],
    ['', true],
    [null, false],
    ['inline', 'inline'],
  ];
  it.each(modes)('resolves %s to %s and gates opening on editability', (input, expected) => {
    const mode = sdViewedTransform(input);
    expect(mode).toBe(expected);
    for (const disabled of [true, false]) {
      const open = vi.fn();
      const state: SdViewedInlineApi = sdViewedInline(mode, open, disabled);
      const inline = mode === 'inline' && !disabled;
      expect(state.isInline).toBe(inline);
      expect(state.isViewed).toBe(mode === true || (mode === 'inline' && disabled));
      state.enterInlineEdit();
      expect(open).toHaveBeenCalledTimes(inline ? 1 : 0);
      expect(() => sdViewedInline(mode).enterInlineEdit()).not.toThrow();
    }
  });

  it('validates a minimal control with distinct inline and custom errors', async () => {
    const validator = vi.fn((value: number | null) => (value === 0 ? 'Zero' : ''));
    const run = HandleSdCustomValidator(validator);
    expect(SdInlineErrorValidator({ value: 0 })).toEqual({ inlineError: true });
    expect(await run({ value: 0 })).toEqual({ customValidator: 'Zero' });
    expect(await run({ value: undefined })).toBeNull();
    expect(validator).toHaveBeenLastCalledWith(null);
    const asyncRule = HandleSdCustomValidator<boolean>(async (value) => (value === null ? 'Missing' : ''));
    expect(await asyncRule({ value: false })).toEqual({ customValidator: 'Missing' });
    expect(await asyncRule({ value: true })).toBeNull();
    expect(await HandleSdCustomValidator(undefined)({ value: 'x' })).toBeNull();
    await expect(
      HandleSdCustomValidator(async () => {
        throw Error('offline');
      })({ value: null }),
    ).rejects.toThrow('offline');
  });

  it('retires async validation when a new inline error or disabled owner takes priority', async () => {
    let finish!: (message: string) => void;
    const task = new Promise<string>((resolve) => {
      finish = resolve;
    });
    const validator = vi.fn().mockReturnValueOnce(task).mockResolvedValue('');
    const { result, rerender } = renderHook(
      ({ disabled, inlineError }) => useSdFormControl({ model: 0, validator, disabled, inlineError }),
      { initialProps: { disabled: false, inlineError: '' } },
    );
    expect(result.current.pending).toBe(true);
    rerender({ disabled: false, inlineError: 'Review' });
    expect(result.current.pending).toBe(false);
    await act(async () => finish('Old'));
    expect(result.current.errorMessage).toBe('Review');
    rerender({ disabled: true, inlineError: '' });
    expect(result.current.errorMessage).toBeUndefined();
    expect(validator).toHaveBeenCalledOnce();
    rerender({ disabled: false, inlineError: '' });
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.invalid).toBe(false);
    expect(validator).toHaveBeenCalledTimes(2);
  });

  it('preserves the selection declaration path and the nullable snapshot type', () => {
    type City = { id: number; name: string };
    expectTypeOf<SdSearch<City>>().toEqualTypeOf<Select.SdSearch<City>>();
    expectTypeOf<SdSearchReq<number>>().toEqualTypeOf<Select.SdSearchReq<number>>();
    expectTypeOf<SdSelectionData<City>>().toEqualTypeOf<Select.SdSelectionData<City>>();
    const { result } = renderHook(() => useSdFormControl<number>({ model: null }));
    expectTypeOf(sdFormControlState(result.current)).toEqualTypeOf<SdFormControlSnapshot<number | null>>();
  });
});

it('rebinds the parent and name without leaking state or losing an edited field', () => {
  const left = renderHook(() => useSdForm()).result.current;
  const right = renderHook(() => useSdForm()).result.current;
  const owner = renderHook(() => useSdFormControl({ form: left, name: 'key', model: 'original' }));
  const field = renderHook(
    ({ form, name, disabled, readonly, viewed }) =>
      useSdFormControl({
        form,
        name,
        model: 0,
        disabled,
        readonly,
        viewed,
        inlineError: 'Review',
      }),
    { initialProps: { form: left, name: 'key', disabled: false, readonly: false, viewed: false } },
  );
  expect(left.value).toEqual({ key: 0 });
  act(() => {
    field.result.current.markAsDirty();
    field.result.current.markAsTouched();
  });
  field.rerender({ form: right, name: 'key', disabled: false, readonly: true, viewed: true });
  expect(left.get('key')).toBe(owner.result.current);
  expect(right.get('key')).toMatchObject({
    value: 0,
    touched: true,
    dirty: true,
    readonly: true,
    isViewed: true,
    disabled: false,
  });
  expect(right.invalid).toBe(true);
  expect(right.value).toEqual({ key: 0 });
  field.rerender({ form: right, name: 'cost', disabled: true, readonly: true, viewed: false });
  expect(right.get('key')).toBeUndefined();
  expect(right.get('cost')?.disabled).toBe(true);
  expect(right.value).toEqual({});
  expect(right.valid).toBe(true);
  field.unmount();
  expect(right.get('cost')).toBeUndefined();
  expect(left.value).toEqual({ key: 'original' });
});
