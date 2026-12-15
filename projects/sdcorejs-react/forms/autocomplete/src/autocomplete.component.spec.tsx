import { waitFor } from '@testing-library/react';
import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { SdAutocomplete, type SdAutocompleteRef } from '../index.js';

describe('SdAutocomplete', () => {
  it('keeps a query separate from selection, filters nested text and clears a zero key', async () => {
    const rows = [
      { id: 0, detail: { city: 'Paris' } },
      { id: 1, detail: { city: 'Tokyo' } },
    ];
    const selection = vi.fn();
    const change = vi.fn();
    function Example() {
      const [value, setValue] = useState<string | number | null>(null);
      return (
        <SdAutocomplete
          label="City"
          items={rows}
          valueField="id"
          displayField="detail.city"
          model={value}
          onModelChange={setValue}
          onSdChange={change}
          onSdSelection={selection}
        />
      );
    }
    render(<Example />);
    const user = userEvent.setup();
    const editor = screen.getByRole('combobox', { name: 'City' });
    await user.type(editor, 'PAR');
    await waitFor(() => expect(screen.getByRole('listbox')).toHaveAccessibleName('City'));
    expect(change).not.toHaveBeenCalled();
    expect(screen.queryByText('Tokyo')).toBeNull();
    await user.click(await screen.findByText('Paris'));
    expect(change).toHaveBeenCalledExactlyOnceWith(0);
    expect(selection).toHaveBeenCalledWith({
      value: 0,
      values: [0],
      selectedItem: rows[0],
      selectedItems: [rows[0]],
    });
    await user.click(screen.getByRole('button', { name: 'Xóa' }));
    expect(selection).toHaveBeenLastCalledWith({
      value: null,
      values: [null],
      selectedItem: null,
      selectedItems: [],
    });
  });
  it('restores the committed label on blur, supports add, and guards disabled selection', async () => {
    const change = vi.fn();
    const add = vi.fn();
    const ref = createRef<SdAutocompleteRef<string>>();
    const props = {
      label: 'Fruit',
      ref,
      items: ['Apple', 'Pear'],
      model: 'Pear',
      onModelChange: change,
      addable: true,
      onSdAdd: add,
    };
    const view = render(<SdAutocomplete {...props} />);
    const editor = screen.getByRole('combobox');
    fireEvent.focus(editor);
    fireEvent.change(editor, { target: { value: 'unmatched' } });
    fireEvent.blur(editor);
    expect(editor).toHaveValue('Pear');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm mới' }));
    expect(add).toHaveBeenCalledOnce();
    view.rerender(<SdAutocomplete {...props} disabled />);
    ref.current?.onSelect('Apple');
    expect(change).not.toHaveBeenCalled();
  });
});

it('lets Tab leave an active suggestion without selecting or blocking the native focus move', () => {
  const change = vi.fn();
  render(<SdAutocomplete label="City" items={['Hà Nội', 'Huế']} model="Hà Nội" onModelChange={change} />);
  const input = screen.getByRole('combobox');
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: 'Huế' } });
  const allowTab = fireEvent.keyDown(input, { key: 'Tab', keyCode: 9, which: 9 });
  fireEvent.blur(input);
  expect(change).not.toHaveBeenCalled();
  expect(allowTab).toBe(true);
  expect(input).toHaveValue('Hà Nội');
});
