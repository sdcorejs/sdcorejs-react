import '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { act, fireEvent, render, screen, renderHook, waitFor } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { useSdForm } from '../../models/index.js';
import type { SdTreeItemLazy } from '../../../components/tree/index.js';
import {
  SdTreeSelect,
  normalizeTreeSelectKeys,
  type SdTreeSelectRef,
  type SdTreeSelectProps,
} from '../index.js';
import { mergeTreeKeys } from './tree-select.adapter.js';
type Item = { id: number; meta: { label: string } };
const leaf = (id: number, label: string) => ({ id: String(id), label, data: { id, meta: { label } } });
const roots = [{ ...leaf(0, 'North'), expanded: true, children: [leaf(1, 'River'), leaf(2, 'Locked')] }];
const attrs = { label: 'Office', items: roots, valueField: 'id', displayField: 'meta.label' } as const;
const field = () => screen.getByRole('combobox', { name: /Office/ });
function Example({ model: initial, ...props }: SdTreeSelectProps<Item, number>) {
  const [model, set] = useState(initial);
  return (
    <SdTreeSelect<Item, number>
      {...attrs}
      {...props}
      model={model}
      onModelChange={(v) => {
        set(v);
        props.onModelChange?.(v);
      }}
    />
  );
}
it('normalizes scalar, array and missing keys without aliasing or losing zero', () => {
  const input = [0, 1];
  const output = normalizeTreeSelectKeys(input, true);
  expect(output).toEqual([0, 1]);
  expect(output).not.toBe(input);
  expect(normalizeTreeSelectKeys(input, false)).toEqual([0]);
  expect(normalizeTreeSelectKeys(false, false)).toEqual([false]);
  expect(normalizeTreeSelectKeys(null, true)).toEqual([]);
  expect(normalizeTreeSelectKeys(undefined, false)).toEqual([]);
  expect(
    mergeTreeKeys(['X', 'B', 'x'], ['A', 'b'], ['A', 'a'], (a, b) => a.toLowerCase() === b.toLowerCase()),
  ).toEqual(['X', 'A']);
});
it('applies a single nested label and key once, registers it and clears to null', async () => {
  const { result } = renderHook(() => useSdForm());
  const events: string[] = [];
  const ref = createRef<SdTreeSelectRef<Item, number>>();
  render(
    <Example
      ref={ref}
      name="office"
      form={result.current}
      model={0}
      onModelChange={(v) => events.push('model ' + v)}
      onSdChange={(v) => events.push('change ' + v)}
    />,
  );
  expect(field()).toHaveValue('North');
  expect(result.current.value).toEqual({ office: 0 });
  fireEvent.keyDown(field(), { key: 'Enter' });
  const choice = await screen.findByRole('radio', { name: 'River' });
  fireEvent.click(choice);
  expect(events).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'Áp dụng' }));
  await waitFor(() => expect(field()).toHaveValue('River'));
  expect(events).toEqual(['model 1', 'change 1']);
  expect(ref.current?.formControl).toMatchObject({ dirty: true, touched: true });
  expect(result.current.value).toEqual({ office: 1 });
  fireEvent.click(screen.getByRole('button', { name: 'Xóa lựa chọn' }));
  expect(events).toEqual(['model 1', 'change 1', 'model null', 'change null']);
  expect(result.current.value).toEqual({ office: null });
});
it('preserves hidden keys and excludes disabled descendants when filtering and applying', async () => {
  const send = vi.fn();
  const ref = createRef<SdTreeSelectRef<Item, number>>();
  render(
    <Example
      ref={ref}
      multiple
      model={[77]}
      cascade="descendants"
      disabledNode={(v) => v.id === 2}
      onModelChange={send}
    />,
  );
  act(() => ref.current?.open());
  const boxes = await screen.findAllByRole('checkbox');
  fireEvent.click(boxes[0]!);
  expect(boxes[1]).toHaveAttribute('aria-checked', 'true');
  expect(boxes[2]).toHaveAttribute('aria-disabled', 'true');
  act(() => ref.current?.filter('river'));
  await waitFor(() => expect(screen.queryByText('Locked')).toBeNull());
  act(() => ref.current?.applySelection());
  expect(send).toHaveBeenCalledExactlyOnceWith([77, 0, 1]);
  await waitFor(() => expect(field()).toHaveValue('77, North, River'));
  act(() => ref.current?.clear());
  expect(send).toHaveBeenLastCalledWith([]);
});
it('abandons cancel and an outdated draft when a parent replaces keys', async () => {
  const send = vi.fn();
  const ref = createRef<SdTreeSelectRef<Item, number>>();
  const view = (key: number) => (
    <SdTreeSelect<Item, number> ref={ref} {...attrs} model={key} onSdChange={send} />
  );
  const { rerender } = render(view(0));
  fireEvent.keyDown(field(), { key: ' ' });
  fireEvent.click(await screen.findByRole('radio', { name: 'River' }));
  act(() => ref.current?.cancel());
  await waitFor(() => expect(field()).toHaveValue('North'));
  act(() => ref.current?.open());
  fireEvent.click(await screen.findByRole('radio', { name: 'Locked' }));
  rerender(view(1));
  act(() => ref.current?.applySelection());
  expect(send).not.toHaveBeenCalled();
  await waitFor(() => expect(field()).toHaveValue('River'));
});
it('shows required errors only after touch and guards disabled, readonly and static modes', () => {
  const ref = createRef<SdTreeSelectRef<Item, number>>();
  const send = vi.fn();
  const props = { ...attrs, ref, onSdChange: send };
  const { rerender } = render(<SdTreeSelect<Item, number> {...props} required />);
  expect(screen.queryByRole('alert')).toBeNull();
  fireEvent.blur(field());
  expect(field()).toHaveAttribute('aria-invalid', 'true');
  expect(field()).toHaveAttribute('aria-describedby', screen.getByRole('alert').id);
  rerender(<SdTreeSelect<Item, number> {...props} model={1} readonly />);
  act(() => {
    ref.current?.open();
    ref.current?.clear();
  });
  expect(screen.queryByRole('dialog')).toBeNull();
  rerender(<SdTreeSelect<Item, number> {...props} model={1} disabled />);
  expect(field()).toBeDisabled();
  rerender(
    <SdTreeSelect<Item, number>
      {...props}
      model={1}
      viewed
      displayWith={(v) => v.meta.label.toUpperCase()}
    />,
  );
  expect(screen.getByText('RIVER')).toBeVisible();
  expect(send).not.toHaveBeenCalled();
});
it('reports root and lazy failures, retries, resolves labels and keeps a missing initial key', async () => {
  const failure = new Error('temporarily unavailable');
  const root = leaf(0, 'North');
  const child = leaf(1, 'River');
  const items = vi
    .fn<() => Promise<SdTreeItemLazy<Item>[]>>()
    .mockRejectedValueOnce(failure)
    .mockResolvedValue([{ ...root, hasChildren: true }]);
  const loader = vi
    .fn<() => Promise<SdTreeItemLazy<Item>[]>>()
    .mockRejectedValueOnce(failure)
    .mockResolvedValue([{ ...child, hasChildren: false }]);
  const ref = createRef<SdTreeSelectRef<Item, number>>();
  const error = vi.fn();
  const change = vi.fn();
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <Example
        ref={ref}
        items={items}
        tree={{ loadType: 'lazy', onExpandChildren: loader }}
        model={[1, 77]}
        multiple
        onLoadError={error}
        onModelChange={change}
        keySelector={(item) => item.id}
        renderNode={({ node, toggle }) => (
          <button type="button" onClick={toggle}>
            {node.label}
          </button>
        )}
      />
    </SdCoreProvider>,
  );
  await waitFor(() => expect(error).toHaveBeenCalledWith({ error: failure }));
  act(() => ref.current?.retry());
  act(() => ref.current?.open());
  fireEvent.click(await screen.findByRole('button', { name: 'North' }));
  const retry = await screen.findByLabelText('Retry loading tree item');
  expect(screen.getByRole('checkbox')).toHaveAttribute('aria-checked', 'false');
  expect(error).toHaveBeenLastCalledWith({ item: root.data, error: failure });
  fireEvent.click(retry);
  await screen.findByText('River');
  const inputs = screen.getAllByRole('checkbox');
  expect(inputs[1]).toHaveAttribute('aria-checked', 'true');
  fireEvent.click(inputs[0]!);
  act(() => ref.current?.applySelection());
  expect(change).toHaveBeenCalledExactlyOnceWith([77, 0, 1]);
  await waitFor(() => expect(field()).toHaveValue('77, North, River'));
  expect(items).toHaveBeenCalledTimes(2);
  expect(loader).toHaveBeenCalledTimes(2);
});
it('opens under the field, counts pending choices and shows applied ones as chips', async () => {
  const { container } = render(<Example multiple model={[0, 1, 2]} />);
  const chips = () =>
    Array.from(container.querySelectorAll('.sd-tree-select__chip'), (chip) => chip.textContent);
  expect(chips()).toEqual(['North', 'River', '+1']);
  fireEvent.click(field());
  const panel = await screen.findByRole('dialog');
  // It stays inside the field, so focus moving into it does not count as leaving.
  expect(field().closest('.sd-tree-select, .sd-input')).toContainElement(panel);
  await waitFor(() => expect(panel).toHaveTextContent('3/3'));
  fireEvent.click(screen.getByRole('checkbox', { name: /River/ }));
  await waitFor(() => expect(panel).toHaveTextContent('2/3'));
  expect(chips()).toEqual(['North', 'River', '+1']);
  fireEvent.click(screen.getByRole('button', { name: 'Áp dụng' }));
  expect(chips()).toEqual(['North', 'Locked']);
  expect(screen.queryByRole('dialog')).toBeNull();
});
