import type {} from '@testing-library/jest-dom/vitest';
import { createRef } from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SdAutocomplete, type SdAutocompleteRef } from '../../autocomplete/index.js';
import { useSdForm } from '../../models/index.js';
import { SdSelect, type SdSelectRef } from '../index.js';

const required = 'Vui lòng nhập thông tin';
const region = { id: 0, name: 'Miền Trung' };

describe('selection form state', () => {
  it.each(['select', 'autocomplete'])(
    'links %s validation, reset and disabled state to the registered field',
    (kind) => {
      const { result } = renderHook(() => useSdForm());
      const form = result.current;
      const onModelChange = vi.fn();
      function field(disabled = false, inlineError?: string) {
        const props = {
          name: 'city',
          autoId: 'city',
          label: 'City',
          form,
          disabled,
          helperText: 'Hint',
          required: !inlineError,
          hideInlineError: true,
          inlineError,
          onModelChange,
        };
        return kind === 'select' ? (
          <SdSelect {...props} multiple model={[]} />
        ) : (
          <SdAutocomplete {...props} model="" />
        );
      }
      const view = render(field());
      const input = screen.getByRole('combobox', { name: 'City' });
      const state = view.container.querySelector('[data-autoid="forms-' + kind + '-city"]');
      expect(form.invalid).toBe(true);
      expect(state).toHaveAttribute('data-empty', 'true');
      expect(state).toHaveAttribute('data-invalid', 'false');
      expect(input).toHaveAccessibleDescription('Hint');
      expect(input).toHaveAttribute('aria-required', 'true');
      expect(screen.queryByRole('alert')).toBeNull();
      act(() => form.markAllAsTouched());
      expect(state).toHaveAttribute('data-invalid', 'true');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(input).toHaveAccessibleDescription(required);
      expect(screen.getByRole('alert')).toHaveTextContent(required);
      view.rerender(field(false, 'Unavailable'));
      expect(input).toHaveAccessibleDescription('Unavailable');
      act(() => form.reset());
      expect(input).toHaveAccessibleDescription('Hint');
      expect(input).not.toHaveAttribute('aria-invalid', 'true');
      expect(form.get('city')).toMatchObject({ touched: false, dirty: false, invalid: true });
      view.rerender(field(true));
      expect(input).toBeDisabled();
      expect(form.valid).toBe(true);
      expect(form.value).toEqual({});
      expect(onModelChange).not.toHaveBeenCalled();
    },
  );

  it('normalizes a single multiple-select key for form submission, validation and QA while keeping the VALUE request scalar', async () => {
    const { result } = renderHook(() => useSdForm());
    const form = result.current;
    const validator = vi.fn(async () => '');
    const changed = vi.fn();
    const items = vi.fn(async () => [region]);
    const props = {
      form,
      name: 'region',
      multiple: true,
      items,
      valueField: 'id',
      displayField: 'name',
      required: true,
      onModelChange: changed,
      onSdChange: changed,
      onSdSelection: changed,
      validator,
    } as const;
    const view = render(<SdSelect {...props} model={0} />);
    await waitFor(() => expect(form.valid).toBe(true));
    expect(items).toHaveBeenCalledExactlyOnceWith({ type: 'VALUE', value: 0 });
    expect(form.value).toEqual({ region: [0] });
    expect(validator).toHaveBeenCalledExactlyOnceWith([0]);
    expect(view.container.querySelector('[data-value]')).toHaveAttribute('data-value', '[0]');
    view.rerender(<SdSelect {...props} model={0} helperText="One region" />);
    expect(validator).toHaveBeenCalledTimes(1);
    view.rerender(<SdSelect {...props} model={[]} />);
    expect(form.invalid).toBe(true);
    expect(form.get('region')).toMatchObject({ dirty: false, touched: false, errorMessage: required });
    expect(validator).toHaveBeenCalledTimes(1);
    expect(changed).not.toHaveBeenCalled();
  });

  it('compares the final multiple selection against the normalized opening value', async () => {
    const ref = createRef<SdSelectRef<number>>();
    const edit = vi.fn();
    const commit = vi.fn();
    const props = {
      ref,
      items: [0, 1],
      multiple: true,
      onModelChange: edit,
      onSdChange: commit,
      onSdSelection: commit,
    };
    const view = render(<SdSelect {...props} model={0} />);
    act(() => ref.current?.open());
    act(() => ref.current?.toggleSelectAll());
    view.rerender(<SdSelect {...props} model={[0, 1]} />);
    fireEvent.click(await screen.findByRole('option', { name: '1' }));
    expect(edit.mock.calls).toEqual([[[0, 1]], [[0]]]);
    view.rerender(<SdSelect {...props} model={[0]} />);
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape', keyCode: 27 });
    await waitFor(() => expect(ref.current?.formControl.touched).toBe(true));
    expect(commit).not.toHaveBeenCalled();
  });

  it('keeps false in a required single select and mirrors the v19 custom validator conversion', async () => {
    const validator = vi.fn(async () => '');
    const ref = createRef<SdSelectRef<{ flag: boolean }>>();
    const view = render(
      <SdSelect
        ref={ref}
        required
        model={false}
        valueField="flag"
        items={[{ flag: false }]}
        validator={validator}
      />,
    );
    await waitFor(() => expect(ref.current?.formControl.pending).toBe(false));
    expect(validator).toHaveBeenCalledExactlyOnceWith(null);
    expect(ref.current?.formControl).toMatchObject({ value: false, invalid: false });
    expect(view.container.querySelector('[data-empty]')).toHaveAttribute('data-empty', 'false');
  });

  it('validates committed autocomplete values, clears zero and ignores late results after a new selection', async () => {
    const ref = createRef<SdAutocompleteRef<number>>();
    const edit = vi.fn();
    let finish: (message: string) => void = () => {};
    let verdict = 'Chưa mở';
    const validator = vi.fn((value: string | number | null) =>
      value === null
        ? new Promise<string>((resolve) => {
            finish = resolve;
          })
        : value === 1
          ? verdict
          : '',
    );
    const props = { ref, items: [0, 1], validator, onModelChange: edit, helperText: 'Hint' };
    const view = render(<SdAutocomplete {...props} model={0} />);
    const input = screen.getByRole('combobox');
    const state = () => ref.current?.formControl;
    await waitFor(() => expect(state()?.pending).toBe(false));
    expect(validator).toHaveBeenCalledExactlyOnceWith(0);
    fireEvent.change(input, { target: { value: '1' } });
    fireEvent.blur(input);
    expect(state()).toMatchObject({ value: 0, dirty: false, touched: true });
    expect(validator).toHaveBeenCalledTimes(1);
    act(() => ref.current?.clear());
    expect(edit).toHaveBeenCalledExactlyOnceWith(null);
    view.rerender(<SdAutocomplete {...props} model={null} />);
    expect(validator).toHaveBeenLastCalledWith(null);
    expect(state()).toMatchObject({ pending: true, dirty: true });
    expect(input).toHaveAttribute('aria-busy', 'true');
    act(() => ref.current?.onSelect(1));
    view.rerender(<SdAutocomplete {...props} model={1} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(verdict);
    await act(async () => finish('Expired'));
    expect(input).toHaveAccessibleDescription(verdict);
    verdict = '';
    act(() => ref.current?.reValidate());
    await waitFor(() => expect(input).toHaveAccessibleDescription('Hint'));
    expect(validator.mock.calls).toEqual([[0], [null], [1], [1]]);
    expect(edit.mock.calls).toEqual([[null], [1]]);
  });

  it.each([false, true])(
    'drops the previous edit when a parent replaces an open selection (virtual %s)',
    async (virtualScroll) => {
      const ref = createRef<SdSelectRef<number>>();
      const edit = vi.fn();
      const emit = vi.fn();
      const props = {
        ref,
        virtualScroll,
        multiple: true,
        items: [0, 1, 2],
        onModelChange: edit,
        onSdChange: emit,
        onSdSelection: emit,
      };
      const view = render(<SdSelect {...props} model={[0]} />);
      act(() => ref.current?.open());
      act(() => ref.current?.toggleSelectAll());
      expect(edit).toHaveBeenCalledExactlyOnceWith([0, 1, 2]);
      view.rerender(<SdSelect {...props} model={[0, 1, 2]} />);
      view.rerender(<SdSelect {...props} model={[1]} />);
      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape', keyCode: 27 });
      await waitFor(() =>
        expect(ref.current?.formControl).toMatchObject({ value: [1], dirty: true, touched: true }),
      );
      expect(emit).not.toHaveBeenCalled();
    },
  );
});
