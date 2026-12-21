// Behaviour adapted from SDCoreJS Angular v19 at 085d4788d (components/query-builder/src/query-builder.component.spec.ts), MIT.
import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Filter } from '@sdcorejs/utils/models';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdQueryBuilder } from './query-builder.component.js';
import type { SdQueryBuilderField, SdQueryBuilderOption } from './query-builder.model.js';

const fields: SdQueryBuilderField[] = [
  { key: 'code', label: 'Code', type: 'string' },
  { key: 'price', label: 'Price', type: 'number' },
  { key: 'cost', label: 'Cost', type: 'number' },
  {
    key: 'status',
    label: 'Status',
    type: 'values',
    values: [
      { value: 'new', display: 'New' },
      { value: 'paid', display: 'Paid' },
    ],
  },
  { key: 'createdAt', label: 'Created', type: 'date' },
];
function setup(option: Partial<SdQueryBuilderOption>) {
  const onValueChange = vi.fn();
  const onFiltersChange = vi.fn();
  const view = render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdQueryBuilder option={{ fields, onValueChange, onFiltersChange, ...option }} />
    </SdCoreProvider>,
  );
  return { onValueChange, onFiltersChange, user: userEvent.setup(), ...view };
}
const add = async (user: ReturnType<typeof userEvent.setup>, item: 'Condition' | 'Group', index = 0) => {
  await user.click(screen.getAllByRole('button', { name: 'Add a condition or group' })[index]!);
  await user.click(await screen.findByRole('menuitem', { name: item }));
};
const lastValue = (spy: ReturnType<typeof vi.fn>) => spy.mock.calls.at(-1)?.[0] as Filter | null;

it('adds a condition from the "+" menu, picks a field and emits the filter once it has a value', async () => {
  const { user, onValueChange, onFiltersChange } = setup({});
  expect(screen.getByText('No conditions yet')).toBeInTheDocument();
  await add(user, 'Condition');
  // A blank condition is not a filter yet.
  expect(lastValue(onValueChange)).toBeNull();
  await user.click(screen.getByRole('combobox', { name: 'Select field' }));
  await user.click(await screen.findByText('Code'));
  const value = await screen.findByRole('textbox', { name: 'Value' });
  await user.type(value, 'A-1');
  await waitFor(() =>
    expect(lastValue(onValueChange)).toEqual({
      operator: 'AND',
      data: [{ field: 'code', operator: 'CONTAIN', data: 'A-1' }],
    }),
  );
  expect(onFiltersChange).toHaveBeenLastCalledWith([{ field: 'code', operator: 'CONTAIN', data: 'A-1' }]);
});

it('seeds nested groups from value, switches AND / OR and keeps its tree when the value comes back', async () => {
  const value = {
    operator: 'AND',
    data: [
      { field: 'code', operator: 'EQUAL', data: 'A-1' },
      {
        operator: 'OR',
        data: [
          { field: 'price', operator: 'GREATER_THAN', data: 5 },
          { field: 'status', operator: 'IN', data: ['paid'] },
        ],
      },
    ],
  } as unknown as Filter;
  function Host() {
    const [current, setCurrent] = useState<Filter | null>(value);
    return (
      <SdCoreProvider configuration={{ language: 'en' }}>
        <SdQueryBuilder option={{ fields, value: current, onValueChange: setCurrent }} />
        <output data-testid="out">{JSON.stringify(current)}</output>
      </SdCoreProvider>
    );
  }
  render(<Host />);
  const user = userEvent.setup();
  const groups = screen.getAllByRole('radiogroup', { name: 'Group' });
  expect(groups).toHaveLength(2);
  await user.click(within(groups[1]!).getByRole('radio', { name: 'AND' }));
  await waitFor(() =>
    expect(screen.getByTestId('out').textContent).toContain('"operator":"AND","data":[{"field":"price"'),
  );
  // An incomplete condition stays on screen although the emitted filter drops it.
  await add(user, 'Condition');
  expect(screen.getAllByRole('combobox', { name: 'Select field' })).toHaveLength(4);
});

it('removes a condition and moves the focus to the next remove button, then to "+"', async () => {
  const { user, onValueChange } = setup({
    filters: [
      { field: 'code', operator: 'EQUAL', data: 'A' },
      { field: 'code', operator: 'EQUAL', data: 'B' },
    ] as Filter[],
  });
  const removes = () => screen.getAllByRole('button', { name: 'Remove condition' });
  await user.click(removes()[0]!);
  expect(lastValue(onValueChange)).toEqual({
    operator: 'AND',
    data: [{ field: 'code', operator: 'EQUAL', data: 'B' }],
  });
  await waitFor(() => expect(removes()[0]).toHaveFocus());
  await user.click(removes()[0]!);
  expect(lastValue(onValueChange)).toBeNull();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Add a condition or group' })).toHaveFocus());
});

it('compares with another field of the same type in "value-or-field" mode', async () => {
  const { user, onValueChange } = setup({
    comparisonMode: 'value-or-field',
    filters: [{ field: 'price', operator: 'GREATER_THAN', data: 1 }] as Filter[],
  });
  await user.click(screen.getByRole('combobox', { name: 'Compare with field' }));
  await user.click(await screen.findByRole('option', { name: 'Compare with field' }));
  const compare = screen.getAllByRole('combobox', { name: 'Select field' })[1]!;
  await user.click(compare);
  // Only Cost: Price itself and fields of other types are left out.
  const list = await waitFor(() => document.getElementById(compare.getAttribute('aria-controls') ?? '')!);
  expect(
    within(list)
      .getAllByRole('option')
      .map((option) => option.textContent),
  ).toEqual(['Cost']);
  await user.click(within(list).getByRole('option', { name: 'Cost' }));
  await waitFor(() =>
    expect(lastValue(onValueChange)).toEqual({
      operator: 'AND',
      data: [{ field: 'price', operator: 'GREATER_THAN', dataType: 'field', data: 'cost' }],
    }),
  );
});

it('shows view mode as SQL-like text and offers no editing when disabled', () => {
  const value = {
    operator: 'AND',
    data: [
      { field: 'code', operator: 'CONTAIN', data: "O'K" },
      {
        field: 'createdAt',
        operator: 'LESS_THAN',
        dataType: 'date-relative',
        data: { amount: 3, direction: 'previous', unit: 'day' },
      },
    ],
  } as unknown as Filter;
  const { container, unmount } = setup({ mode: 'view', value });
  expect(container.querySelector('.sd-query-builder--view')?.textContent).toBe(
    "Code like '%O''K%' and Created < 3 days ago",
  );
  unmount();
  setup({ disabled: true, value });
  for (const button of screen.getAllByRole('button', { name: /Remove condition|Add a condition or group/ }))
    expect(button).toBeDisabled();
});
