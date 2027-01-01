import '@testing-library/jest-dom/vitest';
import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Operator } from '@sdcorejs/utils/models';
import { expect, it, vi } from 'vitest';
import { SdOperatorGroup } from '../index.js';

it('offers every known operator with its icon, and the arrows change the choice', async () => {
  const change = vi.fn();
  function Host() {
    const [model, setModel] = useState<Operator | undefined>('CONTAIN');
    return (
      <SdOperatorGroup
        label="Điều kiện"
        operators={['CONTAIN', 'NO_SUCH' as Operator, 'EQUAL', 'START_WITH']}
        model={model}
        autoId="code"
        onModelChange={(next) => {
          change(next);
          setModel(next);
        }}
      />
    );
  }
  const user = userEvent.setup();
  render(<Host />);
  const group = screen.getByRole('radiogroup', { name: 'Điều kiện' });
  expect(group).toHaveAttribute('data-autoid', 'code');
  const choices = within(group).getAllByRole('radio');
  expect(choices.map((item) => item.getAttribute('data-autoid'))).toEqual([
    'code-CONTAIN',
    'code-EQUAL',
    'code-START_WITH',
  ]);
  expect(group.querySelectorAll('svg[aria-hidden]')).toHaveLength(3);
  await user.tab();
  expect(within(group).getByRole('radio', { name: 'Chứa' })).toHaveFocus();
  await user.keyboard('{ArrowRight}');
  expect(within(group).getByRole('radio', { name: 'Bằng' })).toBeChecked();
  expect(change).toHaveBeenCalledExactlyOnceWith('EQUAL');
});

it('shows one operator to read, and nothing without operators', () => {
  const view = render(<SdOperatorGroup operators={['EQUAL']} autoId="code" />);
  expect(screen.getByText('Bằng').closest('[data-autoid="code"]')).toHaveAttribute('data-single');
  expect(screen.queryByRole('radio')).toBeNull();
  view.rerender(<SdOperatorGroup model="CONTAIN" />);
  expect(screen.getByText('Chứa')).toBeInTheDocument();
  view.rerender(<SdOperatorGroup operators={['CONTAIN', 'EQUAL']} model="EQUAL" readonly />);
  expect(screen.getByText('Bằng')).toBeInTheDocument();
  expect(screen.queryByText('Chứa')).toBeNull();
  view.rerender(<SdOperatorGroup label="Điều kiện" operators={[]} />);
  expect(view.container).toBeEmptyDOMElement();
  view.rerender(<SdOperatorGroup operators={['CONTAIN', 'EQUAL']} readonly />);
  expect(view.container).toBeEmptyDOMElement();
});

it('names the group without a label, and locks every choice', () => {
  render(<SdOperatorGroup operators={['CONTAIN', 'EQUAL']} model="EQUAL" disabled />);
  const group = screen.getByRole('radiogroup', { name: 'Chọn điều kiện' });
  for (const item of within(group).getAllByRole('radio')) expect(item).toBeDisabled();
});
