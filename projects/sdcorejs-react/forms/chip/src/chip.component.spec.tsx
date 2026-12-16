import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { act, fireEvent, render, screen, renderHook } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { it, vi, expect } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { useSdForm } from '../../models/index.js';
import { SdChip, type SdChipProps, type SdChipRef } from '../index.js';

function Example({ model: initial = [], ...props }: SdChipProps) {
  const [model, change] = useState(initial);
  return (
    <SdChip
      label="Tags"
      {...props}
      model={model}
      onModelChange={(v) => {
        change(v);
        props.onModelChange?.(v);
      }}
    />
  );
}
const box = () => screen.getByRole('textbox');
const paste = (s: string) => fireEvent.paste(box(), { clipboardData: { getData: () => s } });
it('preserves zeros, rejects equivalent duplicates, trims and commits once on a separator', async () => {
  const initial = Object.freeze([0, 1]);
  const order: string[] = [];
  const user = userEvent.setup();
  render(
    <Example
      model={initial}
      onModelChange={(v) => order.push('model ' + v)}
      onSdChange={(v) => order.push('event ' + v)}
    />,
  );
  expect(screen.getByText('0')).toBeVisible();
  await user.type(box(), '1{Enter}');
  expect(screen.getByRole('status')).toHaveTextContent('đã có');
  expect(box()).toHaveValue('');
  await user.type(box(), ' Mai ,');
  expect(initial).toEqual([0, 1]);
  expect(order).toEqual(['model 0,1,Mai', 'event 0,1,Mai']);
});
it('publishes a list paste once, retains refusals and announces duplicates and overflow', () => {
  const send = vi.fn();
  render(
    <Example
      model={['A']}
      maxCount={3}
      chipTransform={(s) => s.trim().toUpperCase() || null}
      chipValidator={(v) => (v === 'BAD' ? 'core.form.input.invalid-pattern' : null)}
      onSdChange={send}
    />,
  );
  expect(paste('plain')).toBe(true);
  expect(paste('a, b\n bad\tc,d')).toBe(false);
  expect(send).toHaveBeenCalledExactlyOnceWith(['A', 'B', 'C']);
  expect(screen.getByRole('alert')).toHaveTextContent('Định dạng không hợp lệ');
  expect(box()).toHaveValue('bad, d');
  expect(screen.getByRole('status')).toHaveTextContent('Đã thêm 2 · bỏ 1 trùng · Đã đủ 3 giá trị');
  fireEvent.change(box(), { target: { value: 'x' } });
  expect(screen.queryByRole('alert')).toBeNull();
  fireEvent.keyDown(box(), { key: 'Enter' });
  expect(send).toHaveBeenCalledOnce();
  expect(box()).toHaveValue('x');
});
it('uses the configured keys and honors IME and addOnBlur=false', async () => {
  const user = userEvent.setup();
  const send = vi.fn();
  render(<Example separators={[';']} addOnBlur={false} onModelChange={send} />);
  await user.type(box(), 'a,b');
  fireEvent.keyDown(box(), { key: ';', isComposing: true });
  expect(send).not.toHaveBeenCalled();
  await user.keyboard(';drop');
  await user.tab();
  expect(box()).toHaveValue('');
  expect(send).toHaveBeenCalledExactlyOnceWith(['a,b']);
});
it('handles submission, required and count rules with a single registration', async () => {
  const user = userEvent.setup();
  const { result } = renderHook(() => useSdForm());
  render(<Example required min={9} minCount={2} maxCount={3} clearable name="tags" form={result.current} />);
  expect(result.current.valid).toBe(false);
  expect(screen.queryByRole('alert')).toBeNull();
  act(() => result.current.markAllAsTouched());
  expect(screen.getByRole('alert')).toHaveTextContent('Vui lòng nhập thông tin');
  await user.type(box(), 'one{Enter}');
  expect(screen.getByRole('alert')).toHaveTextContent('ít nhất 2');
  await user.type(box(), 'two');
  await user.tab();
  expect(result.current.value).toEqual({ tags: ['one', 'two'] });
  expect(result.current.valid).toBe(true);
  expect(screen.queryByRole('button', { name: 'Xoá tất cả' })).toBeNull();
});
it('respects protected chips during Backspace, Delete, direct removal and clear', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  const ref = createRef<SdChipRef>();
  render(<Example ref={ref} model={['A', 0]} removable={(v) => v !== 0} clearable onModelChange={change} />);
  await user.click(box());
  await user.keyboard('{Backspace}{Backspace}');
  expect(screen.getByRole('status')).toHaveTextContent('Không xoá được');
  expect(ref.current?.formControl.touched).toBe(false);
  act(() => ref.current?.remove(0));
  expect(change).not.toHaveBeenCalled();
  await user.keyboard('{ArrowLeft}{Delete}');
  expect(change).toHaveBeenCalledExactlyOnceWith([0]);
  expect(box()).toHaveFocus();
  await user.keyboard('B{Enter}C{Enter}');
  await user.click(screen.getByRole('button', { name: 'Xoá tất cả' }));
  expect(change).toHaveBeenLastCalledWith([0]);
  expect(screen.getByRole('button', { name: 'Xoá tất cả' })).toBeDisabled();
  expect(box()).toHaveFocus();
});
it('folds on blur, opens all tokens on focus and follows late parent writes', async () => {
  const user = userEvent.setup();
  const props = { label: 'Tags', maxVisible: 1 };
  const { rerender } = render(<SdChip {...props} model={['a', 'b', 'c']} />);
  expect(screen.queryByText('b')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Xem thêm 2' }));
  expect(box()).toHaveFocus();
  expect(screen.getByText('b')).toBeVisible();
  rerender(<SdChip {...props} model={[]} disabled />);
  expect(box()).toBeDisabled();
  expect(screen.queryByText('a')).toBeNull();
  rerender(<SdChip {...props} model={['Q', 0]} viewed hyperlink="/tags" />);
  expect(screen.getByRole('link')).toHaveTextContent('Q, 0');
});
it('uses the caller refusal until editing and keeps label/error associations in hidden mode', async () => {
  const user = userEvent.setup();
  const send = vi.fn();
  render(
    <Example chipValidator={(v) => (v === 'X' ? 'Invalid tag' : null)} hideInlineError onSdChange={send} />,
  );
  await user.type(box(), 'X{Enter}');
  expect(box()).toHaveValue('X');
  expect(box()).toHaveAccessibleDescription('Invalid tag');
  expect(send).not.toHaveBeenCalled();
  await user.keyboard('1{Enter}');
  expect(send).toHaveBeenCalledExactlyOnceWith(['X1']);
  expect(box()).not.toHaveAttribute('aria-describedby');
});
it('blocks text changes when adding is disabled but allows explicit removal', () => {
  const change = vi.fn();
  const ref = createRef<SdChipRef>();
  render(<Example ref={ref} model={['A']} addable={false} onSdChange={change} />);
  expect(box()).toHaveAttribute('readonly');
  expect(box()).toHaveAttribute('tabindex', '-1');
  act(() => ref.current?.add('B'));
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Xoá A' }));
  expect(change).toHaveBeenCalledExactlyOnceWith([]);
});

it('keeps hidden repeated and blank entries in the form and changes only the requested keys', async () => {
  const initial = Object.freeze([0, 0, '', 'A', 'A', 'B']);
  const form = renderHook(() => useSdForm()).result.current;
  const change = vi.fn();
  const user = userEvent.setup();
  render(
    <Example
      model={initial}
      name="topics"
      form={form}
      autoId="topics"
      removable={(v) => v !== 0}
      clearable
      onSdChange={change}
    />,
  );
  expect(form.value).toEqual({ topics: initial });
  expect(screen.getAllByRole('group')).toHaveLength(3);
  expect(box()).toHaveAttribute('data-autoid', 'forms-chip-topics');
  expect(box()).toHaveAttribute('data-count', '6');
  expect(box()).toHaveAttribute('data-value', JSON.stringify(initial));
  await user.type(box(), '0{Enter}C{Enter}');
  expect(change).toHaveBeenCalledExactlyOnceWith([...initial, 'C']);
  await user.click(screen.getByRole('button', { name: 'Xoá A' }));
  expect(change).toHaveBeenLastCalledWith([0, 0, '', 'B', 'C']);
  const clear = screen.getByRole('button', { name: 'Xoá tất cả' });
  expect(clear).toHaveAttribute('data-autoid', 'forms-chip-topics-clear');
  await user.click(clear);
  expect(change).toHaveBeenCalledTimes(3);
  expect(change).toHaveBeenLastCalledWith([0, 0]);
  expect(form.value).toEqual({ topics: [0, 0] });
  expect(initial).toEqual([0, 0, '', 'A', 'A', 'B']);
});

it('uses the raw length for validation and paste, and the displayed count for a single new chip', async () => {
  const form = renderHook(() => useSdForm()).result.current;
  const user = userEvent.setup();
  render(<Example model={[1, 1]} form={form} name="codes" maxCount={2} required />);
  expect(screen.getByText('1/2')).toBeVisible();
  expect(box()).toHaveAttribute('data-required', 'true');
  expect(box()).toHaveAttribute('data-disabled', 'false');
  expect(form.valid).toBe(true);
  paste('2,3');
  expect(form.value).toEqual({ codes: [1, 1] });
  expect(box()).toHaveValue('2, 3');
  await user.clear(box());
  await user.type(box(), '2{Enter}');
  expect(form.value).toEqual({ codes: [1, 1, '2'] });
  expect(screen.getByText('2/2')).toBeVisible();
  expect(form.invalid).toBe(true);
  expect(box()).toHaveAttribute('data-error-message', 'Vui lòng nhập tối đa 2 giá trị');
  expect(screen.queryByRole('alert')).toBeNull();
  act(() => form.markAllAsTouched());
  expect(box()).toHaveAccessibleDescription('Vui lòng nhập tối đa 2 giá trị');
});

it('keeps draft refusals separate from the stored form and supports nullable transforms and separators', async () => {
  const form = renderHook(() => useSdForm()).result.current;
  const user = userEvent.setup();
  render(
    <Example
      model={[0]}
      form={form}
      name="codes"
      chipValidator={(v) => (v === 'X' ? 'Invalid code' : null)}
      chipTransform={null}
      separators={null}
    />,
  );
  await user.type(box(), 'X{Enter}');
  expect(box()).toHaveAccessibleDescription('Invalid code');
  expect(form.valid).toBe(true);
  expect(form.value).toEqual({ codes: [0] });
  expect(box()).not.toHaveAttribute('data-error-message');
  await user.clear(box());
  await user.type(box(), '  Y ,');
  expect(form.value).toEqual({ codes: [0, 'Y'] });
});

it('keeps the folded trigger in keyboard order until Enter expands the chips', async () => {
  const user = userEvent.setup();
  render(<Example model={['A', 'B']} maxVisible={1} removable={false} autoId="topics" />);
  const more = screen.getByRole('button', { name: 'Xem thêm 1' });
  await user.tab();
  expect(more).toHaveFocus();
  expect(more).toHaveAttribute('data-autoid', 'forms-chip-topics-more');
  expect(screen.queryByText('B')).toBeNull();
  await user.keyboard('{Enter}');
  expect(box()).toHaveFocus();
  expect(screen.getByText('B')).toBeVisible();
  expect(screen.queryByRole('button')).toBeNull();
});

it('repeats a locked announcement for each attempt while preserving focus and model', async () => {
  const user = userEvent.setup();
  const edit = vi.fn();
  render(<Example model={[0]} removable={false} onSdChange={edit} />);
  await user.click(box());
  await user.keyboard('{ArrowLeft}{Delete}');
  const item = screen.getByRole('group');
  const live = screen.getByRole('status');
  expect(live).toHaveTextContent('Không xoá được');
  const first = live.firstChild;
  await user.keyboard('{Backspace}');
  expect(live).toHaveTextContent('Không xoá được');
  expect(live.firstChild).not.toBe(first);
  expect(item).toHaveFocus();
  expect(edit).not.toHaveBeenCalled();
});

it('highlights only the first matching original key and releases a numeric zero after 1.4 seconds', () => {
  vi.useFakeTimers();
  try {
    const ref = createRef<SdChipRef>();
    const change = vi.fn();
    render(<SdChip label="Codes" ref={ref} model={[0, '0']} onSdChange={change} />);
    const [first, second] = screen.getAllByRole('group');
    act(() => ref.current?.add('0'));
    expect(first).toHaveAttribute('data-duplicate', 'true');
    expect(second).toHaveAttribute('data-duplicate', 'false');
    act(() => vi.advanceTimersByTime(1399));
    expect(first).toHaveAttribute('data-duplicate', 'true');
    act(() => vi.advanceTimersByTime(1));
    expect(first).toHaveAttribute('data-duplicate', 'false');
    expect(change).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});

it.each(['{Enter}', ' ', 'click'])(
  'enters the preview with %s and commits only on leaving the field',
  async (action) => {
    const user = userEvent.setup();
    const change = vi.fn();
    const ref = createRef<SdChipRef>();
    render(
      <>
        <Example
          ref={ref}
          onSdChange={change}
          model={[0, 0, 'B']}
          renderPreview={(v) => <b>Edit {v.length} rows</b>}
        />
        <button>Next</button>
      </>,
    );
    expect(screen.queryByRole('textbox')).toBeNull();
    const preview = screen.getByRole('button', { name: 'Edit 3 rows' });
    await user.tab();
    expect(preview).toHaveFocus();
    if (action === 'click') await user.click(preview);
    else await user.keyboard(action);
    expect(box()).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('group', { name: 'B' })).toHaveFocus();
    expect(ref.current?.formControl.touched).toBe(false);
    await user.keyboard('{ArrowRight}C');
    await user.tab();
    expect(screen.getByText('Next')).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Edit 4 rows' })).toBeVisible();
    expect(change).toHaveBeenCalledExactlyOnceWith([0, 0, 'B', 'C']);
    expect(ref.current?.formControl.touched).toBe(true);
    act(() => ref.current?.focus());
    expect(box()).toHaveFocus();
    await user.click(screen.getByText('B'));
    expect(box()).toHaveFocus();
  },
);

it('keeps a refused draft through preview and disables the button during a parent lock', async () => {
  const user = userEvent.setup();
  const ref = createRef<SdChipRef>();
  const props = { ref, label: 'Tags', renderPreview: () => 'Edit tags', chipValidator: () => 'Refused' };
  const { rerender } = render(<SdChip {...props} />);
  await user.click(screen.getByRole('button'));
  await user.keyboard('A{Enter}');
  await user.tab();
  await user.click(screen.getByRole('button'));
  expect(box()).toHaveValue('A');
  expect(box()).toHaveAccessibleDescription('Refused');
  rerender(<SdChip {...props} disabled />);
  expect(screen.getByRole('button')).toBeDisabled();
  act(() => ref.current?.focus());
  expect(screen.queryByRole('textbox')).toBeNull();
  rerender(<SdChip {...props} viewed="inline" disabled />);
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.getByText('Edit tags')).toBeVisible();
});

it('keeps labels linked and allows a viewed template to own its link', async () => {
  const user = userEvent.setup();
  const props = {
    label: 'Tags',
    model: ['A', 'A'],
    renderLabel: (s: string | undefined) => <strong>Custom {s}</strong>,
  };
  const { rerender } = render(<SdChip {...props} labelPlacement="top" />);
  await user.click(screen.getByText('Custom Tags'));
  expect(box()).toHaveFocus();
  expect(box()).toHaveAccessibleName('Custom Tags');
  rerender(<SdChip {...props} />);
  expect(box()).toHaveAccessibleName('Custom Tags');
  expect(screen.getByText('Custom Tags')).toBeVisible();
  rerender(
    <SdChip
      {...props}
      viewed
      hyperlink="/ignored"
      renderView={(v) => <a href="/view">{v.length} chip</a>}
      renderPreview={() => 'Edit'}
    />,
  );
  expect(screen.getByText('Custom Tags')).toBeVisible();
  expect(screen.getByRole('link')).toHaveAttribute('href', '/view');
  expect(screen.getByRole('link')).toHaveTextContent('1 chip');
});

it('applies attribute flags before form registration and inline fallback', async () => {
  const form = renderHook(() => useSdForm()).result.current;
  const user = userEvent.setup();
  const props = { form, name: 'tags', label: 'Tags', model: [0], viewed: 'inline' as const };
  const { rerender } = render(<SdChip {...props} disabled="" />);
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(form.value).toEqual({});
  rerender(<SdChip {...props} disabled="false" required="false" addable="false" clearable="" size={null} />);
  expect(box()).toBeEnabled();
  expect(box()).toHaveAttribute('readonly');
  expect(box()).toHaveAttribute('data-required', 'false');
  expect(box()).not.toHaveAttribute('placeholder');
  expect(form.value).toEqual({ tags: [0] });
  expect(screen.getByRole('button', { name: 'Xoá tất cả' })).toBeEnabled();
  const emit = vi.fn();
  rerender(
    <SdChip {...props} required={null} addable="" addOnBlur="false" clearable="false" onSdChange={emit} />,
  );
  expect(screen.queryByRole('button', { name: 'Xoá tất cả' })).toBeNull();
  await user.type(box(), 'draft');
  await user.tab();
  expect(box()).toHaveValue('');
  expect(emit).not.toHaveBeenCalled();
});

it('uses one validation gate for a hidden alert, its icon and the visible error', () => {
  const props = { label: 'Tags', model: [], required: '' as const };
  const { rerender } = render(<SdChip {...props} hideInlineError="" />);
  const text = 'Vui lòng nhập thông tin';
  expect(box()).toHaveAttribute('aria-invalid', 'false');
  expect(screen.queryByTitle(text)).toBeNull();
  fireEvent.blur(box());
  expect(screen.getByTitle(text)).toBeInTheDocument();
  expect(box()).toHaveAccessibleDescription(text);
  expect(screen.getByRole('alert')).toHaveClass('sd-input__hidden');
  rerender(<SdChip {...props} hideInlineError="false" />);
  expect(screen.queryByTitle(text)).toBeNull();
  expect(screen.getByRole('alert')).toHaveClass('sd-input__error');
  rerender(<SdChip {...props} model={[0]} minCount={null} maxCount={null} max={1} removable={null} />);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByText('1/1')).toHaveAttribute('data-full', 'true');
  expect(screen.getByRole('button', { name: 'Xoá 0' })).toBeEnabled();
});

it('exposes stable identifiers and distinct chips across parent writes and view changes', () => {
  const ref = createRef<SdChipRef>();
  const { rerender } = render(<SdChip ref={ref} model={[0, 0, '', 'B']} autoId="classes" />);
  const id = box().id;
  expect(ref.current?.inputId).toBe(id);
  expect(ref.current?.autoId).toBe('forms-chip-classes');
  expect(ref.current?.chips).toEqual([0, 'B']);
  rerender(<SdChip ref={ref} model={null} viewed />);
  expect(ref.current?.chips).toEqual([]);
  expect(ref.current?.isViewed).toBe(true);
  expect(ref.current?.autoId).toBeUndefined();
  expect(ref.current?.inputId).toBe(id);
});

it('updates names after locale changes and unregisters the original key on rename and unmount', () => {
  const form = renderHook(() => useSdForm()).result.current;
  const userEdit = vi.fn();
  const ui = render(<></>);
  for (const [language, remove, locked] of [
    ['vi', 'Xoá B', 'Không xoá được'],
    ['en', 'Remove B', 'Cannot be removed'],
    ['ja', 'B を削除', '削除できません'],
    ['ko', 'B 제거', '제거할 수 없습니다'],
    ['zh', '移除 B', '无法移除'],
  ] as const) {
    ui.rerender(
      <SdCoreProvider configuration={{ language }}>
        <SdChip
          name={language}
          form={form}
          label="Tags"
          model={[0, 'B']}
          removable={(v) => v !== 0}
          onSdChange={userEdit}
        />
      </SdCoreProvider>,
    );
    expect(screen.getByRole('group', { name: '0, ' + locked })).toBeVisible();
    expect(screen.getByRole('button', { name: remove })).toBeEnabled();
    expect(form.value).toEqual({ [language]: [0, 'B'] });
  }
  expect(userEdit).not.toHaveBeenCalled();
  ui.unmount();
  expect(form.value).toEqual({});
});

it.each(['pointerUp', 'pointerCancel'] as const)(
  'keeps a custom editor in place until %s outside',
  async (end) => {
    const user = userEvent.setup();
    const change = vi.fn();
    render(
      <>
        <Example onSdChange={change} renderPreview={() => 'Edit tags'} />
        <button>Read form</button>
      </>,
    );
    await user.click(screen.getByText('Edit tags'));
    await user.keyboard('Tag');
    const next = screen.getByText('Read form');
    fireEvent.pointerDown(next);
    act(() => next.focus());
    expect(change).toHaveBeenCalledExactlyOnceWith(['Tag']);
    expect(box()).toBeVisible();
    fireEvent[end](next);
    expect(screen.getByText('Edit tags')).toBeVisible();
    expect(next).toHaveFocus();
  },
);
