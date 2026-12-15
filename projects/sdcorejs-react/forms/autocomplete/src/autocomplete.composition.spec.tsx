import type {} from '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SdAutocomplete, type SdAutocompleteRef } from '../index.js';

const rows = [
  { id: 1, name: 'Huế' },
  { id: 0, name: 'Đà Nẵng' },
];
const props = { items: rows, label: 'City', valueField: 'id', displayField: 'name' };
type City = (typeof rows)[number];
const key = { key: 'Enter', code: 'Enter', keyCode: 13 };
const box = () => screen.getByRole('combobox');
const tick = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

afterEach(() => {
  vi.useRealTimers();
});

it('keeps candidate edits local and emits model, change and selection only for distinct choices', () => {
  const events: unknown[] = [];
  const ref = createRef<SdAutocompleteRef<City>>();
  function Example() {
    const [model, set] = useState<string | number | null>(null);
    return (
      <SdAutocomplete
        {...props}
        ref={ref}
        model={model}
        onModelChange={(v) => {
          events.push(['model', v]);
          set(v);
        }}
        onSdChange={(v) => events.push(['change', v])}
        onSdSelection={(v) => events.push(['selection', v.selectedItem])}
      />
    );
  }
  render(<Example />);
  const input = box();
  fireEvent.focus(input);
  fireEvent.compositionStart(input);
  fireEvent.change(input, { target: { value: 'Đ' } });
  expect(input).toHaveValue('Đ');
  expect(ref.current?.filteredItems).toEqual(rows);
  expect(fireEvent.keyDown(input, { ...key, isComposing: true })).toBe(true);
  fireEvent.keyUp(input, key);
  expect(events).toEqual([]);
  expect(ref.current?.formControl.dirty).toBe(false);
  fireEvent.compositionEnd(input, { target: { value: 'Đà' } });
  expect(ref.current?.filteredItems).toEqual([rows[1]]);
  expect(events).toEqual([]);
  fireEvent.keyDown(input, key);
  fireEvent.keyUp(input, key);
  expect(events).toEqual([
    ['model', 0],
    ['change', 0],
    ['selection', rows[1]],
  ]);
  expect(ref.current?.formControl.dirty).toBe(true);
  expect(input).toHaveValue('Đà Nẵng');
  act(() => ref.current?.onSelect(rows[1]!));
  expect(events).toHaveLength(3);
  fireEvent.click(screen.getByRole('button', { name: 'Xóa' }));
  expect(events.slice(3)).toEqual([
    ['model', null],
    ['change', null],
    ['selection', null],
  ]);
});

it.each([
  { ...key, isComposing: true },
  { ...key, keyCode: 229 },
])('ignores a candidate confirmation even without compositionstart (%o)', (event) => {
  const change = vi.fn();
  render(<SdAutocomplete {...props} onModelChange={change} />);
  fireEvent.focus(box());
  expect(fireEvent.keyDown(box(), event)).toBe(true);
  expect(change).not.toHaveBeenCalled();
  expect(box()).toHaveAttribute('aria-expanded', 'true');
});

it('invalidates an older search, retains VALUE and debounces only the completed text', async () => {
  vi.useFakeTimers();
  const ref = createRef<SdAutocompleteRef<City>>();
  let resolve!: (rows: City[]) => void;
  const stale = new Promise<City[]>((done) => {
    resolve = done;
  });
  const load = vi.fn(async ({ type, searchText }: { type: string; searchText?: string }) => {
    if (type === 'VALUE') return rows.slice(0, 1);
    return searchText ? rows.slice(1) : stale;
  });
  render(<SdAutocomplete {...props} items={load} ref={ref} model={1} />);
  const input = box();
  fireEvent.focus(input);
  await tick(500);
  expect(load).toHaveBeenCalledTimes(2);
  fireEvent.compositionStart(input);
  fireEvent.change(input, { target: { value: 'D' } });
  resolve([{ id: 1, name: 'Obsolete' }]);
  await tick(650);
  expect(ref.current?.display).toBe('Huế');
  expect(load).toHaveBeenCalledTimes(2);
  fireEvent.compositionEnd(input, { target: { value: 'Đà' } });
  fireEvent.input(input, { target: { value: 'Đà' } });
  await tick(499);
  expect(load).toHaveBeenCalledTimes(2);
  await tick(1);
  expect(load).toHaveBeenCalledTimes(3);
  expect(load).toHaveBeenLastCalledWith({ type: 'SEARCH', searchText: 'Đà' });
  expect(ref.current?.filteredItems).toEqual(rows.slice(1));
});

it.each(['blur', 'disable', 'replace'])('discards the draft on %s and ignores a late end', (reason) => {
  const change = vi.fn();
  const original = <SdAutocomplete {...props} model={1} onModelChange={change} />;
  const view = render(original);
  const input = box();
  fireEvent.focus(input);
  fireEvent.compositionStart(input);
  fireEvent.change(input, { target: { value: 'D' } });
  if (reason === 'blur') fireEvent.blur(input);
  if (reason === 'disable')
    view.rerender(<SdAutocomplete {...props} model={1} disabled onModelChange={change} />);
  if (reason === 'replace') view.rerender(<SdAutocomplete {...props} model={0} onModelChange={change} />);
  fireEvent.compositionEnd(input, { data: 'Đà' });
  expect(input).toHaveAttribute('aria-expanded', 'false');
  expect(input).toHaveValue(reason === 'replace' ? 'Đà Nẵng' : 'Huế');
  expect(change).not.toHaveBeenCalled();
});
