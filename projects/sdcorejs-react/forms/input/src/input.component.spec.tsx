import '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { useSdForm } from '../../models/index.js';
import { SdInput, type SdInputProps, type SdInputRef } from '../index.js';

function Editor({ model: initial, onModelChange, ...props }: SdInputProps) {
  const [model, setModel] = useState(initial);
  return (
    <SdInput
      {...props}
      model={model}
      onModelChange={(value) => {
        setModel(value);
        onModelChange?.(value);
      }}
    />
  );
}

describe('SdInput', () => {
  it('normalizes attribute flags on every render and preserves the editor identity', async () => {
    const user = userEvent.setup();
    const ref = createRef<SdInputRef>();
    const props = { ref, label: 'Code', model: 'A', autoId: 'code' };
    const view = render(
      <SdInput
        {...props}
        disabled="false"
        readonly="false"
        required="false"
        clearable=""
        blurOnEnter="false"
      />,
    );
    const editor = screen.getByRole('textbox');
    expect(editor).toBeEnabled();
    expect(editor).not.toHaveAttribute('readonly');
    expect(editor).not.toBeRequired();
    expect(screen.getByRole('button', { name: 'Xóa' })).toBeVisible();
    expect(ref.current?.id).toBe(editor.id);
    expect(ref.current?.autoId).toBe('forms-input-code');
    await user.click(editor);
    await user.keyboard('{Enter}');
    expect(editor).toHaveFocus();
    view.rerender(<SdInput {...props} required="" clearable="true" blurOnEnter="" />);
    expect(editor).toBeRequired();
    expect(screen.queryByRole('button')).toBeNull();
    await user.keyboard('{Enter}');
    expect(editor).not.toHaveFocus();
    view.rerender(<SdInput {...props} clearable="false" readonly="" />);
    expect(editor).toHaveAttribute('readonly');
    view.rerender(<SdInput {...props} disabled="" />);
    expect(editor).toBeDisabled();
    view.rerender(<SdInput {...props} disabled={null} readonly={null} clearable="false" autoId={null} />);
    expect(editor).toBeEnabled();
    expect(editor).not.toHaveAttribute('readonly');
    expect(ref.current?.autoId).toBeUndefined();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('uses the same numeric limits for errors, automation, counters and refs', () => {
    const ref = createRef<SdInputRef>();
    const props = { ref, label: 'Code', minlength: '03', maxlength: '06' };
    const view = render(<SdInput {...props} model="A" hideInlineError="false" />);
    const editor = screen.getByRole('textbox');
    fireEvent.blur(editor);
    expect(editor).toHaveAttribute('data-minlength', '3');
    expect(editor).toHaveAttribute('data-maxlength', '6');
    expect(screen.getByText('1/6')).toBeVisible();
    expect(screen.getByRole('alert')).not.toHaveClass('sd-input__hidden');
    expect(screen.getByRole('alert')).toHaveTextContent(/\b3\b/);
    view.rerender(<SdInput {...props} model="1234567" hideInlineError="" />);
    expect(screen.queryByText('7/6')).toBeNull();
    expect(screen.getByRole('alert')).toHaveClass('sd-input__hidden');
    expect(screen.getByRole('alert')).toHaveTextContent(/\b6\b/);
    expect(ref.current?.isMaxlengthExceeded()).toBe(true);
    view.rerender(<SdInput {...props} model="1234567" minlength={null} maxlength="bad" />);
    expect(editor).not.toHaveAttribute('data-minlength');
    expect(editor).toHaveAttribute('data-maxlength', 'NaN');
    expect(ref.current?.isMaxlengthExceeded()).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/7\//)).toBeNull();
    view.rerender(<SdInput {...props} model="1234567" minlength="" maxlength={null} />);
    expect(editor).toHaveAttribute('data-minlength', '0');
    expect(editor).not.toHaveAttribute('data-maxlength');
  });

  it('follows parent values silently and never leaks password data to QA attributes', () => {
    expectTypeOf<SdInputProps['model']>().toEqualTypeOf<string | null | undefined>();
    expectTypeOf<NonNullable<SdInputProps['onModelChange']>>().toEqualTypeOf<
      (model: string | null) => void
    >();
    const listener = vi.fn();
    const attrs = { onModelChange: listener, onSdChange: listener, label: 'Name', autoId: 'buyer' };
    const view = render(<SdInput {...attrs} />);
    const editor = screen.getByRole('textbox', { name: 'Name' });
    expect(editor).toHaveValue('');
    expect(editor).toHaveAttribute('placeholder', '');
    expect(editor).toHaveAttribute('data-autoid', 'forms-input-buyer');
    view.rerender(<SdInput {...attrs} model="Le" />);
    expect(editor).toHaveValue('Le');
    expect(editor).toHaveAttribute('data-value', 'Le');
    view.rerender(<SdInput {...attrs} type="password" model="pass" />);
    expect(editor).not.toHaveAttribute('data-value');
    view.rerender(<SdInput {...attrs} model={null} />);
    expect(editor).toHaveValue('');
    expect(listener).not.toHaveBeenCalled();
  });

  it('preserves focus and emits an empty string on deletion, null once on clear', async () => {
    const user = userEvent.setup();
    const ref = createRef<SdInputRef>();
    const events: unknown[] = [];
    render(
      <Editor
        ref={ref}
        label="Code"
        clearable
        onModelChange={(value) => events.push(['model', value])}
        onSdChange={(value) => events.push(['change', value])}
        onCleared={() => events.push('clear')}
      />,
    );
    const editor = screen.getByRole('textbox');
    await user.type(editor, 'a{Backspace}b');
    expect(editor).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Xóa' }));
    expect(editor).toHaveFocus();
    expect(editor).toHaveValue('');
    expect(ref.current?.formControl.dirty).toBe(true);
    act(() => ref.current?.clear());
    expect(events).toEqual([
      ['model', 'a'],
      ['change', 'a'],
      ['model', ''],
      ['change', ''],
      ['model', 'b'],
      ['change', 'b'],
      ['model', null],
      ['change', null],
      'clear',
    ]);
  });

  it.each([false, 'inline'] as const)(
    'reports live focus and stops a custom clear event, viewed=%s',
    async (viewed) => {
      const ref = createRef<SdInputRef>();
      const parent = vi.fn(),
        change = vi.fn();
      const user = userEvent.setup();
      render(
        <div onClick={parent}>
          <Editor ref={ref} label="Code" viewed={viewed} model="XY" onSdChange={change} />
          <button type="button" onClick={(e) => ref.current?.clear(e)}>
            Clear code
          </button>
        </div>,
      );
      const input = screen.getByRole('textbox');
      const read = ref.current;
      expect(read?.isFocused).toBe(false);
      await user.tab();
      expect(input).toHaveFocus();
      expect(read?.isFocused).toBe(true);
      const clear = screen.getByRole('button', { name: 'Clear code' });
      await user.click(clear);
      expect(read?.isFocused).toBe(false);
      expect(input).toHaveValue('');
      await user.click(clear);
      expect(change).toHaveBeenCalledExactlyOnceWith(null);
      expect(parent).not.toHaveBeenCalled();
    },
  );

  it('trims once before Enter and blur and cancels deferred focus on unmount', () => {
    vi.useFakeTimers();
    try {
      const ref = createRef<SdInputRef>();
      const events: unknown[] = [];
      const view = render(
        <Editor
          ref={ref}
          model="  SD "
          label="Name"
          blurOnEnter
          onSdFocus={() => events.push('focus')}
          onModelChange={(value) => events.push(value)}
          onKeyupEnter={(value) => events.push(['enter', value])}
          onSdBlur={(value) => events.push(['blur', value])}
        />,
      );
      act(() => ref.current?.focus());
      act(() => {
        vi.advanceTimersByTime(99);
      });
      expect(events).toEqual([]);
      act(() => {
        vi.advanceTimersByTime(1);
      });
      fireEvent.keyUp(screen.getByRole('textbox'), { key: 'Enter' });
      expect(events).toEqual(['focus', 'SD', ['enter', 'SD'], ['blur', 'SD']]);
      expect(ref.current?.formControl.touched).toBe(true);
      act(() => ref.current?.focus());
      view.unmount();
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(events).toHaveLength(4);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each(['blur', 'Enter'])(
    'keeps a parent value pristine when only %s normalizes whitespace',
    async (action) => {
      const user = userEvent.setup();
      const ref = createRef<SdInputRef>();
      const change = vi.fn();
      render(<Editor ref={ref} model="  An  " label="Name" onSdChange={change} />);
      const box = screen.getByRole('textbox');
      await user.click(box);
      if (action === 'Enter') await user.keyboard('{Enter}');
      await user.tab();
      expect(change).toHaveBeenCalledExactlyOnceWith('An');
      expect(ref.current?.formControl).toMatchObject({ value: 'An', dirty: false, touched: true });
      await user.type(box, '  B ');
      await user.tab();
      expect(ref.current?.formControl).toMatchObject({ value: 'An  B', dirty: true, touched: true });
    },
  );

  it('emits a normalized model once when the Enter callback itself moves focus', async () => {
    const user = userEvent.setup();
    const ref = createRef<SdInputRef>();
    const log: unknown[] = [];
    render(
      <Editor
        ref={ref}
        model="  An  "
        label="Name"
        blurOnEnter="false"
        onModelChange={(v) => log.push(['model', v])}
        onSdChange={(v) => log.push(['change', v])}
        onKeyupEnter={(v) => {
          log.push(['enter', v]);
          ref.current?.blur();
        }}
        onSdBlur={(v) => log.push(['blur', v])}
      />,
    );
    await user.click(screen.getByRole('textbox'));
    await user.keyboard('{Enter}');
    expect(log).toEqual([
      ['model', 'An'],
      ['change', 'An'],
      ['enter', 'An'],
      ['blur', 'An'],
    ]);
    expect(ref.current?.formControl.touched).toBe(true);
  });

  it.each([false, 'inline'] as const)(
    'preserves raw touch state through a masked display blur, viewed=%s',
    async (viewed) => {
      const form = renderHook(() => useSdForm()).result.current;
      const blur = vi.fn();
      const user = userEvent.setup();
      render(
        <Editor
          model={null}
          mask="VN_PHONE"
          label="Phone"
          form={form}
          name="phone"
          required
          viewed={viewed}
          onSdBlur={blur}
        />,
      );
      const box = screen.getByRole('textbox');
      await user.click(box);
      await user.tab();
      expect(blur).toHaveBeenCalledExactlyOnceWith(null);
      expect(form.get('phone')).toMatchObject({ touched: false, dirty: false, invalid: true });
      expect(screen.queryByRole('alert')).toBeNull();
      act(() => form.markAllAsTouched());
      expect(screen.getByRole('alert')).toHaveTextContent('Vui lòng nhập thông tin');
      await user.click(box);
      await user.tab();
      expect(form.get('phone')?.touched).toBe(true);
      act(() => form.reset());
      await user.type(box, '09081');
      await user.tab();
      expect(form.get('phone')).toMatchObject({
        value: '09081',
        dirty: true,
        touched: false,
        invalid: true,
      });
      expect(box).toHaveValue('0908 1');
      expect(blur).toHaveBeenLastCalledWith('09081');
      expect(screen.getByRole('alert')).toBeVisible();
    },
  );

  it('exposes errors only after interaction and links the visible or hidden message', async () => {
    const user = userEvent.setup();
    const ref = createRef<SdInputRef>();
    render(
      <SdCoreProvider configuration={{ language: 'en' }}>
        <Editor
          ref={ref}
          label="Code"
          helperText="Three digits"
          labelPlacement="top"
          required
          clearable
          minlength={3}
          maxlength={3}
          hideInlineError
          pattern="[0-9]+"
          patternErrorMessage="Digits"
        />
      </SdCoreProvider>,
    );
    const editor = screen.getByRole('textbox', { name: 'Code' });
    expect(editor).toHaveAccessibleDescription('Three digits');
    expect(editor).not.toHaveAttribute('aria-invalid');
    expect(editor).toHaveAttribute('placeholder', '');
    await user.click(editor);
    await user.tab();
    expect(editor).toHaveAccessibleDescription('Please enter information');
    expect(editor).toHaveAttribute('aria-invalid', 'true');
    // A text that may still become right is no error before the field is left.
    await user.type(editor, '1');
    expect(editor).toHaveAccessibleDescription('Three digits');
    await user.tab();
    expect(editor).toHaveAccessibleDescription('Minimum length: 3');
    await user.type(editor, '2a');
    expect(editor).toHaveAccessibleDescription('Three digits');
    await user.tab();
    expect(editor).toHaveAccessibleDescription('Digits');
    await user.type(editor, '4');
    expect(editor).toHaveAccessibleDescription('Maximum characters: 3');
    expect(ref.current?.isMaxlengthExceeded()).toBe(true);
    expect(ref.current?.getCurrentLength()).toBe(4);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    act(() => ref.current?.clear());
    expect(editor).toHaveAccessibleDescription('Please enter information');
    await user.type(editor, '123');
    expect(editor).not.toHaveAttribute('aria-invalid');
    expect(editor).toHaveAccessibleDescription('Three digits');
  });

  it('updates live rules and applies preset translation before server errors', () => {
    const view = render(<SdInput model="bad" label="Email" inlineError="Taken" />);
    const editor = screen.getByRole('textbox');
    fireEvent.blur(editor);
    expect(editor).toHaveAccessibleDescription('Taken');
    view.rerender(<SdInput model="bad" label="Email" pattern="EMAIL" inlineError="Taken" />);
    expect(editor).toHaveAccessibleDescription('Email không hợp lệ');
    view.rerender(<SdInput model="" required label="Email" />);
    expect(editor).toHaveAccessibleDescription('Vui lòng nhập thông tin');
    view.rerender(<SdInput model="" label="Email" />);
    expect(editor).not.toHaveAttribute('aria-invalid');
  });

  it.each([{ disabled: true }, { readonly: true }])('prevents edits for %o', async (flags) => {
    const user = userEvent.setup();
    const ref = createRef<SdInputRef>();
    const listener = vi.fn();
    render(<SdInput ref={ref} {...flags} label="Name" clearable model="Test" onSdChange={listener} />);
    const input = screen.getByRole('textbox');
    await user.type(input, 'X');
    expect(input).toHaveValue('Test');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    act(() => ref.current?.clear());
    expect(listener).not.toHaveBeenCalled();
  });

  it('keeps masked display and raw model separate, including IME and rejected characters', async () => {
    const ref = createRef<SdInputRef>();
    const listener = vi.fn();
    render(
      <Editor
        ref={ref}
        mask="VN_PHONE"
        type="number"
        label="Phone"
        inputmode="numeric"
        onSdChange={listener}
      />,
    );
    const input = screen.getByRole<HTMLInputElement>('textbox');
    expect(input).toHaveAttribute('inputmode', 'tel');
    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: '0901' } });
    expect(listener).not.toHaveBeenCalled();
    fireEvent.compositionEnd(input);
    expect(listener).toHaveBeenCalledExactlyOnceWith('0901');
    expect(ref.current?.maskStatus).toBe('incomplete');
    fireEvent.change(input, { target: { value: '0901x2' } });
    expect(listener).toHaveBeenLastCalledWith('09012');
    expect(ref.current?.maskStatus).toBe('invalid');
    fireEvent.change(input, { target: { value: '0901234567', selectionStart: 6, selectionEnd: 6 } });
    await Promise.resolve();
    expect(input).toHaveValue('0901 234 567');
    expect(input.selectionStart).toBe(7);
    expect(input).toHaveAttribute('data-value', '0901234567');
    expect(ref.current?.maskStatus).toBe('valid');
  });

  it('renders late model values, guards links and focuses only editable inline fields', () => {
    const ref = createRef<SdInputRef>();
    const view = render(<SdInput ref={ref} viewed label="Phone" />);
    expect(screen.getByText('--')).toBeInTheDocument();
    view.rerender(
      <SdInput viewed="inline" disabled mask="VN_PHONE" model="0901234567" hyperlink="javascript:void(0)" />,
    );
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('0901 234 567')).toBeInTheDocument();
    view.rerender(<SdInput ref={ref} viewed="inline" label="Website" suffix={<span>web</span>} />);
    act(() => ref.current?.enterInlineEdit());
    expect(screen.getByRole('textbox')).toHaveFocus();
    expect(screen.getByText('web')).toBeInTheDocument();
  });
});

it('uses a valid autocomplete fallback and preserves an explicit browser hint', () => {
  const view = render(<SdInput label="Name" />);
  expect(screen.getByRole('textbox')).toHaveAttribute('autocomplete', 'off');
  view.rerender(<SdInput label="Name" autocomplete="given-name" />);
  expect(screen.getByRole('textbox')).toHaveAttribute('autocomplete', 'given-name');
});

it('cancels a pending masked composition on a parent reset or a mask switch', () => {
  const send = vi.fn();
  const { rerender } = render(<SdInput model="0901" mask="VN_PHONE" onModelChange={send} />);
  const input = screen.getByRole('textbox');
  fireEvent.compositionStart(input);
  fireEvent.change(input, { target: { value: '09012' } });
  expect(input).toHaveValue('09012');
  rerender(<SdInput model="0987654321" mask="VN_PHONE" onModelChange={send} />);
  expect(input).toHaveValue('0987 654 321');
  fireEvent.compositionEnd(input);
  expect(send).not.toHaveBeenCalled();
  fireEvent.compositionStart(input);
  fireEvent.change(input, { target: { value: '0987x' } });
  rerender(<SdInput model="0987654321" mask="VN_ID" onModelChange={send} />);
  expect(input).toHaveValue('0987 6543 21');
  fireEvent.compositionEnd(input);
  expect(send).not.toHaveBeenCalled();
});
it('passes raw values through custom adapters, render slots and the readonly guard', () => {
  const send = vi.fn();
  const mask = {
    format: (v: string | null | undefined) => ({
      raw: v ?? '',
      display: '[' + (v ?? '') + ']',
      status: 'valid' as const,
      selectionStart: 1,
      selectionEnd: 1,
    }),
    parse: (v: string) => ({
      raw: v.slice(1, -1),
      display: v,
      status: 'valid' as const,
      selectionStart: 1,
      selectionEnd: 1,
    }),
  };
  const ref = createRef<SdInputRef>();
  const { rerender } = render(
    <SdInput label="Business" ref={ref} mask={mask} model="A" onModelChange={send} />,
  );
  const input = screen.getByRole('textbox');
  expect(input).toHaveValue('[A]');
  fireEvent.change(input, { target: { value: '[BB]' } });
  expect(send).toHaveBeenCalledExactlyOnceWith('BB');
  rerender(<SdInput ref={ref} model="BB" mask={mask} readonly onModelChange={send} />);
  act(() => ref.current?.clear());
  expect(send).toHaveBeenCalledTimes(1);
  rerender(
    <SdInput
      ref={ref}
      model="BB"
      mask={mask}
      viewed
      renderView={(value, display) => (
        <span>
          {value} / {display}
        </span>
      )}
    />,
  );
  expect(screen.getByText('BB / [BB]')).toBeVisible();
});

it('passes the label and formatted value to separate static templates', () => {
  const { rerender } = render(
    <SdInput
      viewed
      label="Contact"
      mask="VN_PHONE"
      model="0901234567"
      renderLabel={(label) => <strong>{label} details</strong>}
      renderView={(raw, text) => <a href={'tel:' + raw}>{text}</a>}
    />,
  );
  expect(screen.getByText('Contact details')).toBeVisible();
  expect(screen.getByRole('link', { name: '0901 234 567' })).toHaveAttribute('href', 'tel:0901234567');
  rerender(<SdInput label="Contact" model="new" renderLabel={() => null} />);
  expect(screen.getByRole('textbox', { name: 'Contact' })).toHaveValue('new');
});

it('updates the suffix independently of the model and preserves the input name', () => {
  const change = vi.fn();
  const { rerender } = render(
    <SdInput label="Cost" model="0" suffix={<span>USD</span>} onModelChange={change} />,
  );
  expect(screen.getByText('USD')).toBeVisible();
  const input = screen.getByRole('textbox', { name: 'Cost' });
  rerender(<SdInput label="Cost" model="0" suffix={<span>VND</span>} onModelChange={change} />);
  expect(screen.queryByText('USD')).toBeNull();
  expect(screen.getByText('VND')).toBeVisible();
  expect(input).toHaveValue('0');
  expect(change).not.toHaveBeenCalled();
});
