import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { ConfigProvider } from 'antd';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SdSelect, type SdSelectRef, type SdSelectValue, type SdSearch } from '../index.js';

type Item = { id: number; name: string; locked?: boolean };
const items: Item[] = Array.from({ length: 10000 }, (_, id) => ({
  id,
  name: id === 9999 ? 'Zulu' : id === 2 ? 'Đà Nẵng' : 'Item ' + id,
  locked: id === 1,
}));
const input = () => screen.getByRole('combobox');
function press(key: string, options: { ctrlKey?: boolean; shiftKey?: boolean; isComposing?: boolean } = {}) {
  fireEvent.keyDown(input(), { key, ...options });
  fireEvent.keyUp(input(), { key, ...options });
}
const active = () => document.getElementById(input().getAttribute('aria-activedescendant') ?? '');
function setup(initial: SdSelectValue = null, source: Item[] | SdSearch<Item> = items, required = false) {
  const ref = createRef<SdSelectRef<Item>>();
  const modelChange = vi.fn();
  const change = vi.fn();
  const selection = vi.fn();
  function Form() {
    const [model, set] = useState(initial);
    return (
      <SdSelect<Item>
        ref={ref}
        label="Product"
        items={source}
        model={model}
        multiple={Array.isArray(initial)}
        required={required}
        valueField="id"
        displayField="name"
        disabledField="locked"
        limit={1}
        virtualScroll
        itemSize={40}
        onModelChange={(next) => {
          modelChange(next);
          set(next);
        }}
        onSdChange={change}
        onSdSelection={selection}
      />
    );
  }
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <Form />
    </ConfigProvider>,
  );
  const open = () => act(() => ref.current?.open());
  return { ref, open, modelChange, change, selection };
}

it('walks a bounded window by page, includes disabled rows and selects the end exactly once', () => {
  const { ref, open, modelChange, change, selection } = setup();
  open();
  expect(ref.current?.filteredItems).toHaveLength(10000);
  expect(screen.getByRole('listbox')).toHaveStyle({ height: '240px' });
  press('ArrowDown');
  expect(active()).toHaveTextContent('Item 0');
  press('PageDown');
  expect(active()).toHaveTextContent('Item 10');
  press('ArrowDown');
  expect(active()).toHaveTextContent('Item 11');
  press('PageUp');
  expect(active()).toHaveAttribute('aria-disabled', 'true');
  press('Enter');
  expect(modelChange).not.toHaveBeenCalled();
  press('Home');
  press('ArrowUp');
  expect(active()).toHaveTextContent('Item 0');
  press('End');
  press('ArrowDown');
  expect(active()).toHaveTextContent('Zulu');
  expect(screen.getAllByRole('option').length).toBeLessThan(80);
  press('Enter');
  expect(modelChange).toHaveBeenCalledExactlyOnceWith(9999);
  expect(change).toHaveBeenCalledExactlyOnceWith(9999);
  expect(selection).toHaveBeenCalledExactlyOnceWith({
    multiple: false,
    values: [9999],
    value: 9999,
    selectedItem: items[9999],
    selectedItems: items.slice(-1),
  });
  expect(input()).toHaveAttribute('aria-expanded', 'false');
  expect(ref.current?.display).toBe('Zulu');
});

it('steps a closed single model without opening, echoing a close event or using a disabled value', () => {
  const { ref, modelChange, change, selection } = setup();
  press('End');
  expect(ref.current?.display).toBe('Zulu');
  press('Home');
  press('ArrowRight');
  press('ArrowLeft');
  press('PageDown');
  press('PageUp');
  expect(modelChange.mock.calls.flat()).toEqual([9999, 0, 2, 0, 10, 0]);
  press('d');
  press('a');
  expect(ref.current?.display).toBe('Đà Nẵng');
  press('End', { isComposing: true });
  expect(modelChange).toHaveBeenCalledTimes(7);
  expect(input()).toHaveAttribute('aria-expanded', 'false');
  expect(change).not.toHaveBeenCalled();
  expect(selection).not.toHaveBeenCalled();
});

it('marks an untouched required field on close and leaves the model unchanged', () => {
  const { ref, open, modelChange } = setup(null, items, true);
  open();
  press('End');
  press('Escape');
  expect(ref.current?.formControl.touched).toBe(true);
  expect(input()).toHaveAttribute('aria-invalid', 'true');
  expect(modelChange).not.toHaveBeenCalled();
});

it('preserves 3,000 earlier selections, unknown keys and a disabled choice when toggling the far end', () => {
  const preset = Array.from({ length: 3000 }, (_, id) => id);
  const { open, ref, modelChange, change, selection } = setup([...preset, -1]);
  open();
  press('End');
  fireEvent.click(screen.getByRole('option', { name: 'Zulu' }));
  expect(ref.current?.formControl.value).toEqual([...preset, 9999, -1]);
  expect(active()).toHaveTextContent('Zulu');
  expect(active()).toHaveAttribute('aria-selected', 'true');
  expect(modelChange).toHaveBeenCalledOnce();
  expect(change).not.toHaveBeenCalled();
  press('Escape');
  expect(change).toHaveBeenCalledExactlyOnceWith([...preset, 9999, -1]);
  expect(selection.mock.calls[0]?.[0].selectedItems).toHaveLength(3001);
});

it('toggles all enabled choices without a select-all checkbox and emits nothing for a net reversal', () => {
  const { open, ref, change } = setup([1]);
  open();
  press('Backspace');
  expect(ref.current?.formControl.value).toEqual([1]);
  press('a', { ctrlKey: true });
  expect(ref.current?.selectedItems).toHaveLength(10000);
  expect(screen.getAllByRole('option').length).toBeLessThan(80);
  press('a', { ctrlKey: true });
  expect(ref.current?.formControl.value).toEqual([1]);
  press('Escape');
  expect(change).not.toHaveBeenCalled();
});

it('supports shifted arrows and preserves pinned order until closed', () => {
  const { open, ref, change } = setup([]);
  open();
  press('Home');
  press('ArrowDown', { shiftKey: true });
  expect(ref.current?.formControl.value).toEqual([]);
  press('ArrowDown', { shiftKey: true });
  expect(ref.current?.formControl.value).toEqual([2]);
  fireEvent.click(screen.getByRole('option', { name: 'Item 0' }));
  expect(ref.current?.formControl.value).toEqual([2, 0]);
  expect(change).not.toHaveBeenCalled();
  press('Escape');
  expect(change).toHaveBeenCalledExactlyOnceWith([2, 0]);
});

it.each([
  [false, 'empty'],
  [false, 'error'],
  [true, 'empty'],
  [true, 'error'],
] as const)('retains offscreen labels, multiple=%s and VALUE=%s', async (multiple, outcome) => {
  const model = multiple ? [499, 498] : 498;
  const load: SdSearch<Item> = async (req) => {
    if (req.type === 'SEARCH') return items.slice(0, 500);
    if (outcome === 'error') throw Error('Lookup failed');
    return [];
  };
  const { open, ref, modelChange, change, selection } = setup(model, load);
  await waitFor(() => expect(ref.current?.readState.channels.VALUE.status).toBe(outcome));
  open();
  await waitFor(() => expect(ref.current?.filteredItems).toHaveLength(500), { timeout: 3000 });
  const label = multiple ? 'Item 499, Item 498' : 'Item 498';
  expect(ref.current?.display).toBe(label);
  press('End');
  expect(active()).toHaveAttribute('aria-posinset', '500');
  expect(screen.queryByRole('option', { name: 'Item 498' })).toBeNull();
  expect(ref.current?.display).toBe(label);
  expect(screen.getByTitle(label)).toBeInTheDocument();
  press('Escape');
  expect(ref.current?.display).toBe(label);
  expect(screen.getByTitle(label)).toBeVisible();
  expect(ref.current?.formControl.value).toEqual(model);
  expect(ref.current?.readState.channels.VALUE.status).toBe(outcome);
  expect(modelChange).not.toHaveBeenCalled();
  expect(change).not.toHaveBeenCalled();
  expect(selection).not.toHaveBeenCalled();
});

it('keeps keyboard search and select-all scoped to the current query', () => {
  const { open, modelChange, change } = setup([]);
  open();
  fireEvent.change(input(), { target: { value: 'Z' } });
  expect(active()).toHaveTextContent('Zulu');
  press('a', { ctrlKey: true });
  expect(modelChange).not.toHaveBeenCalled();
  press('Enter');
  expect(modelChange).toHaveBeenCalledExactlyOnceWith([9999]);
  press('Escape');
  expect(change).toHaveBeenCalledExactlyOnceWith([9999]);
});

it('uses trigger typeahead without a search box, and Space chooses the active row', () => {
  const { open, change } = setup(null, [...items.slice(0, 3), { id: 9, name: 'Zulu' }]);
  open();
  press('z');
  expect(active()).toHaveTextContent('Zulu');
  press(' ');
  expect(change).toHaveBeenCalledExactlyOnceWith(9);
});

it('respects RTL, disabled boundaries and modified arrows on a closed field', () => {
  const { modelChange } = setup(0, items.slice(0, 3));
  input().style.direction = 'rtl';
  press('ArrowRight');
  press('ArrowLeft', { ctrlKey: true });
  expect(modelChange).not.toHaveBeenCalled();
  press('ArrowLeft');
  expect(modelChange).toHaveBeenCalledExactlyOnceWith(2);
});
