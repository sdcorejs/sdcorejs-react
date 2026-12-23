import '@testing-library/jest-dom/vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdTable } from './table.component.js';
import type { SdTableOption } from '../index.js';

type Task = { id: string; team: string; children?: Task[] };
const task = (id: string, team = 'x', children?: Task[]): Task => ({ id, team, children });
const change = vi.fn();
beforeEach(() => change.mockClear());
afterEach(() => vi.restoreAllMocks());
function show(items: Task[], option: Partial<SdTableOption<Task>> = {}) {
  const full = {
    type: 'local',
    rowKey: 'id',
    items: () => items,
    columns: [
      { field: 'id', type: 'string', title: 'Task', sortable: true },
      { field: 'team', type: 'string', title: 'Team' },
    ],
    mobile: { rowLabel: (item: Task) => item.id },
    ...option,
    rowReorder: { enabled: true, onChange: change, ...option.rowReorder },
  } as SdTableOption<Task>;
  return render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdTable option={full} autoId="tasks" />
    </SdCoreProvider>,
  );
}
const keys = () =>
  [...document.querySelectorAll('[data-reorder]')].map((node) => node.getAttribute('data-reorder')!.slice(4));
const handle = (id: string) => screen.getByRole('button', { name: 'Drag to reorder row: ' + id });
const ids = (items: Task[]) => items.map((item) => item.id).join('');

it('moves a row with the keys, tells the result once and keeps the order on the other pages', async () => {
  show([task('a'), task('b'), task('c'), task('d')], { paginate: { pageSize: 3, pages: [3] } });
  await screen.findByText('a');
  const live = screen.getAllByRole('status').at(-1)!;
  act(() => handle('a').focus());
  fireEvent.keyDown(handle('a'), { key: ' ' });
  fireEvent.keyDown(handle('a'), { key: 'ArrowDown' });
  fireEvent.keyDown(handle('a'), { key: 'ArrowDown' });
  expect(keys()).toEqual(['b', 'c', 'a']);
  expect(handle('a')).toHaveFocus();
  expect(live).toHaveTextContent('3');
  expect(change).not.toHaveBeenCalled();
  fireEvent.keyDown(handle('a'), { key: 'Enter' });
  expect(change).toHaveBeenCalledTimes(1);
  const [rows, moved, from, to] = change.mock.calls[0]!;
  expect([ids(rows), moved.id, from, to]).toEqual(['bca', 'a', 0, 2]);
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  expect(keys()).toEqual(['d']);
  fireEvent.click(screen.getByRole('button', { name: 'Previous page' }));
  expect(keys()).toEqual(['b', 'c', 'a']);
});
it('puts the row back with Escape, and has a dead handle for a fixed row', async () => {
  show([task('a'), task('b')], { rowReorder: { disabled: (item, index) => item.id === 'b' && index === 1 } });
  await screen.findByText('a');
  expect(handle('b')).toBeDisabled();
  fireEvent.pointerDown(handle('b'), { button: 0, pointerId: 1 });
  expect(document.querySelector('[data-held]')).toBeNull();
  fireEvent.keyDown(handle('a'), { key: ' ' });
  fireEvent.keyDown(handle('a'), { key: 'ArrowDown' });
  expect(keys()).toEqual(['b', 'a']);
  fireEvent.keyDown(handle('a'), { key: 'Escape' });
  expect(keys()).toEqual(['a', 'b']);
  expect(change).not.toHaveBeenCalled();
});
it('drags with the pointer inside the group of the row', async () => {
  show([task('a', 'x'), task('b', 'y'), task('c', 'x'), task('d', 'y')], { group: { fields: ['team'] } });
  await screen.findByText('a');
  expect(keys()).toEqual(['a', 'c', 'b', 'd']);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const index = [...document.querySelectorAll('[data-reorder]')].indexOf(this);
    return { top: index * 40, height: 40, bottom: index * 40 + 40 } as DOMRect;
  });
  fireEvent.pointerDown(handle('b'), { button: 0, pointerId: 1, clientY: 100 });
  expect(document.querySelector('[data-held]')).toHaveAttribute('data-reorder', 'key:b');
  fireEvent.pointerMove(window, { pointerId: 1, clientY: 5 });
  expect(keys()).toEqual(['a', 'c', 'b', 'd']);
  fireEvent.pointerMove(window, { pointerId: 1, clientY: 159 });
  expect(keys()).toEqual(['a', 'c', 'd', 'b']);
  fireEvent.pointerUp(window, { pointerId: 1, clientY: 159 });
  const [rows, moved, from, to] = change.mock.calls[0]!;
  expect([ids(rows), moved.id, from, to]).toEqual(['acdb', 'b', 2, 3]);
});
it('moves a tree row with everything below it, keeps the selection and wins over the sort', async () => {
  show([task('b'), task('a', 'x', [task('a1')]), task('c')], {
    tree: { loadType: 'static', defaultExpanded: true },
    sort: { enable: true },
    selector: { visible: true },
  });
  await screen.findByText('a1');
  fireEvent.click(screen.getByRole('button', { name: 'Task' }));
  expect(within(screen.getByText('a1').closest('tr')!).queryByRole('button')).toBeNull();
  fireEvent.click(screen.getByRole('checkbox', { name: /a1/ }));
  fireEvent.keyDown(handle('a'), { key: ' ' });
  fireEvent.keyDown(handle('a'), { key: 'ArrowDown' });
  fireEvent.keyDown(handle('a'), { key: ' ' });
  const names = [...document.querySelectorAll('.ant-table-tbody [data-level]')].map(
    (node) => node.querySelector('.sd-table__tree-content')!.textContent,
  );
  expect(names).toEqual(['b', 'a', 'a1', 'c']);
  expect(ids(change.mock.calls[0]![0])).toBe('bac');
  expect(screen.getByRole('checkbox', { name: /a1/ })).toBeChecked();
});
