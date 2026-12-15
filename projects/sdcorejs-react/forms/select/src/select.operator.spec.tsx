import type {} from '@testing-library/jest-dom/vitest';
import { StrictMode, createRef, useState } from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Operator } from '@sdcorejs/utils/models';
import { expect, it, vi } from 'vitest';
import { SdSelect, type SdSelectValue, type SdSelectRef } from '../index.js';
import { useSdForm, type SdForm } from '../../models/index.js';

const operators = ['EQUAL', 'NOT_EQUAL', 'NULL', 'NOT_NULL'] as const;
const cases: SdSelectValue[] = [0, false, [0, 1]];
it.each(cases.map((value) => ({ value })))(
  'orders condition changes, clear and focus for $value',
  async ({ value }) => {
    const user = userEvent.setup();
    const events: unknown[] = [];
    const multiple = Array.isArray(value);
    let form: SdForm | undefined;
    function Field() {
      const [filter, setFilter] = useState<Operator | undefined>('EQUAL');
      const [model, write] = useState<SdSelectValue>(value);
      form = useSdForm();
      return (
        <SdSelect
          name="city"
          label="City"
          form={form}
          model={model}
          required
          multiple={multiple}
          items={[{ id: 0 }, { id: 1 }, { id: false }]}
          valueField="id"
          displayField="id"
          operators={operators}
          operator={filter}
          onOperatorChange={(v) => {
            setFilter(v);
            events.push(v);
          }}
          onModelChange={(v) => {
            events.push(['model', v]);
            write(v);
          }}
          onSdChange={(v) => events.push(['sd', v])}
          onSdSelection={(v) => events.push(v)}
        />
      );
    }
    render(
      <StrictMode>
        <Field />
      </StrictMode>,
    );
    const trigger = screen.getByRole('button', { name: /Điều kiện/ });
    const box = screen.getByRole('combobox', { name: /City/ });
    expect(form?.value).toEqual({ city: value });
    await user.click(trigger);
    await user.click(screen.getByText('Khác'));
    expect(events).toEqual(['NOT_EQUAL']);
    expect(box).toHaveFocus();
    await user.click(trigger);
    await user.click(screen.getByText('Trống'));
    const cleared = multiple ? [] : null;
    expect(events).toEqual([
      'NOT_EQUAL',
      'NULL',
      ['model', cleared],
      ['sd', cleared],
      {
        multiple,
        values: [],
        selectedItems: [],
        value: multiple ? undefined : null,
        selectedItem: multiple ? undefined : null,
      },
    ]);
    expect(form?.value).toEqual({});
    expect(form?.valid).toBe(true);
    expect(trigger).toHaveFocus();
    expect(box).toBeDisabled();
    await user.click(trigger);
    await user.click(screen.getByText('Không trống'));
    expect(events.slice(5)).toEqual(['NOT_NULL']);
    await user.click(trigger);
    await user.click(screen.getByText('Bằng'));
    expect(box).toBeEnabled();
    expect(box).toHaveFocus();
    expect(form?.invalid).toBe(true);
    expect(form?.get('city')?.dirty).toBe(true);
    expect(events.slice(6)).toEqual(['EQUAL']);
  },
);
it('synchronizes a sole operator once and never clears a parent write', () => {
  const sync = vi.fn(),
    model = vi.fn();
  const ref = createRef<SdSelectRef<string>>();
  render(
    <StrictMode>
      <SdSelect
        ref={ref}
        label="State"
        items={['active']}
        model="active"
        operators={['NULL']}
        onOperatorChange={sync}
        onModelChange={model}
      />
    </StrictMode>,
  );
  expect(sync).toHaveBeenCalledExactlyOnceWith('NULL');
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.getByRole('combobox')).toBeDisabled();
  act(() => {
    ref.current?.open();
    ref.current?.clear();
  });
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(model).not.toHaveBeenCalled();
});
it('keeps inline unlock reachable while respecting external disable, readonly and static modes', async () => {
  const sync = vi.fn(),
    model = vi.fn();
  const props = {
    label: 'State',
    items: ['active'],
    model: 'active',
    operators,
    operator: 'NULL',
    onOperatorChange: sync,
    onModelChange: model,
  } as const;
  const { rerender } = render(<SdSelect {...props} viewed="inline" />);
  expect(screen.getByRole('button', { name: /Điều kiện/ })).toBeEnabled();
  expect(screen.getByRole('combobox')).toBeDisabled();
  rerender(<SdSelect {...props} disabled />);
  expect(screen.getByRole('button', { name: /Điều kiện/ })).toBeDisabled();
  rerender(<SdSelect {...props} readonly />);
  expect(screen.queryByRole('button')).toBeNull();
  rerender(<SdSelect {...props} viewed />);
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(sync).not.toHaveBeenCalled();
  expect(model).not.toHaveBeenCalled();
});
