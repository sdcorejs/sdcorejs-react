import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { act, render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { SdInlineText, type SdInlineTextRef, type SdInlineTextProps } from '../index.js';
import { SdInput, type SdInputRef } from '../../input/index.js';
import { SdInputColor } from '../../input-color/index.js';

function Example({ value: initial = '', onValueChange, ...props }: SdInlineTextProps) {
  const [value, set] = useState(initial);
  return (
    <SdInlineText
      {...props}
      value={value}
      onValueChange={(v) => {
        set(v);
        onValueChange?.(v);
      }}
    />
  );
}
const box = () => screen.getByRole('textbox');
const host = () => box().parentElement;
describe('SdInlineText', () => {
  it.each([
    ['', '', undefined, 2],
    ['', 'Example', 2, 7],
    ['abcd', 'Example', 2, 4],
    ['A', '', 6, 6],
    ['🌱', '', 1, 2],
  ] as const)(
    'sizes value %s and placeholder %s with minimum %s',
    (value, placeholder, minSize, expected) => {
      render(<SdInlineText value={value} placeholder={placeholder} minSize={minSize} autoId="example" />);
      expect(box()).toHaveAttribute('size', String(expected));
      expect(box()).toHaveAttribute('data-autoid', 'example');
      expect(host()).toHaveClass('sd-inline-text--standalone');
      expect(host()).toHaveAttribute('data-state', value ? 'active' : 'pending');
    },
  );
  it('reports focus, grows as text changes and emits an empty string before clear', async () => {
    const user = userEvent.setup();
    const ref = createRef<SdInlineTextRef>();
    const seen: string[] = [];
    const outside = vi.fn();
    render(
      <div onClick={outside}>
        <Example
          ref={ref}
          autofocus
          aria-label="Code"
          onSdFocus={() => seen.push('focus')}
          onSdBlur={() => seen.push('blur')}
          onValueChange={(v) => seen.push(v)}
          onCleared={() => seen.push('cleared')}
        />
      </div>,
    );
    expect(box()).toHaveFocus();
    expect(host()).toHaveAttribute('data-state', 'focus');
    await user.keyboard('ABC');
    expect(box()).toHaveAttribute('size', '3');
    act(() => ref.current?.blur());
    expect(host()).toHaveAttribute('data-state', 'active');
    act(() => ref.current?.focus());
    await user.click(screen.getByRole('button', { name: 'Xóa' }));
    expect(outside).not.toHaveBeenCalled();
    expect(seen).toEqual(['focus', 'A', 'AB', 'ABC', 'blur', 'focus', '', 'cleared']);
    expect(box()).toHaveValue('');
    expect(box()).toHaveFocus();
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('honors state, seamless chrome, disabled, readonly, and clearable settings', () => {
    const { rerender } = render(
      <SdInlineText value="abc" state="error" chrome="seamless" clearable={false} />,
    );
    act(() => box().focus());
    expect(host()).toHaveClass('sd-inline-text--seamless');
    expect(host()).toHaveAttribute('data-state', 'error');
    expect(box()).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<SdInlineText value="abc" disabled />);
    expect(box()).toBeDisabled();
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<SdInlineText value="abc" readonly />);
    expect(box()).toHaveAttribute('readonly');
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('uses a supplied control exclusively, respects disabled and receives silent writes', () => {
    const setValue = vi.fn();
    const callback = vi.fn();
    const props = { value: 'shadow', onValueChange: callback };
    const { rerender } = render(<SdInlineText {...props} control={{ value: 'external', setValue }} />);
    expect(box()).toHaveValue('external');
    fireEvent.change(box(), { target: { value: 'new' } });
    expect(setValue).toHaveBeenCalledExactlyOnceWith('new');
    fireEvent.click(screen.getByRole('button'));
    expect(setValue).toHaveBeenLastCalledWith('');
    rerender(<SdInlineText {...props} control={{ value: null, disabled: true, setValue }} />);
    expect(box()).toHaveValue('');
    expect(box()).toBeDisabled();
    expect(setValue).toHaveBeenCalledTimes(2);
    expect(callback).not.toHaveBeenCalled();
  });
  it('forwards native keyboard, clipboard and composition events in order', () => {
    const events: string[] = [];
    render(
      <Example
        onSdCompositionStart={(e) => events.push(e.type)}
        onSdCompositionEnd={(e) => events.push(e.type)}
        onSdPaste={(e) => events.push(e.type)}
        onSdKeydown={(e) => events.push(e.key)}
        onKeydownEscape={() => events.push('dismiss')}
        onKeyupEnter={() => events.push('enter')}
      />,
    );
    fireEvent.compositionStart(box());
    fireEvent.keyUp(box(), { key: 'Enter', isComposing: true });
    fireEvent.compositionEnd(box());
    fireEvent.paste(box());
    fireEvent.keyDown(box(), { key: 'Escape' });
    fireEvent.keyUp(box(), { key: 'Enter' });
    expect(events).toEqual(['compositionstart', 'compositionend', 'paste', 'dismiss', 'Escape', 'enter']);
  });
  it('shares inline masks, clear intent, focus and suffix with the parent SdInput', () => {
    const send = vi.fn();
    const cleared = vi.fn();
    const ref = createRef<SdInputRef>();
    render(
      <SdInput
        viewed="inline"
        ref={ref}
        mask="VN_PHONE"
        label="Phone"
        model="0901234567"
        clearable
        onModelChange={send}
        onCleared={cleared}
        suffix={<span>number</span>}
      />,
    );
    expect(box()).toHaveClass('sd-inline-text__input');
    expect(box()).toHaveValue('0901 234 567');
    expect(screen.getByText('number')).toBeVisible();
    act(() => ref.current?.enterInlineEdit());
    expect(box()).toHaveFocus();
    fireEvent.click(screen.getByRole('button'));
    expect(send).toHaveBeenCalledExactlyOnceWith('');
    expect(cleared).toHaveBeenCalledTimes(1);
    act(() => ref.current?.clear());
    expect(send).toHaveBeenLastCalledWith(null);
  });
  it('keeps the color picker mounted inside the inline suffix', () => {
    const change = vi.fn();
    const { container } = render(
      <SdInputColor viewed="inline" label="Color" model="#abc" onModelChange={change} />,
    );
    expect(box()).toHaveClass('sd-inline-text__input');
    const color = container.querySelector<HTMLInputElement>('input[type=color]');
    if (!color) throw new Error('Missing color input');
    expect(color.value).toBe('#aabbcc');
    const open = vi.spyOn(color, 'click');
    fireEvent.click(screen.getByRole('button'));
    expect(open).toHaveBeenCalledOnce();
    fireEvent.change(color, { target: { value: '#335577' } });
    expect(change).toHaveBeenCalledExactlyOnceWith('#335577');
  });
});

it('keeps the native event order observed in the v19 TestBed', () => {
  const log: string[] = [];
  const ref = createRef<SdInlineTextRef>();
  render(
    <Example
      ref={ref}
      onSdFocus={() => log.push('sdFocus')}
      onValueChange={(v) => log.push('value=' + v)}
      onKeydownEscape={() => log.push('keydownEscape')}
      onSdKeydown={() => log.push('sdKeydown')}
      onKeyupEnter={() => log.push('keyupEnter')}
      onSdPaste={() => log.push('sdPaste')}
      onSdCompositionStart={() => log.push('sdCompositionStart')}
      onSdCompositionEnd={() => log.push('sdCompositionEnd')}
      onCleared={() => log.push('cleared')}
      onSdBlur={() => log.push('sdBlur')}
    />,
  );
  act(() => ref.current?.focus());
  fireEvent.change(box(), { target: { value: 'Mai' } });
  fireEvent.keyDown(box(), { key: 'Escape' });
  fireEvent.keyUp(box(), { key: 'Enter' });
  fireEvent.paste(box());
  fireEvent.compositionStart(box());
  fireEvent.compositionEnd(box());
  fireEvent.click(screen.getByRole('button'));
  act(() => ref.current?.blur());
  expect(log).toEqual([
    'sdFocus',
    'value=Mai',
    'keydownEscape',
    'sdKeydown',
    'keyupEnter',
    'sdPaste',
    'sdCompositionStart',
    'sdCompositionEnd',
    'value=',
    'cleared',
    'sdBlur',
  ]);
});

it('does not interpret a keyboard clear as a confirmation of the empty draft', async () => {
  const user = userEvent.setup();
  const confirm = vi.fn();
  const cleared = vi.fn();
  render(<Example value="Hà Nội" onKeyupEnter={confirm} onCleared={cleared} />);
  await user.tab();
  await user.tab();
  expect(screen.getByRole('button')).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(box()).toHaveFocus();
  expect(box()).toHaveValue('');
  expect(cleared).toHaveBeenCalledOnce();
  expect(confirm).not.toHaveBeenCalled();
  await user.keyboard('{Enter}');
  expect(confirm).toHaveBeenCalledOnce();
});
