import '@testing-library/jest-dom/vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdQueryBar, type SdQueryBarRef } from './query-bar.component.js';
import type { SdQueryBarOption, SdQueryField } from './query-bar.model.js';
import { queryChipValueText } from './query-bar-chip-text.js';

const fields: SdQueryField[] = [
  { key: 'name', label: 'Name', type: 'string' },
  {
    key: 'status',
    label: 'Status',
    type: 'values',
    option: {
      items: [
        { id: 'new', name: 'New' },
        { id: 'paid', name: 'Paid' },
      ],
      valueField: 'id',
      displayField: 'name',
    },
  },
  { key: 'qty', label: 'Quantity', type: 'number' },
];
function setup(option: Partial<SdQueryBarOption>) {
  const onQueryChange = vi.fn();
  const onApply = vi.fn();
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdQueryBar option={{ fields, onQueryChange, onApply, ...option }} />
    </SdCoreProvider>,
  );
  return { onQueryChange, onApply, user: userEvent.setup() };
}
const box = () => screen.getByRole('combobox');
afterEach(() => localStorage.clear());

it('picks a field from the list, edits it in a popover and applies on Search', async () => {
  const { user, onQueryChange, onApply } = setup({});
  await user.click(box());
  expect(screen.getByRole('listbox')).toBeInTheDocument();
  await user.type(box(), 'quan');
  expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Quantity']);
  await user.keyboard('{ArrowDown}{Enter}');
  const dialog = await screen.findByRole('dialog', { name: 'Filter by Quantity' });
  await user.type(within(dialog).getByRole('textbox'), '5');
  await user.click(within(dialog).getByRole('button', { name: 'Apply' }));
  await waitFor(() =>
    expect(onQueryChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ filters: [{ field: 'qty', operator: 'EQUAL', data: 5 }] }),
    ),
  );
  // applyOn defaults to 'search': the edit waits for Search.
  expect(onApply).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Search' }));
  expect(onApply).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ filters: [{ field: 'qty', operator: 'EQUAL', data: 5 }] }),
  );
});

it('removes the last chip with Backspace in two steps and applies at once with applyOn "commit"', async () => {
  const { user, onApply } = setup({
    applyOn: 'commit',
    filters: [{ field: 'status', operator: 'IN', data: ['paid'] }] as never,
  });
  expect(await screen.findByText('Paid')).toBeInTheDocument();
  await user.click(box());
  await user.keyboard('{Backspace}');
  expect(onApply).not.toHaveBeenCalled();
  await user.keyboard('{Backspace}');
  await waitFor(() => expect(onApply).toHaveBeenLastCalledWith(expect.objectContaining({ filters: [] })));
  expect(screen.queryByText('Paid')).toBeNull();
});

it('keeps a required chip on Clear filters and blocks Search until it has a value', async () => {
  const { user, onApply, onQueryChange } = setup({
    fields: [...fields, { key: 'region', label: 'Region', type: 'string', required: true }],
    filters: [{ field: 'name', operator: 'CONTAIN', data: 'desk' }] as never,
  });
  // A required field always has its chip, with no remove button.
  const chip = screen
    .getAllByRole('button')
    .find((button) => button.getAttribute('aria-required') === 'true');
  expect(chip).toHaveAttribute('aria-invalid', 'true');
  expect(chip).toHaveTextContent('Region');
  expect(screen.queryByRole('button', { name: 'Remove Region filter' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Search' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Clear filters' }));
  // The other chips go and the required one stays; with applyOn 'search' the clear waits for a Region value.
  expect(onQueryChange).toHaveBeenLastCalledWith(
    expect.objectContaining({ filters: [expect.objectContaining({ field: 'region' })] }),
  );
  expect(onApply).not.toHaveBeenCalled();
  expect(screen.queryByText('desk')).toBeNull();
});

it('applies a saved filter from the Search menu', async () => {
  localStorage.setItem(
    'sd-query-bar:savedFilters:orders',
    JSON.stringify([
      {
        id: '1',
        name: 'Paid orders',
        query: { filters: [{ field: 'status', operator: 'IN', data: ['paid'] }], logic: 'AND' },
      },
    ]),
  );
  const { user, onApply } = setup({ showSavedFilters: true, savedFiltersKey: 'orders' });
  screen.getByRole('button', { name: 'Search' }).focus();
  await user.keyboard('{ArrowDown}');
  await user.click(await screen.findByRole('menuitem', { name: 'Paid orders' }));
  await waitFor(() =>
    expect(onApply).toHaveBeenLastCalledWith(
      expect.objectContaining({ filters: [{ field: 'status', operator: 'IN', data: ['paid'] }] }),
    ),
  );
});

it('starts another chip of a field and tells the required fields from outside', async () => {
  const ref = createRef<SdQueryBarRef>();
  const onApply = vi.fn();
  const required = { ...fields[0]!, required: true };
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdQueryBar
        ref={ref}
        option={{
          fields: [required, ...fields.slice(1)],
          filters: [{ field: 'qty', operator: 'EQUAL', data: 1 }],
          search: 'blue',
          showSearch: true,
          onApply,
        }}
      />
    </SdCoreProvider>,
  );
  expect(ref.current!.invalidFields()).toEqual([required]);
  act(() => ref.current!.addFilter(fields[2]!));
  const dialog = await screen.findByRole('dialog', { name: 'Filter by Quantity' });
  const user = userEvent.setup();
  await user.type(within(dialog).getByRole('textbox'), '5');
  await user.click(within(dialog).getByRole('button', { name: 'Apply' }));
  const quantities = () =>
    ref.current!.query.filters.filter((filter) => 'field' in filter && filter.field === 'qty');
  await waitFor(() => expect(quantities()).toMatchObject([{ data: 1 }, { data: 5 }]));
  act(() => ref.current!.clearAll());
  expect(quantities()).toEqual([]);
  expect(ref.current!.query.search).toBe('blue');
  expect(onApply).not.toHaveBeenCalled();
});

it('says in an empty chip what it means', () => {
  setup({
    fields: [
      { ...fields[0]!, pinned: true },
      { ...fields[2]!, required: true },
    ],
  });
  expect(screen.getByRole('button', { name: /^Name/ })).toHaveTextContent('All');
  expect(screen.getByRole('button', { name: /^Quantity/ })).toHaveTextContent('Select value');
});

it('writes chip values as Angular does', () => {
  const t = (key: string, args?: Record<string, unknown>) =>
    key.endsWith('more') ? `+${String(args?.['count'])}` : key;
  const ctx = {
    t,
    toFormat: () => '01/10/2026',
    labels: new Map([
      [
        'status',
        new Map([
          ['new', 'New'],
          ['paid', 'Paid'],
        ]),
      ],
    ]),
  };
  expect(
    queryChipValueText(
      { field: 'status', operator: 'IN', data: ['new', 'paid'] } as never,
      fields[1]!,
      ctx as never,
    ),
  ).toBe('New +1');
  expect(
    queryChipValueText({ field: 'status', operator: 'IN', data: ['new', 'paid'] } as never, fields[1]!, {
      ...ctx,
      separateCount: true,
    } as never),
  ).toBe('New');
  expect(
    queryChipValueText(
      { field: 'qty', operator: 'BETWEEN', data: { from: 1, to: 5 } } as never,
      fields[2]!,
      ctx as never,
    ),
  ).toContain('1');
});

it.each([
  ['vi', '12,5', 12.5, '12,5'],
  ['vi', '12.5', 12.5, '12,5'],
  ['vi', '1.234,56789', 1234.56789, '1.234,56789'],
  ['en', '12,5', 12.5, '12.5'],
  ['en', '1,234.5', 1234.5, '1,234.5'],
] as const)(
  'reads a number on the chip in both ways of writing it (%s, %s)',
  async (language, text, data, shown) => {
    const onQueryChange = vi.fn();
    render(
      <SdCoreProvider configuration={{ language }}>
        <SdQueryBar option={{ fields, mode: 'inline', onQueryChange }} />
      </SdCoreProvider>,
    );
    const user = userEvent.setup();
    await user.click(box());
    await user.type(box(), 'quan');
    await user.keyboard('{ArrowDown}{Enter}');
    await user.type(screen.getByRole('textbox', { name: 'Quantity' }), text + '{Enter}');
    const query = expect.objectContaining({
      filters: [{ field: 'qty', operator: 'EQUAL', data }],
    }) as unknown;
    expect(onQueryChange).toHaveBeenLastCalledWith(query);
    // Opening the chip and leaving it again keeps every decimal.
    await user.click(screen.getByText('Quantity'));
    expect(screen.getByRole('textbox', { name: 'Quantity' })).toHaveValue(shown);
    await user.keyboard('{Enter}');
    expect(onQueryChange).toHaveBeenLastCalledWith(query);
  },
);

it('keeps the chip open and marks it while its text is not a number', async () => {
  const { user, onQueryChange } = setup({ mode: 'inline' });
  await user.click(box());
  await user.type(box(), 'quan');
  await user.keyboard('{ArrowDown}{Enter}');
  const input = screen.getByRole('textbox', { name: 'Quantity' });
  await user.type(input, '12 kg{Enter}');
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(onQueryChange).not.toHaveBeenCalled();
});
