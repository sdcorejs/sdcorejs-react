import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { ConfigProvider } from 'antd';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { SdAutocomplete } from '../../autocomplete/index.js';
import { SdSelect, type SdSearch, type SdSelectRef } from '../index.js';

const cities = [
  { id: 0, name: 'Huế' },
  { id: 1, name: 'Hà Nội' },
];
const defaults = {
  viewed: 'inline',
  label: 'City',
  valueField: 'id',
  displayField: 'name',
  items: cities,
} as const;
const edit = () => screen.getByRole('button', { name: /Chỉnh sửa City/ });
async function escape() {
  // Include the legacy key code sent by Chromium to Ant's list, absent in user-event.
  fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape', keyCode: 27, which: 27 });
  await waitFor(() => expect(edit()).toHaveFocus());
}
const modes = ['select', 'autocomplete'] as const;

it.each(modes)('%s exposes the committed value and returns focus on choose and clear', async (mode) => {
  const user = userEvent.setup();
  const change = vi.fn();
  function Example() {
    const [model, set] = useState<string | number | null>(0);
    const common = { ...defaults, model, onSdChange: change };
    return mode === 'select' ? (
      <SdSelect
        {...common}
        onModelChange={(v) => {
          if (v === null || typeof v === 'number') set(v);
        }}
      />
    ) : (
      <SdAutocomplete {...common} onModelChange={set} />
    );
  }
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <Example />
      <button>Outside</button>
    </ConfigProvider>,
  );
  await user.tab();
  expect(edit()).toHaveFocus();
  expect(edit()).toHaveAccessibleDescription('Huế');
  expect(screen.queryByRole('combobox')).toBeNull();
  await user.keyboard('{Enter}');
  const input = screen.getByRole('combobox');
  expect(input).toHaveFocus();
  expect(edit()).toHaveAttribute('aria-expanded', 'true');
  expect(edit()).toHaveAccessibleDescription('Huế');
  await user.click(await screen.findByRole('option', { name: 'Hà Nội' }));
  expect(change).toHaveBeenCalledExactlyOnceWith(1);
  expect(edit()).toHaveFocus();
  expect(edit()).toHaveAccessibleDescription('Hà Nội');
  await user.click(screen.getByRole('button', { name: 'Xóa' }));
  expect(change.mock.calls.flat()).toEqual([1, null]);
  expect(edit()).toHaveFocus();
  expect(edit()).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('button', { name: 'Xóa' })).toBeNull();
  await user.keyboard(' ');
  expect(screen.getByRole('combobox')).toHaveFocus();
  await escape();
  await user.click(edit());
  await user.click(screen.getByRole('button', { name: 'Outside' }));
  expect(screen.getByRole('button', { name: 'Outside' })).toHaveFocus();
  expect(change).toHaveBeenCalledTimes(2);
});

it.each(modes)('%s respects clear policy and renders inactive inline values statically', (mode) => {
  function Field(props: { readonly?: boolean; disabled?: boolean; clearable?: boolean; required?: boolean }) {
    return mode === 'select' ? (
      <SdSelect {...defaults} model={0} {...props} />
    ) : (
      <SdAutocomplete {...defaults} model={0} {...props} />
    );
  }
  const { rerender } = render(<Field required />);
  expect(edit()).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Xóa' })).toBeNull();
  rerender(<Field clearable={false} />);
  expect(screen.queryByRole('button', { name: 'Xóa' })).toBeNull();
  for (const props of [{ disabled: true }, { readonly: true }]) {
    rerender(<Field {...props} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('combobox', { hidden: true })).toBeNull();
    expect(screen.getByText('Huế')).toBeVisible();
  }
});

it('keeps inline view links outside the trigger and supplies remote rows in model order', async () => {
  const ref = createRef<SdSelectRef<(typeof cities)[number]>>();
  const load: SdSearch<(typeof cities)[number]> = async ({ type }) => (type === 'SEARCH' ? cities : []);
  const change = vi.fn();
  const { rerender } = render(
    <SdSelect
      {...defaults}
      ref={ref}
      items={load}
      multiple
      model={[1, 0]}
      hyperlink="/fallback"
      onModelChange={change}
      renderView={(_, text, selected) => (
        <a href="/details">
          {text} ({selected.length})
        </a>
      )}
    />,
  );
  await waitFor(() => expect(ref.current?.readState.channels.VALUE.status).toBe('empty'));
  expect(screen.getByRole('link')).toHaveAttribute('href', '/details');
  expect(edit()).not.toContainElement(screen.getByRole('link'));
  act(() => ref.current?.enterInlineEdit());
  const link = await screen.findByRole('link', { name: 'Hà Nội, Huế (2)' }, { timeout: 3000 });
  expect(link).toBeVisible();
  await escape();
  expect(link).toHaveTextContent('Hà Nội, Huế (2)');
  expect(change).not.toHaveBeenCalled();
  rerender(<SdSelect {...defaults} model={0} hyperlink="/details" />);
  expect(screen.getByRole('link', { name: 'Huế' })).toHaveAttribute('href', '/details');
  rerender(<SdSelect {...defaults} model={0} hyperlink="javascript:void(0)" />);
  expect(screen.queryByRole('link')).toBeNull();
});
