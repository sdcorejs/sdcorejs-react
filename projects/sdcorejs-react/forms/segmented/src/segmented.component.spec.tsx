import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi } from 'vitest';
import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SdCoreProvider } from '../../../core/index.js';
import { useSdForm } from '../../models/index.js';
import { createRef, useState } from 'react';
import {
  SdSegmented,
  SdSegmentedComponent,
  type SdSegmentedItem,
  type SdSegmentedModel,
  type SdSegmentedRef,
} from '../index.js';

const items: readonly SdSegmentedItem<string>[] = [
  { value: 'a', label: 'First' },
  { value: 'b', label: 'Middle', disabled: true },
  { value: 'c', label: 'Last' },
];

describe('SdSegmentedComponent', () => {
  it('moves through enabled single choices, wraps and clears only by explicit reactivation', async () => {
    const user = userEvent.setup();
    const events: unknown[] = [];
    const { result } = renderHook(() => useSdForm());
    const form = result.current;
    function Field() {
      const [model, setModel] = useState<SdSegmentedModel<string>>('a');
      return (
        <SdSegmentedComponent<string>
          items={items}
          label="Views"
          model={model}
          form={form}
          name="view"
          option={{ allowEmpty: true }}
          autoId="view"
          onModelChange={(next) => {
            events.push(['model', next]);
            setModel(next);
          }}
          onSdChange={(next) => events.push(['sd', next])}
        />
      );
    }
    render(<Field />);
    expect(screen.getByRole('radiogroup', { name: 'Views' })).toHaveAttribute(
      'data-autoid',
      'forms-segmented-view',
    );
    const first = screen.getByRole('radio', { name: 'First' });
    const last = screen.getByRole('radio', { name: 'Last' });
    await user.tab();
    expect(first).toHaveFocus();
    await user.keyboard('{Home}{ArrowRight}');
    expect(last).toHaveFocus();
    expect(last).toBeChecked();
    expect(form.get('view')?.touched).toBe(false);
    await user.keyboard('{End}{ArrowRight}{Enter}');
    expect(first).toHaveFocus();
    expect(first).not.toBeChecked();
    expect(events).toEqual([
      ['model', 'c'],
      ['sd', 'c'],
      ['model', 'a'],
      ['sd', 'a'],
      ['model', null],
      ['sd', null],
    ]);
    await user.tab();
    expect(form.get('view')?.touched).toBe(true);
  });

  it('navigates vertical choices without changing multiple selection and preserves unknown or disabled values', async () => {
    const user = userEvent.setup();
    const changed = vi.fn();
    const model = Object.freeze(['hidden', 'b', 'c']);
    render(
      <SdSegmented<string>
        items={items}
        model={model}
        option={{ multiple: true, orientation: 'vertical' }}
        ariaLabel="Channels"
        type="outline"
        renderItem={({ item, selected }) => (selected ? '✓ ' + item.label : item.label)}
        onSdChange={changed}
      />,
    );
    expect(screen.getByRole('group', { name: 'Channels' })).toBeInTheDocument();
    const last = screen.getByRole('checkbox', { name: 'Last' });
    await user.tab();
    expect(last).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('checkbox', { name: 'First' })).toHaveFocus();
    expect(changed).not.toHaveBeenCalled();
    await user.keyboard(' ');
    expect(changed).toHaveBeenCalledExactlyOnceWith(['a', 'b', 'c', 'hidden']);
    expect(model).toEqual(['hidden', 'b', 'c']);
  });

  it('supports exact mixed keys and uses external values for re-entry', async () => {
    const user = userEvent.setup();
    const choices: readonly SdSegmentedItem[] = [
      { value: 1, label: 'Number' },
      { value: '1', label: 'Text' },
      { value: false, label: 'Boolean', iconOnly: true, prefixIcon: 'edit' },
    ];
    const change = vi.fn();
    const { rerender } = render(<SdSegmented items={choices} model={1} onSdChange={change} />);
    const track = screen.getByRole('radiogroup');
    track.style.direction = 'rtl';
    await user.tab();
    await user.keyboard('{ArrowLeft}');
    expect(change).toHaveBeenCalledExactlyOnceWith('1');
    await user.tab();
    rerender(<SdSegmented items={choices} model={false} onSdChange={change} />);
    await user.tab();
    expect(screen.getByRole('radio', { name: 'Boolean' })).toHaveFocus();
    expect(change).toHaveBeenCalledTimes(1);
  });

  it.each(['disabled', 'readonly', 'loading'] as const)('blocks edits when %s', async (lock) => {
    const user = userEvent.setup();
    const changed = vi.fn();
    const { result } = renderHook(() => useSdForm());
    render(
      <SdSegmented
        items={items}
        form={result.current}
        name="active"
        model="a"
        {...{ [lock]: true }}
        onSdChange={changed}
      />,
    );
    const button = screen.getByRole('radio', { name: 'Last' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(result.current.value).toEqual(lock === 'disabled' ? {} : { active: 'a' });
    if (lock === 'readonly') expect(button).toBeEnabled();
    else expect(button).toBeDisabled();
    await user.click(button);
    expect(changed).not.toHaveBeenCalled();
  });

  it('puts icon and text side by side in the button, so the gap between them applies', () => {
    render(<SdSegmentedComponent items={[{ value: 'a', label: 'First', prefixIcon: 'edit' }]} model="a" />);
    const choice = screen.getByRole('radio', { name: 'First' });
    expect([...choice.children].map((part) => part.textContent)).toEqual(['', 'First']);
  });

  it('announces empty lists, rejects malformed entries and associates errors with the group', () => {
    const { rerender } = render(<SdSegmented items={null} />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    for (const choices of [
      [...items, ...items],
      [{ value: NaN, label: 'Bad' }],
      [{ value: true, label: ' ' }],
    ]) {
      rerender(<SdSegmented<string | number | boolean> items={choices} />);
      expect(screen.queryByRole('radio')).toBeNull();
      expect(screen.getByRole('radiogroup')).toHaveAccessibleDescription(
        screen.getByRole('alert').textContent,
      );
    }
  });

  it('prioritizes inline errors and handles validation of false, reset and teardown', async () => {
    const { result } = renderHook(() => useSdForm());
    const form = result.current;
    const ref = createRef<SdSegmentedRef<boolean>>();
    const validate = vi.fn(() => 'Needs confirmation');
    const props = {
      form,
      ref,
      name: 'approved',
      required: true,
      items: [{ value: false, label: 'No' }],
      validator: [validate],
    };
    const { rerender, unmount } = render(<SdSegmented<boolean> {...props} inlineError="Blocked" />);
    expect(screen.queryByRole('alert')).toBeNull();
    act(() => form.markAllAsTouched());
    expect(screen.getByRole('alert')).toHaveTextContent('Blocked');
    rerender(
      <SdCoreProvider configuration={{ language: 'en' }}>
        <SdSegmented<boolean> {...props} />
      </SdCoreProvider>,
    );
    act(() => form.markAllAsTouched());
    expect(screen.getByRole('alert')).toHaveTextContent('Please select an option');
    rerender(
      <SdCoreProvider configuration={{ language: 'en' }}>
        <SdSegmented<boolean> {...props} model={false} />
      </SdCoreProvider>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Needs confirmation');
    expect(validate).toHaveBeenCalledWith(false);
    await act(async () => ref.current?.reValidate());
    expect(validate).toHaveBeenCalledTimes(2);
    act(() => form.reset());
    expect(screen.queryByRole('alert')).toBeNull();
    unmount();
    expect(form.get('approved')).toBeUndefined();
  });
});
