import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi } from 'vitest';
import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SdCoreProvider } from '../../../core/index.js';
import { useSdForm } from '../../models/index.js';
import { useState } from 'react';
import { SdCheckbox } from '../index.js';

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
