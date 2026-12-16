import type {} from '@testing-library/jest-dom/vitest';
import { StrictMode, createRef, useState } from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { Operator } from '@sdcorejs/utils/models';
import { SdInput, type SdInputRef } from '../index.js';
import { useSdForm, type SdForm } from '../../models/index.js';

const choices = ['EQUAL', 'NULL', 'NOT_NULL'] as const;
const trigger = () => screen.getByRole('button', { name: /Điều kiện/ });

it.each([false, 'inline'] as const)(
  'clears a value supplied during a condition lock only on a user choice, viewed=%s',
  async (viewed) => {
    const user = userEvent.setup();
    const ref = createRef<SdInputRef>();
    let form: SdForm | undefined;
    const log: unknown[] = [];
    function Field({ initial }: { initial?: string }) {
      const [operator, set] = useState<Operator | undefined>('NULL');
      const [cleared, clear] = useState(false);
      form = useSdForm();
      return (
        <SdInput
          ref={ref}
          name="address"
          label="Address"
          form={form}
          required
          autoId="address"
          viewed={viewed}
          model={cleared ? null : initial}
          operators={choices}
          operator={operator}
          onOperatorChange={(v) => {
            set(v);
            log.push(v);
          }}
          onModelChange={(v) => {
            log.push(['model', v]);
            clear(true);
          }}
          onSdChange={(v) => log.push(['change', v])}
          onCleared={() => log.push('cleared')}
        />
      );
    }
    const view = render(
      <StrictMode>
        <Field />
      </StrictMode>,
    );
    view.rerender(
      <StrictMode>
        <Field initial="0" />
      </StrictMode>,
    );
    act(() => ref.current?.clear());
    expect(log).toEqual([]);
    const box = screen.getByRole('textbox', { name: 'Address' });
    expect(box).toBeDisabled();
    expect(box).toHaveValue('0');
    expect(form?.value).toEqual({});
    expect(form?.valid).toBe(true);
    expect(ref.current?.formControl.dirty).toBe(false);
    expect(ref.current?.formControl.isInline).toBe(viewed === 'inline');
    await user.click(trigger());
    await user.click(screen.getByText('Không trống'));
    expect(log).toEqual(['NOT_NULL', ['model', null], ['change', null], 'cleared']);
    expect(trigger()).toHaveFocus();
    expect(box).toHaveAttribute('data-autoid', 'forms-input-address');
    expect(trigger().closest('[data-autoid="forms-input-address-operator"]')).not.toBeNull();
    expect(box).toHaveValue('');
    expect(box).toBeDisabled();
    expect(form?.get('address')?.dirty).toBe(true);
    await user.click(trigger());
    await user.click(screen.getByText('Trống'));
    expect(trigger()).toHaveFocus();
    await user.click(trigger());
    await user.click(screen.getByText('Bằng'));
    expect(log.slice(4)).toEqual(['NULL', 'EQUAL']);
    expect(box).toHaveFocus();
    expect(box).toBeEnabled();
    expect(form?.value).toEqual({ address: null });
    expect(form?.invalid).toBe(true);
  },
);

it('leaves the lock silent when there is no editable condition', () => {
  const send = vi.fn();
  const ref = createRef<SdInputRef>();
  const props = {
    ref,
    model: 'Parent',
    label: 'Name',
    viewed: 'inline' as const,
    operator: 'NULL' as const,
    operators: choices,
    onSdChange: send,
    onOperatorChange: send,
  };
  const view = render(<SdInput {...props} readonly="" />);
  expect(screen.getByRole('img', { name: 'Trống' })).toBeVisible();
  expect(screen.queryByRole('button')).toBeNull();
  act(() => ref.current?.clear());
  view.rerender(<SdInput {...props} disabled="" />);
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.getByText('Parent')).toBeVisible();
  view.rerender(<SdInput {...props} operators={['NULL']} />);
  expect(screen.getByRole('textbox')).toBeDisabled();
  expect(screen.queryByRole('button')).toBeNull();
  expect(send).not.toHaveBeenCalled();
});
