import type {} from '@testing-library/jest-dom/vitest';
import { StrictMode, useState, createRef } from 'react';
import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { Operator } from '@sdcorejs/utils/models';
import { SdDate, type SdDateModelValue, type SdDateRef } from '../index.js';
import { useSdForm, type SdForm } from '../../models/index.js';

const condition = () => screen.getByRole('button', { name: /Điều kiện/ });
const choices = ['EQUAL', 'NOT_EQUAL', 'NULL', 'NOT_NULL'] as const;

it.each([false, 'inline'] as const)(
  'keeps the condition usable across no-data selections with viewed=%s',
  async (viewed) => {
    const user = userEvent.setup();
    const events: unknown[] = [];
    let form: SdForm | undefined;
    function Field() {
      const [op, change] = useState<Operator | undefined>('EQUAL');
      const [day, write] = useState<SdDateModelValue>(0);
      form = useSdForm();
      return (
        <SdDate
          viewed={viewed}
          name="visit"
          label="Visit"
          required
          form={form}
          operators={choices}
          operator={op}
          autoId="visit"
          model={day}
          onOperatorChange={(v) => {
            events.push(v);
            change(v);
          }}
          onModelChange={(v) => {
            events.push(['model', v]);
            write(v);
          }}
          onSdChange={(v) => events.push(['change', v])}
        />
      );
    }
    render(
      <StrictMode>
        <Field />
      </StrictMode>,
    );
    const input = () =>
      viewed ? screen.getByRole('button', { name: 'Chỉnh sửa Visit' }) : screen.getByRole('textbox');
    expect(form?.value.visit).toBeInstanceOf(Date);
    await user.click(condition());
    await user.click(screen.getByText('Khác'));
    expect(input()).toHaveFocus();
    expect(events).toEqual(['NOT_EQUAL']);
    await user.click(condition());
    await user.click(screen.getByText('Trống'));
    expect(condition()).toHaveFocus();
    expect(input()).toBeDisabled();
    expect(form?.valid).toBe(true);
    expect(form?.value).toEqual({});
    expect(events).toEqual(['NOT_EQUAL', 'NULL', ['model', null], ['change', null]]);
    await user.click(condition());
    await user.click(screen.getByText('Không trống'));
    expect(condition()).toHaveFocus();
    await user.click(condition());
    await user.click(screen.getByText('Bằng'));
    expect(input()).toHaveFocus();
    expect(input()).toBeEnabled();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(events.slice(4)).toEqual(['NOT_NULL', 'EQUAL']);
    expect(form?.invalid).toBe(true);
    expect(form?.get('visit')?.dirty).toBe(true);
    expect(condition().closest('[data-autoid="forms-date-visit-operator"]')).not.toBeNull();
  },
);

it('clears a parent value only after an explicit second no-data choice, even when the field is locked', async () => {
  const user = userEvent.setup();
  const emit = vi.fn();
  const ref = createRef<SdDateRef>();
  const props = { ref, label: 'Visit', operator: 'NULL' as const, operators: choices, onSdChange: emit };
  const { rerender } = render(<SdDate {...props} />);
  rerender(<SdDate {...props} model="2026/04/09" />);
  act(() => {
    ref.current?.open();
    ref.current?.clear();
  });
  expect(emit).not.toHaveBeenCalled();
  expect(screen.getByRole('textbox')).toHaveValue('09/04/2026');
  await user.click(condition());
  await user.click(screen.getByText('Không trống'));
  expect(emit).toHaveBeenCalledExactlyOnceWith(null);
});

it('synchronizes a forced condition once without clearing the parent or rendering a menu', () => {
  const send = vi.fn(),
    sync = vi.fn();
  render(
    <StrictMode>
      <SdDate
        label="Visit"
        operators={['NULL']}
        onOperatorChange={sync}
        model="2026/03/07"
        onSdChange={send}
      />
    </StrictMode>,
  );
  expect(sync).toHaveBeenCalledExactlyOnceWith('NULL');
  expect(send).not.toHaveBeenCalled();
  expect(screen.getByRole('textbox')).toBeDisabled();
  expect(screen.queryByRole('button', { name: /Điều kiện/ })).toBeNull();
});
