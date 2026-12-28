import '@testing-library/jest-dom/vitest';
import { createRef } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdTree, type SdTreeItemLazy, type SdTreeRef, type SdTreeComponentOption } from '../index.js';

const root = { id: 'r', label: 'Root', data: 'r' };
const child = { id: 'c', label: 'Điện thoại', data: 'c' };
it('expands a static level, cascades around disabled nodes and filters loaded labels', async () => {
  const ref = createRef<SdTreeRef>();
  const events: string[] = [];
  const option: SdTreeComponentOption<string> = {
    items: [{ ...root, children: [child, { id: 'x', label: 'Locked', data: 'x' }] }],
    tree: { loadType: 'static', defaultExpanded: 1 },
    selector: { visible: true, cascade: 'descendants', disabled: (item) => item === 'x' },
    onSelectedItemsChange: () => events.push('items'),
    onSelect: () => events.push('select'),
  };
  render(
    <SdTree
      ref={ref}
      option={option}
      onSelectedItemsChange={(items) => events.push(items.join(','))}
      onSelectChange={() => events.push('event')}
    />,
  );
  fireEvent.click(screen.getAllByRole('checkbox')[0]!);
  expect(events).toEqual(['items', 'r,c', 'select', 'event']);
  expect(screen.getAllByRole('checkbox')[1]).toBeChecked();
  expect(screen.getAllByRole('checkbox')[2]).toBeDisabled();
  act(() => ref.current?.filter('dien'));
  await waitFor(() => expect(screen.queryByText('Locked')).toBeNull());
  expect(screen.getByRole('treeitem', { name: 'Điện thoại' })).toBeInTheDocument();
});
it('deduplicates lazy requests, reports a failure and retries before expansion', async () => {
  const error = new Error('private');
  const onLoadError = vi.fn(),
    onExpandChange = vi.fn();
  const load = vi
    .fn<() => Promise<SdTreeItemLazy<string>[]>>()
    .mockRejectedValueOnce(error)
    .mockResolvedValue([{ ...child, hasChildren: false }]);
  render(
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdTree
        items={[root]}
        tree={{ loadType: 'lazy', onExpandChildren: load }}
        itemTemplate={({ node, toggle }) => <button onClick={toggle}>{node.label}</button>}
        onLoadError={onLoadError}
        onExpandChange={onExpandChange}
      />
    </SdCoreProvider>,
  );
  const button = screen.getByText('Root');
  fireEvent.click(button);
  fireEvent.click(button);
  const retry = await screen.findByLabelText('Retry loading tree item');
  expect(load).toHaveBeenCalledTimes(1);
  expect(onLoadError).toHaveBeenCalledWith({ item: 'r', error });
  expect(onExpandChange).not.toHaveBeenCalled();
  fireEvent.click(retry);
  await screen.findByText(child.label);
  expect(onExpandChange).toHaveBeenCalledTimes(1);
  expect(load).toHaveBeenCalledTimes(2);
});
it('ignores an obsolete child response when roots change', async () => {
  let resolve!: (rows: SdTreeItemLazy<string>[]) => void;
  const load = () =>
    new Promise<SdTreeItemLazy<string>[]>((done) => {
      resolve = done;
    });
  const onExpand = vi.fn();
  const view = render(
    <SdTree
      items={[root]}
      tree={{ loadType: 'lazy', onExpandChildren: load }}
      itemTemplate={({ toggle }) => <button onClick={toggle}>Open</button>}
      onExpandChange={onExpand}
    />,
  );
  fireEvent.click(screen.getByText('Open'));
  view.rerender(<SdTree items={[{ ...root, label: 'Changed' }]} />);
  await act(async () => resolve([child]));
  expect(screen.getByText('Changed')).toBeInTheDocument();
  expect(onExpand).not.toHaveBeenCalled();
});
it('names the tree and says that several items can be selected', () => {
  const option: SdTreeComponentOption<string> = {
    items: [root],
    tree: { loadType: 'static' },
    selector: { visible: true },
  };
  const { rerender } = render(<SdTree option={option} aria-label="Branches" />);
  const tree = screen.getByRole('tree', { name: 'Branches' });
  expect(tree).toHaveAttribute('aria-multiselectable', 'true');
  rerender(<SdTree option={{ ...option, selector: undefined }} ariaLabel="Branches" />);
  expect(screen.getByRole('tree', { name: 'Branches' })).not.toHaveAttribute('aria-multiselectable');
});
