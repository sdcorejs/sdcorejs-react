import type {} from '@testing-library/jest-dom/vitest';
import { StrictMode, createRef, useState } from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { it, expect, vi } from 'vitest';
import type { Operator } from '@sdcorejs/utils/models';
import { SdInputNumber, type SdInputNumberRef } from '../index.js';
import { useSdForm } from '../../models/index.js';

const choices = ['EQUAL', 'NOT_EQUAL', 'NULL', 'NOT_NULL'] as const;
const trigger = () => screen.getByRole('button', { name: /Điều kiện/ });

it.each([false, 'inline'] as const)(
  'preserves zero until a no-data choice and restores numeric editing, viewed=%s',
  async (viewed) => {
    const form = renderHook(() => useSdForm()).result.current;
    const user = userEvent.setup();
    const log: unknown[] = [];
    function Host() {
      const [model, set] = useState<number | null>(0);
      const [op, choose] = useState<Operator | undefined>('EQUAL');
      return (
        <SdInputNumber
          form={form}
          name="amount"
          label="Amount"
          autoId="amount"
          model={model}
          viewed={viewed}
          disabled="false"
          readonly="false"
          required=""
          operators={choices}
          operator={op}
          clearable=""
          onOperatorChange={(v) => {
            choose(v);
            log.push(v);
          }}
          onModelChange={(v) => {
            set(v);
            log.push(['model', v]);
          }}
          onSdChange={(v) => log.push(['change', v])}
          onCleared={() => log.push('cleared')}
        />
      );
    }
    render(
      <StrictMode>
        <Host />
      </StrictMode>,
    );
    const amount = screen.getByRole('textbox', { name: 'Amount' });
    expect(amount).toBeEnabled();
    expect(amount).toBeRequired();
    expect(amount).toHaveValue('0');
    expect(form.value).toEqual({ amount: 0 });
    expect(trigger().closest('[data-autoid="forms-input-number-amount-operator"]')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Xóa' })).toBeNull();
    await user.click(trigger());
    await user.click(screen.getByText('Khác'));
    expect(amount).toHaveFocus();
    expect(amount).toHaveValue('0');
    expect(log).toEqual(['NOT_EQUAL']);
    await user.click(trigger());
    await user.click(screen.getByText('Trống'));
    expect(amount).toBeDisabled();
    expect(amount).toHaveValue('');
    expect(form.value).toEqual({});
    expect(form.valid).toBe(true);
    expect(form.get('amount')?.dirty).toBe(false);
    expect(trigger()).toHaveFocus();
    expect(log).toEqual(['NOT_EQUAL', 'NULL', ['model', null], ['change', null], 'cleared']);
    fireEvent.paste(amount, { clipboardData: { getData: () => '42' } });
    await user.click(trigger());
    await user.click(screen.getByText('Không trống'));
    expect(trigger()).toHaveFocus();
    await user.click(trigger());
    await user.click(screen.getByText('Bằng'));
    expect(amount).toHaveFocus();
    expect(form.invalid).toBe(true);
    expect(log.slice(5)).toEqual(['NOT_NULL', 'EQUAL']);
    await user.type(amount, '7');
    expect(form.value).toEqual({ amount: 7 });
    expect(form.valid).toBe(true);
    expect(form.get('amount')?.dirty).toBe(true);
    await user.click(trigger());
    await user.click(screen.getByText('Trống'));
    expect(form.get('amount')?.dirty).toBe(true);
    expect(log.slice(-4)).toEqual(['NULL', ['model', null], ['change', null], 'cleared']);
  },
);

it('keeps a replacement silent and excludes it from form.value until the user chooses a comparison', async () => {
  const form = renderHook(() => useSdForm()).result.current;
  const ref = createRef<SdInputNumberRef>();
  const change = vi.fn();
  const user = userEvent.setup();
  const props = {
    label: 'Budget',
    operators: choices,
    name: 'budget',
    ref,
    form,
    operator: 'NULL' as const,
    onSdChange: change,
  };
  const view = render(<SdInputNumber {...props} />);
  view.rerender(<SdInputNumber {...props} model={42} />);
  act(() => ref.current?.clear());
  expect(screen.getByRole('textbox')).toHaveValue('42');
  expect(form.value).toEqual({});
  expect(change).not.toHaveBeenCalled();
  await user.click(trigger());
  await user.click(screen.getByText('Không trống'));
  expect(change).toHaveBeenCalledExactlyOnceWith(null);
  view.rerender(<SdInputNumber {...props} operator="EQUAL" model={7} />);
  expect(form.value).toEqual({ budget: 7 });
  expect(change).toHaveBeenCalledTimes(1);
});

it('syncs a forced filter once, leaves stale operators inert and protects read-only and disabled fields', () => {
  const notify = vi.fn(),
    change = vi.fn();
  const props = { model: 0, label: 'Value', onOperatorChange: notify, onSdChange: change };
  const view = render(
    <StrictMode>
      <SdInputNumber {...props} operators={['NULL']} />
    </StrictMode>,
  );
  expect(notify).toHaveBeenCalledExactlyOnceWith('NULL');
  expect(screen.getByRole('textbox')).toBeDisabled();
  expect(screen.queryByRole('button')).toBeNull();
  view.rerender(<SdInputNumber {...props} operator="NULL" operators={[]} />);
  expect(screen.getByRole('textbox')).toBeEnabled();
  view.rerender(<SdInputNumber {...props} operator="NULL" operators={choices} disabled="" />);
  expect(trigger()).toBeDisabled();
  view.rerender(<SdInputNumber {...props} operator="EQUAL" operators={choices} readonly="" />);
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.getByRole('img', { name: 'Bằng' })).toBeVisible();
  expect(change).not.toHaveBeenCalled();
});

it('clears zero without changing the condition or propagating a click', async () => {
  const ref = createRef<SdInputNumberRef>();
  const change = vi.fn(),
    choose = vi.fn(),
    parent = vi.fn();
  render(
    <div onClick={parent}>
      <SdInputNumber
        model={0}
        ref={ref}
        label="Budget"
        operators={choices}
        operator="EQUAL"
        required="false"
        clearable=""
        onOperatorChange={choose}
        onModelChange={change}
      />
    </div>,
  );
  await userEvent.setup().click(screen.getByRole('button', { name: 'Xóa' }));
  expect(screen.getByRole('textbox')).toHaveFocus();
  expect(parent).not.toHaveBeenCalled();
  expect(change).toHaveBeenCalledExactlyOnceWith(null);
  expect(choose).not.toHaveBeenCalled();
});
