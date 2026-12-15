import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi } from 'vitest';
import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SdCoreProvider } from '../../../core/index.js';
import { useSdForm } from '../../models/index.js';
import { createRef, useState } from 'react';
import { SdCheckbox, type SdCheckboxRef } from '../index.js';

describe('SdCheckbox', () => {
  it('toggles by keyboard and label, emits once in order and shows inline errors only after touch', async () => {
    const user = userEvent.setup();
    const calls: unknown[] = [];
    const { result } = renderHook(() => useSdForm());
    const form = result.current;
    function Field() {
      const [model, setModel] = useState<unknown>(false);
      return (
        <SdCheckbox
          form={form}
          name="terms"
          autoId="terms"
          label="Terms"
          viewed="inline"
          model={model}
          inlineError="Check agreement"
          onModelChange={(value) => {
            calls.push(['model', value]);
            setModel(value);
          }}
          onSdChange={(value) => calls.push(['change', value])}
        />
      );
    }
    const { unmount } = render(<Field />);
    const box = screen.getByRole('checkbox', { name: 'Terms' });
    expect(box).toHaveAttribute('data-autoid', 'forms-checkbox-terms');
    expect(box).toHaveAttribute('data-empty', 'false');
    expect(form.invalid).toBe(true);
    await user.tab();
    await user.keyboard(' ');
    expect(box).toBeChecked();
    expect(form.value).toEqual({ terms: true });
    expect(form.get('terms')?.dirty).toBe(true);
    expect(screen.queryByRole('alert')).toBeNull();
    await user.tab();
    expect(box).toHaveAccessibleDescription('Check agreement');
    act(() => form.reset());
    expect(screen.queryByRole('alert')).toBeNull();
    expect(box).toBeChecked();
    await user.click(screen.getByText('Terms'));
    expect(calls).toEqual([
      ['model', true],
      ['change', true],
      ['model', false],
      ['change', false],
    ]);
    unmount();
    expect(form.get('terms')).toBeUndefined();
  });

  it('accepts silent parent changes, disabled state and translated static values', () => {
    const change = vi.fn();
    const { rerender } = render(<SdCheckbox model={null} label="Active" disabled onSdChange={change} />);
    expect(screen.getByRole('checkbox')).toBeDisabled();
    expect(screen.getByRole('checkbox')).toHaveAttribute('data-empty', 'true');
    rerender(<SdCheckbox label="Active" model={true} color="success" size="lg" onSdChange={change} />);
    expect(screen.getByRole('checkbox')).toBeChecked();
    rerender(
      <SdCoreProvider configuration={{ language: 'en' }}>
        <SdCheckbox model={true} viewed="inline" disabled onSdChange={change} />
        <SdCheckbox model={0} viewed />
      </SdCoreProvider>,
    );
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByText('Yes')).toBeInTheDocument();
    expect(screen.getByText('No')).toBeInTheDocument();
    expect(change).not.toHaveBeenCalled();
  });
});

it('coerces disabled attributes before registration and inline rendering', async () => {
  const { result } = renderHook(() => useSdForm());
  const form = result.current;
  const edit = vi.fn();
  const ref = createRef<SdCheckboxRef>();
  const props = {
    ref,
    form,
    name: 'notify',
    label: 'Notify',
    autoId: 'news',
    model: false,
    onModelChange: edit,
    onSdChange: edit,
  };
  const ui = render(<SdCheckbox {...props} disabled="" />);
  const user = userEvent.setup();
  for (const disabled of ['', true, 'true'] as const) {
    ui.rerender(<SdCheckbox {...props} disabled={disabled} />);
    const input = screen.getByRole('checkbox');
    expect(input).toBeDisabled();
    expect(input).toHaveAttribute('data-disabled', 'true');
    expect(form.value).toEqual({});
    await user.click(screen.getByText('Notify'));
    ui.rerender(<SdCheckbox {...props} disabled={disabled} viewed="inline" />);
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByText('Không')).toBeVisible();
    expect(ref.current?.isViewed).toBe(true);
  }
  for (const disabled of ['false', false, null, undefined] as const) {
    ui.rerender(<SdCheckbox {...props} disabled={disabled} viewed="inline" />);
    const input = screen.getByRole('checkbox');
    expect(input).toBeEnabled();
    expect(input.id).toEqual(ref.current?.id);
    expect(ref.current?.autoId).toEqual('forms-checkbox-news');
    expect(ref.current?.isViewed).toBe(false);
    expect(form.value).toEqual({ notify: false });
  }
  expect(edit).not.toHaveBeenCalled();
});

it('keeps one control when size, color, registration and validation change', async () => {
  const { result } = renderHook(() => [useSdForm(), useSdForm()] as const);
  const [first, second] = result.current;
  const edit = vi.fn();
  const props = {
    label: 'Agree',
    model: true,
    inlineError: 'Review required',
    onModelChange: edit,
    onSdChange: edit,
  };
  const ui = render(<SdCheckbox {...props} name="old" form={first} color={null} />);
  const input = screen.getByRole('checkbox');
  const host = ui.container.firstElementChild;
  expect(host).toHaveClass('sd-c-primary');
  expect(host).toHaveAttribute('data-size', 'md');
  act(() => {
    first.markAllAsTouched();
    first.get('old')?.markAsDirty();
  });
  input.focus();
  for (const [size, color] of [
    ['sm', 'warning'],
    ['md', 'secondary'],
    ['lg', 'error'],
    ['sm', 'info'],
    ['md', 'success'],
    ['lg', 'primary'],
  ] as const) {
    ui.rerender(<SdCheckbox {...props} name="new" form={second} size={size} color={color} />);
    expect(first.get('old')).toBeUndefined();
    expect(second.get('new')).toMatchObject({ invalid: true, dirty: true, touched: true, value: true });
    expect(input).toHaveFocus();
    expect(input).toBeChecked();
    expect(input).toHaveAccessibleDescription('Review required');
    expect(host).toHaveClass('sd-c-' + color);
    expect(host).toHaveAttribute('data-size', size);
  }
  ui.rerender(<SdCheckbox {...props} name="new" form={second} inlineError={null} model={0} />);
  expect(input).not.toBeChecked();
  expect(input).toHaveAttribute('data-value', '0');
  expect(input).toHaveAttribute('data-empty', 'false');
  expect(second.valid).toBe(true);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(edit).not.toHaveBeenCalled();
  ui.unmount();
  expect(second.get('new')).toBeUndefined();
});

it('exposes the latest parent value immediately and toggles the truthiness of non-booleans once', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  const ui = render(<SdCheckbox aria-label="Publish" model={null} onSdChange={change} />);
  const input = screen.getByRole('checkbox', { name: 'Publish' });
  for (const [model, empty, serialized] of [
    [undefined, true, ''],
    ['', true, ''],
    [false, false, 'false'],
    [0, false, '0'],
    [' ', false, ' '],
    [[], true, '[]'],
    [{ x: 1 }, false, '{"x":1}'],
  ] as const) {
    ui.rerender(<SdCheckbox aria-label="Publish" model={model} autoId={null} onSdChange={change} />);
    expect(input).toHaveAttribute('data-value', serialized);
    expect(input).toHaveAttribute('data-empty', String(empty));
    expect(input).not.toHaveAttribute('data-autoid');
    expect(input).toHaveProperty('checked', Boolean(model));
  }
  expect(change).not.toHaveBeenCalled();
  await user.click(input);
  expect(change).toHaveBeenCalledExactlyOnceWith(false);
});

it('updates both static labels on language changes without editing or exposing a hidden editor', () => {
  const edit = vi.fn();
  const ui = render(<></>);
  for (const [language, yes, no] of [
    ['vi', 'Có', 'Không'],
    ['en', 'Yes', 'No'],
    ['ja', 'はい', 'いいえ'],
    ['ko', '예', '아니오'],
    ['zh', '是', '否'],
  ] as const) {
    ui.rerender(
      <SdCoreProvider configuration={{ language }}>
        <SdCheckbox label="Active" model={1} viewed="" onSdChange={edit} />
        <SdCheckbox label="Archived" model={false} viewed="inline" disabled="" onSdChange={edit} />
      </SdCoreProvider>,
    );
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByText(yes)).toBeVisible();
    expect(screen.getByText(no)).toBeVisible();
  }
  expect(edit).not.toHaveBeenCalled();
});
