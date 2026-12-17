import '@testing-library/jest-dom/vitest';
import { createRef, StrictMode, useState } from 'react';
import { render, screen, act, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { Operator } from '@sdcorejs/utils/models';
import { OPERATORS } from '@sdcorejs/utils/constants';
import { SdOperator, type SdOperatorRef } from '../index.js';
import { SdInput } from '../../../forms/input/index.js';

it('maps all pinned glyphs, localized labels and separators and keeps the activation ordered', async () => {
  const user = userEvent.setup();
  const events: string[] = [];
  const ref = createRef<SdOperatorRef>();
  render(
    <SdOperator
      ref={ref}
      operators={OPERATORS.map((o) => o.value)}
      showCode
      model="EQUAL"
      onModelChange={(v) => events.push('change ' + v)}
      onChosen={(v) => events.push('chosen ' + v)}
    />,
  );
  const button = screen.getByRole('button', { name: 'Điều kiện: Bằng' });
  expect(button).toHaveTextContent('Bằng');
  act(() => ref.current?.open());
  const menu = screen.getByRole('menu');
  const rows = within(menu).getAllByRole('menuitem');
  expect(rows).toHaveLength(OPERATORS.length);
  expect(within(menu).getAllByRole('separator').length).toBeGreaterThan(0);
  rows.forEach((row, i) => {
    expect(row).toHaveTextContent(OPERATORS[i]!.value);
    expect(row.querySelector('svg')?.childElementCount).toBeGreaterThan(0);
    expect(row.textContent).not.toContain('core.operator');
  });
  await user.click(within(menu).getByText('Trống'));
  expect(events).toEqual(['change NULL', 'chosen NULL']);
  expect(button).toHaveFocus();
});
it('uses the glyph instead of the label in the smallest size', () => {
  render(<SdOperator operators={['EQUAL']} model="EQUAL" size="xs" />);
  const button = screen.getByRole('button', { name: 'Điều kiện: Bằng' });
  expect(button.querySelectorAll('svg line')).toHaveLength(2);
  expect(button).not.toHaveTextContent('Bằng');
});
it('keeps readonly out of tab order and gives disabled precedence', () => {
  const ref = createRef<SdOperatorRef>();
  const changed = vi.fn();
  const { rerender } = render(<SdOperator readonly model="CONTAIN" ref={ref} onModelChange={changed} />);
  expect(screen.getByRole('img', { name: 'Chứa' })).toBeVisible();
  expect(screen.queryByRole('button')).toBeNull();
  rerender(<SdOperator readonly disabled operators={['EQUAL']} ref={ref} onModelChange={changed} />);
  expect(screen.getByRole('button')).toBeDisabled();
  act(() => {
    ref.current?.open();
    ref.current?.select('EQUAL');
  });
  expect(changed).not.toHaveBeenCalled();
  expect(screen.queryByRole('menu')).toBeNull();
});
it('uses a single operator exactly once under StrictMode, without a menu', () => {
  const change = vi.fn();
  render(
    <StrictMode>
      <SdInput label="Search" operators={['EQUAL']} onOperatorChange={change} />
    </StrictMode>,
  );
  expect(change).toHaveBeenCalledExactlyOnceWith('EQUAL');
  expect(screen.queryByRole('button')).toBeNull();
});
it('clears once on NULL, retains chip focus and resumes editing after a text operator', async () => {
  const log: string[] = [];
  const user = userEvent.setup();
  function Host() {
    const [model, write] = useState<string | null>('text');
    const [op, change] = useState<Operator | undefined>('CONTAIN');
    return (
      <SdInput
        model={model}
        label="Search"
        clearable
        onModelChange={(v) => {
          log.push(String(v));
          write(v);
        }}
        onSdChange={() => log.push('sdChange')}
        onCleared={() => log.push('cleared')}
        operators={['CONTAIN', 'NULL', 'NOT_NULL']}
        operator={op}
        onOperatorChange={(v) => {
          change(v);
          log.push(String(v));
        }}
      />
    );
  }
  render(<Host />);
  const box = screen.getByRole('textbox', { name: 'Search' });
  const chip = screen.getByRole('button', { name: /Chứa/ });
  chip.focus();
  await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
  await user.click(screen.getByText('Trống'));
  expect(log).toEqual(['NULL', 'null', 'sdChange', 'cleared']);
  expect(box).toBeDisabled();
  expect(box).toHaveValue('');
  expect(chip).toHaveFocus();
  await user.click(chip);
  await user.click(screen.getByText('Chứa'));
  await waitFor(() => expect(box).toHaveFocus());
  expect(log.slice(4)).toEqual(['CONTAIN']);
});
