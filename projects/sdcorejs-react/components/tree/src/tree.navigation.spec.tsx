import '@testing-library/jest-dom/vitest';
import { createRef, StrictMode, useState } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import {
  SdTree,
  type SdTreeItemLazy,
  type SdTreeItemStatic,
  type SdTreeProps,
  type SdTreeRef,
} from '../index.js';

const item = (id: string, children?: SdTreeItemStatic<string>[]): SdTreeItemStatic<string> => ({
  id,
  label: 'Item ' + id,
  data: id,
  children,
});
const roots = [item('a', [item('a1', [item('a11')]), item('a2')]), item('b')];
const row = (id: string) => screen.getByRole('treeitem', { name: 'Item ' + id });
const names = () => screen.queryAllByRole('treeitem').map((node) => node.dataset.treeNode);
const toggle = (id: string) =>
  within(row(id)).getByRole('button', { name: /^(Expand|Collapse|Retry loading) tree item$/ });
const settle = () => act(async () => vi.advanceTimersByTimeAsync(0));

function show(props: SdTreeProps<string>) {
  const ref = createRef<SdTreeRef>();
  const ui = (next: SdTreeProps<string>) => (
    <StrictMode>
      <SdCoreProvider configuration={{ language: 'en' }}>
        <SdTree {...next} ref={ref} />
      </SdCoreProvider>
    </StrictMode>
  );
  const view = render(ui(props));
  return { ref, update: (next: SdTreeProps<string>) => view.rerender(ui(next)) };
}
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('keyboard and navigation', () => {
  it('moves one tab stop with the arrows, Home and End, and opens and closes branches', () => {
    show({ items: roots });
    expect(row('a')).toHaveAttribute('tabindex', '0');
    act(() => row('a').focus());
    fireEvent.keyDown(row('a'), { key: 'ArrowRight' });
    expect(names()).toEqual(['a', 'a1', 'a2', 'b']);
    fireEvent.keyDown(row('a'), { key: 'ArrowRight' });
    expect(row('a1')).toHaveFocus();
    expect(screen.getAllByRole('treeitem').filter((node) => node.tabIndex === 0)).toEqual([row('a1')]);
    fireEvent.keyDown(row('a1'), { key: 'End' });
    expect(row('b')).toHaveFocus();
    fireEvent.keyDown(row('b'), { key: 'ArrowUp' });
    fireEvent.keyDown(row('a2'), { key: 'ArrowLeft' });
    expect(row('a')).toHaveFocus();
    fireEvent.keyDown(row('a'), { key: 'ArrowLeft' });
    expect(names()).toEqual(['a', 'b']);
    expect(row('a')).toHaveAttribute('aria-expanded', 'false');
    expect(row('b')).not.toHaveAttribute('aria-expanded');
    expect(row('b')).not.toHaveAttribute('aria-selected');
  });
  it('selects with a press on the row, Enter and Space, but not from a control of the application', () => {
    const select = vi.fn();
    show({
      items: roots,
      selector: { visible: true },
      onSelectedItemsChange: select,
      itemTemplate: ({ node }) => (
        <>
          {node.label}
          <button>Open {node.id}</button>
        </>
      ),
    });
    fireEvent.click(screen.getByText('Open a'));
    expect(select).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Item b'));
    fireEvent.keyDown(screen.getAllByRole('treeitem')[0]!, { key: ' ' });
    expect(select.mock.calls).toEqual([[['b']], [['a', 'b']]]);
    fireEvent.keyDown(screen.getAllByRole('treeitem')[0]!, { key: 'Enter' });
    expect(select).toHaveBeenLastCalledWith(['b']);
  });
  it('opens items in navigation mode and keeps the selection apart', () => {
    const active = vi.fn();
    const id = vi.fn();
    const option = vi.fn();
    show({
      option: {
        items: roots,
        navigation: true,
        selector: { visible: true },
        commands: [{ key: 'x', title: 'Rename', click: vi.fn() }],
        onActivate: option,
      },
      onActiveChange: active,
      onActiveIdChange: id,
    });
    fireEvent.click(toggle('a'));
    fireEvent.click(within(row('b')).getByRole('checkbox'));
    fireEvent.click(within(row('b')).getByRole('button', { name: 'Actions for Item b' }));
    expect(active).not.toHaveBeenCalled();
    expect(row('b')).toHaveAttribute('aria-checked', 'true');
    expect(row('b')).toHaveAttribute('aria-selected', 'false');
    fireEvent.click(screen.getByText('Item a1'));
    expect(active).toHaveBeenLastCalledWith({ item: 'a1', node: expect.objectContaining({ id: 'a1' }) });
    expect(row('a1')).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(row('a1'), { key: 'Enter' });
    expect(active).toHaveBeenCalledTimes(2);
    expect(option).toHaveBeenCalledTimes(2);
    expect(id.mock.calls).toEqual([['a1']]);
    fireEvent.keyDown(row('a1'), { key: ' ' });
    expect(active).toHaveBeenCalledTimes(2);
    expect(row('a1')).toHaveAttribute('aria-checked', 'true');
  });
  it('opens the menu of a row from the keyboard and gives the focus back to the row', () => {
    const rename = vi.fn();
    show({
      items: [item('a'), item('b')],
      navigation: true,
      autoId: 'files',
      commands: [
        { key: 'rename', title: (id: string) => 'Rename ' + id, icon: 'edit', click: rename },
        { key: 'remove', title: 'Delete', disabled: true, click: vi.fn() },
        { key: 'secret', title: 'Secret', hidden: true, click: vi.fn() },
      ].map((command) => ({ ...command, hidden: (id: string) => id === 'b' || !!command.hidden })),
    });
    expect(within(row('b')).queryByRole('button')).toBeNull();
    act(() => row('a').focus());
    fireEvent.keyDown(row('a'), { key: 'F10' });
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.keyDown(row('a'), { key: 'F10', shiftKey: true });
    expect(screen.getAllByRole('menuitem').map((node) => node.textContent)).toEqual(['Rename a', 'Delete']);
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeDisabled();
    expect(screen.getByRole('menuitem', { name: 'Rename a' })).toHaveAttribute(
      'data-autoid',
      'components-tree-files-command-a-rename',
    );
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(row('a')).toHaveFocus();
    fireEvent.keyDown(row('a'), { key: 'ContextMenu' });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Rename a' }));
    expect(rename).toHaveBeenCalledExactlyOnceWith('a');
    expect(row('a')).toHaveFocus();
  });
});

describe('finding an item', () => {
  const lazy = (id: string, hasChildren = true): SdTreeItemLazy<string> => ({
    id,
    label: 'Item ' + id,
    data: id,
    hasChildren,
  });
  const children: Record<string, SdTreeItemLazy<string>[]> = {
    r: [lazy('m'), lazy('n', false)],
    m: [lazy('x', false)],
  };
  const top = [lazy('r')];

  it('opens the parents of a static item and refuses an unknown one', async () => {
    const { ref } = show({ items: roots });
    let done: Promise<boolean>[] = [];
    act(() => {
      done = [ref.current!.reveal('a11')];
    });
    await settle();
    expect(await done[0]).toBe(true);
    expect(names()).toEqual(['a', 'a1', 'a11', 'a2', 'b']);
    expect(row('a11')).toHaveAttribute('tabindex', '0');
    expect(document.body).toHaveFocus();
    act(() => {
      done = [ref.current!.reveal('nowhere'), ref.current!.expand('b'), ref.current!.expand('nowhere')];
    });
    await settle();
    expect(await Promise.all(done)).toEqual([false, false, false]);
    act(() => ref.current!.collapse('a'));
    expect(names()).toEqual(['a', 'b']);
    act(() => void expect(ref.current!.focusNode('a11')).toBe(false));
    act(() => void expect(ref.current!.focusNode('b')).toBe(true));
    expect(row('b')).toHaveFocus();
  });
  it('asks for the path of a lazy item and reads each parent once', async () => {
    const read = vi.fn(async ({ id }: SdTreeItemLazy<string>) => children[id] ?? []);
    const path = vi.fn(async () => ['r', 'm']);
    const { ref } = show({
      items: top,
      tree: { loadType: 'lazy', onExpandChildren: read, onResolvePath: path },
    });
    let done: Promise<boolean> | undefined;
    act(() => {
      done = ref.current!.reveal('x');
    });
    await settle();
    expect(await done).toBe(true);
    expect(names()).toEqual(['r', 'm', 'x', 'n']);
    expect(read.mock.calls.map(([node]) => node.id)).toEqual(['r', 'm']);
    act(() => {
      done = ref.current!.reveal('n');
    });
    await settle();
    expect(await done).toBe(true);
    expect(path).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledTimes(2);
  });
  it('follows activeId from outside, also when the items come later, and not after a press', async () => {
    let answer!: (items: SdTreeItemStatic<string>[]) => void;
    const items = () =>
      new Promise<SdTreeItemStatic<string>[]>((resolve) => {
        answer = resolve;
      });
    const props = { items, navigation: true, onExpandChange: vi.fn() };
    const { update } = show({ ...props, activeId: 'a11' });
    await settle();
    await act(async () => answer(roots));
    await settle();
    expect(names()).toEqual(['a', 'a1', 'a11', 'a2', 'b']);
    expect(row('a11')).toHaveAttribute('aria-selected', 'true');
    expect(props.onExpandChange).toHaveBeenCalledTimes(2);
    fireEvent.click(toggle('a'));
    fireEvent.click(screen.getByText('Item b'));
    update({ ...props, activeId: 'b' });
    await settle();
    expect(names()).toEqual(['a', 'b']);
    update({ ...props, activeId: 'a2' });
    await settle();
    expect(names()).toContain('a2');
  });
  it('gives up when another item is opened first', async () => {
    let answer!: (items: SdTreeItemLazy<string>[]) => void;
    const signals: AbortSignal[] = [];
    const { ref } = show({
      items: [lazy('r'), lazy('s', false)],
      navigation: true,
      tree: {
        loadType: 'lazy',
        onExpandChildren: () =>
          new Promise((resolve) => {
            answer = resolve;
          }),
        onResolvePath: async (_, signal) => {
          signals.push(signal);
          return ['r'];
        },
      },
    });
    let done: Promise<boolean> | undefined;
    act(() => {
      done = ref.current!.reveal('m');
    });
    await settle();
    fireEvent.click(screen.getByText('Item s'));
    expect(signals[0]!.aborted).toBe(true);
    await act(async () => answer(children.r!));
    expect(await done).toBe(false);
    expect(names()).toEqual(['r', 's']);
  });
  it('reads the children of one item again and keeps it open', async () => {
    let call = 0;
    const read = vi.fn(async () => {
      if (++call === 2) throw new Error('offline');
      return [lazy('v' + call, false)];
    });
    const onLoadError = vi.fn();
    const { ref } = show({
      items: top,
      tree: { loadType: 'lazy', onExpandChildren: read },
      onLoadError,
    });
    fireEvent.click(toggle('r'));
    await settle();
    expect(names()).toEqual(['r', 'v1']);
    act(() => void ref.current!.reloadNode('r'));
    await settle();
    expect(onLoadError).toHaveBeenCalledTimes(1);
    expect(names()).toEqual(['r', 'v1']);
    fireEvent.click(screen.getByRole('button', { name: 'Retry loading tree item' }));
    await settle();
    expect(names()).toEqual(['r', 'v3']);
  });
  it('keeps every id of a controlled expandedIds while it opens several levels', async () => {
    const seen: (readonly string[])[] = [];
    const ref = createRef<SdTreeRef>();
    function Controlled() {
      const [ids, setIds] = useState<readonly string[]>(['b']);
      return (
        <SdTree
          ref={ref}
          items={roots}
          expandedIds={ids}
          onExpandedIdsChange={(next) => {
            seen.push(next);
            setIds(next);
          }}
        />
      );
    }
    render(<Controlled />);
    act(() => void ref.current!.reveal('a11'));
    await settle();
    expect(seen).toEqual([
      ['b', 'a'],
      ['b', 'a', 'a1'],
    ]);
  });
});

describe('search on the server', () => {
  const lazy = (id: string, hasChildren?: boolean): SdTreeItemLazy<string> => ({
    id,
    label: 'Item ' + id,
    data: id,
    hasChildren,
  });
  const paths = [
    { path: [lazy('r'), lazy('m'), lazy('Đông')] },
    { path: [lazy('r'), lazy('m'), lazy('dong 2')] },
  ];
  function lazyTree(onSearch: (text: string, signal: AbortSignal) => Promise<typeof paths>) {
    const onSelectedItemsChange = vi.fn();
    const onSearchPendingChange = vi.fn();
    const onLoadError = vi.fn();
    const view = show({
      items: [lazy('r'), lazy('s', false)],
      tree: { loadType: 'lazy', onExpandChildren: async () => [], onSearch },
      selector: { visible: true, cascade: 'descendants' },
      onSelectedItemsChange,
      onSearchPendingChange,
      onLoadError,
    });
    const filter = (text: string) => act(() => view.ref.current!.filter(text));
    const wait = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));
    return { filter, wait, onSelectedItemsChange, onSearchPendingChange, onLoadError };
  }

  it('waits, sends the last text only and drops a late answer', async () => {
    const answers: ((result: typeof paths) => void)[] = [];
    const search = vi.fn<(text: string, signal: AbortSignal) => Promise<typeof paths>>(
      () =>
        new Promise<typeof paths>((resolve) => {
          answers.push(resolve);
        }),
    );
    const { filter, wait } = lazyTree(search);
    filter('d');
    await wait(200);
    filter('do');
    await wait(299);
    expect(search).not.toHaveBeenCalled();
    await wait(1);
    expect(search.mock.calls.map(([text]) => text)).toEqual(['do']);
    filter('dong');
    expect(search.mock.calls[0]![1].aborted).toBe(true);
    await wait(300);
    await act(async () => answers[0]!([{ path: [lazy('late')] }]));
    expect(names()).toEqual(['r', 's']);
    await act(async () => answers[1]!(paths));
    expect(names()).toEqual(['r', 'm', 'Đông', 'dong 2']);
  });
  it('shows the paths open with marked matches and brings the tree back', async () => {
    const { filter, wait, onSelectedItemsChange, onSearchPendingChange } = lazyTree(async () => paths);
    fireEvent.click(within(row('s')).getByRole('checkbox'));
    filter('dong');
    expect(screen.getByRole('tree')).toHaveAttribute('aria-busy', 'true');
    await wait(300);
    expect(screen.getByRole('tree')).not.toHaveAttribute('aria-busy');
    expect(onSearchPendingChange.mock.calls).toEqual([[true], [false]]);
    expect(row('m')).toHaveAttribute('data-muted');
    expect(row('Đông')).not.toHaveAttribute('data-muted');
    expect(row('Đông').querySelector('mark')).toHaveTextContent('Đông');
    // A parent holds matches only, so it is not selected with them.
    fireEvent.click(within(row('Đông')).getByRole('checkbox'));
    fireEvent.click(within(row('dong 2')).getByRole('checkbox'));
    expect(onSelectedItemsChange).toHaveBeenLastCalledWith(['s', 'Đông', 'dong 2']);
    expect(row('m')).toHaveAttribute('aria-checked', 'mixed');
    fireEvent.click(toggle('m'));
    expect(names()).toEqual(['r', 'm']);
    filter('');
    expect(names()).toEqual(['r', 's']);
    fireEvent.click(within(row('s')).getByRole('checkbox'));
    expect(onSelectedItemsChange).toHaveBeenLastCalledWith(['Đông', 'dong 2']);
  });
  it('reports a failure and keeps the tree', async () => {
    const error = new Error('offline');
    const { filter, wait, onLoadError } = lazyTree(() => Promise.reject(error));
    filter('x');
    await wait(300);
    expect(onLoadError).toHaveBeenCalledExactlyOnceWith({ error });
    expect(names()).toEqual(['r', 's']);
    expect(screen.getByRole('tree')).not.toHaveAttribute('aria-busy');
  });
});

describe('look of the tree', () => {
  it('has folder icons, own icons, counts and lines', () => {
    show({
      items: [
        { ...item('a', [item('a1'), { ...item('a2'), icon: 'star' }]), expanded: true, count: 1234.6 },
        { ...item('b'), count: -1 },
      ],
      showLines: true,
      tree: { loadType: 'static', indentSize: 12 },
      autoId: 'files',
    });
    const first = screen.getByRole('treeitem', { name: 'Item a, 1,234' });
    const icon = (node: HTMLElement) =>
      node.querySelector('.sd-tree__icon .sd-glyph')?.className.match(/sd-glyph--(\S+)/)?.[1];
    expect(icon(first)).toBe('folder-open');
    expect(icon(row('a1'))).toBeUndefined();
    expect(icon(row('a2'))).toBe('star');
    expect(row('b')).toHaveTextContent(/^Item b$/);
    expect(row('a1').querySelectorAll('.sd-tree__line')).toHaveLength(1);
    expect(row('a1').querySelector('[data-last]')).toBeNull();
    expect(row('a2').querySelector('[data-last]')).not.toBeNull();
    expect(first).toHaveAttribute('data-autoid', 'components-tree-files-row-a');
    expect(document.querySelector('[data-autoid="components-tree-files"]')).toHaveStyle({
      '--sd-tree-indent-size': '12px',
    });
    fireEvent.click(within(first).getByRole('button', { name: 'Collapse tree item' }));
    expect(icon(first)).toBe('folder');
  });
  it('offers actions for the selected items', () => {
    const run = vi.fn();
    const change = vi.fn();
    show({
      items: roots,
      autoId: 'files',
      onSelectedItemsChange: change,
      selector: {
        visible: true,
        message: (items) => items.length + ' files',
        actions: [
          { title: 'Move', click: run },
          { title: 'Hidden', hidden: (items) => items.length < 2, click: run },
          { title: 'Copy', click: run },
          { title: 'Delete', color: 'error', click: run },
        ],
      },
    });
    expect(screen.queryByText('0 files')).toBeNull();
    fireEvent.click(within(row('a')).getByRole('checkbox'));
    expect(screen.getByRole('status')).toHaveTextContent('1 files');
    expect(screen.queryByText('Hidden')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Move' }));
    expect(run).toHaveBeenLastCalledWith(['a']);
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(run).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(change).toHaveBeenLastCalledWith([]);
    expect(screen.queryByRole('status')).toBeNull();
  });
  it('shows an own text for an empty tree and for a search without a match', () => {
    const { ref } = show({
      items: [item('a')],
      emptyTemplate: ({ searching, text }) => (searching ? 'No ' + text : 'Add the first item'),
    });
    act(() => ref.current!.filter(' zzz '));
    expect(screen.getByRole('status')).toHaveTextContent('No zzz');
    act(() => ref.current!.filter(null));
    expect(names()).toEqual(['a']);
  });
});
