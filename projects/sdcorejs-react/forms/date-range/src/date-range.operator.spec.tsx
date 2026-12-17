import type {} from '@testing-library/jest-dom/vitest';
import { StrictMode, createRef, useState } from 'react';
import { act, render, screen, renderHook } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { it, expect, vi } from 'vitest';
import type { Operator } from '@sdcorejs/utils/models';
import { SdCoreProvider } from '../../../core/index.js';
import { useSdForm } from '../../models/index.js';
import { SdDateRange, type SdDateRangeRef, type SdDateRangeModelValue } from '../index.js';

const choices = ['EQUAL', 'NOT_EQUAL', 'NULL', 'NOT_NULL'] as const;
const before = { from: '2026/03/07', to: '2026/03/09' };
const empty = { from: null, to: null };
const menu = () => screen.getByRole('button', { name: /Điều kiện/ });
const first = () => screen.getAllByRole('textbox')[0]!;

it('keeps the menu usable after a no-data choice and submits only editable periods', async () => {
  const user = userEvent.setup();
  const calls: unknown[] = [];
  const { result } = renderHook(() => useSdForm());
  function Filter() {
    const [operator, setOp] = useState<Operator | undefined>('EQUAL');
    const [period, setPeriod] = useState<SdDateRangeModelValue>(before);
    return (
      <SdDateRange
        autoId="filter"
        name="period"
        form={result.current}
        required
        operators={choices}
        operator={operator}
        onOperatorChange={(op) => {
          calls.push(op);
          setOp(op);
        }}
        model={period}
        onModelChange={(v) => {
          calls.push(['model', v]);
          setPeriod(v);
        }}
        onSdChange={(v) => calls.push(['change', v])}
      />
    );
  }
  render(
    <StrictMode>
      <Filter />
    </StrictMode>,
  );
  expect(menu().closest('[data-autoid="forms-date-range-filter-operator"]')).not.toBeNull();
  await user.click(menu());
  await user.click(screen.getByText('Khác'));
  expect(first()).toHaveFocus();
  expect(first()).toHaveValue('07/03/2026');
  expect(calls).toEqual(['NOT_EQUAL']);
  await user.click(menu());
  await user.click(screen.getByText('Trống'));
  expect(menu()).toHaveFocus();
  for (const box of screen.getAllByRole('textbox')) expect(box).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Mở lịch' })).toBeDisabled();
  expect(result.current.value).toEqual({});
  expect(result.current.valid).toBe(true);
  expect(calls).toEqual(['NOT_EQUAL', 'NULL', ['model', empty], ['change', empty]]);
  await user.click(menu());
  await user.click(screen.getByText('Không trống'));
  await user.click(menu());
  await user.click(screen.getByText('Bằng'));
  expect(first()).toHaveFocus();
  expect(result.current.invalid).toBe(true);
  expect(result.current.get('period')?.dirty).toBe(true);
  expect(calls.slice(4)).toEqual(['NOT_NULL', 'EQUAL']);
});
it('does not clear a locked parent write until a different no-data choice is selected', async () => {
  const user = userEvent.setup();
  const ref = createRef<SdDateRangeRef>();
  const change = vi.fn(),
    send = vi.fn();
  const props = {
    ref,
    operators: choices,
    operator: 'NULL' as const,
    onModelChange: change,
    onSdChange: send,
  };
  const { rerender } = render(<SdDateRange {...props} />);
  rerender(<SdDateRange {...props} model={{ to: '2027/01/05' }} />);
  act(() => {
    ref.current?.clear();
    ref.current?.open();
  });
  expect(change).not.toHaveBeenCalled();
  expect(screen.queryByRole('dialog')).toBeNull();
  await user.click(menu());
  await user.click(screen.getByText('Không trống'));
  expect(send).toHaveBeenCalledExactlyOnceWith(empty);
  expect(change).toHaveBeenCalledExactlyOnceWith(empty);
  expect(menu()).toHaveFocus();
});
it('syncs a single condition once without requesting a clear', () => {
  const selected = vi.fn(),
    change = vi.fn();
  render(
    <StrictMode>
      <SdDateRange operators={['NULL']} onOperatorChange={selected} onModelChange={change} model={before} />
    </StrictMode>,
  );
  expect(selected).toHaveBeenCalledExactlyOnceWith('NULL');
  expect(screen.queryByRole('button', { name: /Điều kiện/ })).toBeNull();
  expect(first()).toBeDisabled();
  expect(change).not.toHaveBeenCalled();
});
it('separates the editor pair, grouped data attributes and the transformed form', () => {
  const { result } = renderHook(() => useSdForm());
  const ref = createRef<SdDateRangeRef>();
  const view = (model?: SdDateRangeModelValue) => (
    <SdCoreProvider configuration={{ timeZone: 'America/New_York' }}>
      <SdDateRange
        ref={ref}
        autoId="period"
        label="Dates"
        name="period"
        form={result.current}
        model={model}
        transform="ISOString"
        required=""
        disabled="false"
      />
    </SdCoreProvider>
  );
  const { rerender } = render(view());
  const group = screen.getByRole('group', { name: 'Dates' });
  expect(result.current.value).toEqual({ period: null });
  expect(group).toHaveAttribute('data-required', 'true');
  // Angular gates the automation state on touch or edit. The form is still invalid.
  expect(result.current.invalid).toBe(true);
  expect(group).toHaveAttribute('data-invalid', 'false');
  expect(group).toHaveAttribute('data-empty', 'true');
  expect(group).toHaveAttribute('data-disabled', 'false');
  expect(group).toHaveAttribute('data-autoid', 'forms-date-range-period');
  expect(first()).toHaveAttribute('data-qclabel', 'Dates');
  expect(first()).toHaveAttribute('data-autoid', 'forms-date-range-period-from');
  const model = { from: '2026-03-08T05:00:00.000Z', to: '2026-03-09T04:00:00.000Z' };
  rerender(view(model));
  const pair = { from: new Date(2026, 2, 8), to: new Date(2026, 2, 9) };
  expect(ref.current?.formControl.value).toEqual(pair);
  expect(result.current.value).toEqual({ period: model });
  expect(group).toHaveAttribute('data-value', JSON.stringify(pair));
  expect(group).toHaveAttribute('data-empty', 'false');
  expect(group).toHaveAttribute('data-invalid', 'false');
});
it('keeps the registered empty representation until an endpoint changes', () => {
  const { result } = renderHook(() => useSdForm());
  const change = vi.fn();
  const view = (model: SdDateRangeModelValue) => (
    <SdDateRange
      name="period"
      form={result.current}
      model={model}
      transform="UTCString"
      onModelChange={change}
    />
  );
  const { rerender } = render(view({}));
  expect(result.current.value.period).toBeNull();
  rerender(view(empty));
  expect(result.current.value.period).toBeNull();
  rerender(view(before));
  expect(result.current.value.period).toEqual(before);
  rerender(view(empty));
  expect(result.current.value.period).toEqual(empty);
  rerender(view(null));
  expect(result.current.value.period).toEqual(empty);
  rerender(view({ to: '2026/01/05' }));
  rerender(view(undefined));
  rerender(view(null));
  expect(result.current.value).toStrictEqual({ period: undefined });
  expect(change).not.toHaveBeenCalled();
});
