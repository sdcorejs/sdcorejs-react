import '@testing-library/jest-dom/vitest';
import { StrictMode, useState } from 'react';
import { ConfigProvider } from 'antd';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SdServicesProvider } from '../../../services/index.js';
import type { SdQuery } from '../../query-bar/index.js';
import { SdViewTabs, type SdViewTab, type SdViewTabsProps, type SdViewTabsRef } from '../index.js';

interface Order {
  status: string;
}
const status = (value: string): SdQuery<Order> => ({
  filters: [{ field: 'status', operator: 'EQUAL', data: value }],
});
const system: readonly SdViewTab<Order>[] = [
  { id: 'pending', label: 'Pending', query: status('pending'), scope: 'system', default: true },
  { id: 'shipping', label: 'Shipping', query: status('shipping'), scope: 'system' },
  { id: 'done', label: 'Done', query: status('done'), scope: 'system' },
];
const mine = (id: string, label: string, extra: Partial<SdViewTab<Order>> = {}): SdViewTab<Order> => ({
  id,
  label,
  query: status(id),
  scope: 'personal',
  ...extra,
});
function memory(initial: SdViewTab<Order>[] = []) {
  let views = initial;
  return {
    list: vi.fn<(key: string, signal?: AbortSignal) => Promise<readonly SdViewTab<Order>[]>>(
      async () => views,
    ),
    save: vi.fn(async (_key: string, view: SdViewTab<Order>) => {
      views = views.some((item) => item.id === view.id)
        ? views.map((item) => (item.id === view.id ? view : item))
        : [...views, view];
      return view;
    }),
    remove: vi.fn(async (_key: string, id: string) => {
      views = views.filter((item) => item.id !== id);
    }),
  };
}

type Props = Partial<SdViewTabsProps<Order>>;
const onSdChange = vi.fn();
const onSaved = vi.fn();
const onRemoved = vi.fn();
const onStoreError = vi.fn();
beforeEach(() => {
  for (const spy of [onSdChange, onSaved, onRemoved, onStoreError]) spy.mockReset();
  window.history.replaceState(null, '', '/');
});
function Page(props: Props) {
  return (
    <ConfigProvider theme={{ token: { motion: false } }}>
      <SdCoreProvider configuration={{ language: 'en' }}>
        <SdServicesProvider>
          <SdViewTabs
            views={system}
            autoId="orders"
            ariaLabel="Orders"
            {...{ onSdChange, onSaved, onRemoved, onStoreError }}
            {...props}
          />
        </SdServicesProvider>
      </SdCoreProvider>
    </ConfigProvider>
  );
}
const tabs = () => within(screen.getByRole('tablist')).getAllByRole('tab');
const tab = (name: string | RegExp) => screen.getByRole('tab', { name });
const names = () => tabs().map((item) => item.querySelector('.sd-view-tabs__label')?.textContent);
const opened = () => tabs().find((item) => item.getAttribute('aria-selected') === 'true')?.dataset['viewId'];
const changes = () => onSdChange.mock.calls.map(([view]) => (view as SdViewTab).id);
const settle = () => act(async () => {});

it('opens the default view once and tells the application', async () => {
  const { rerender } = render(<Page controls="table" />);
  await settle();
  expect(names()).toEqual(['Pending', 'Shipping', 'Done']);
  expect(opened()).toBe('pending');
  expect(changes()).toEqual(['pending']);
  expect(tab('Pending')).toHaveAttribute('aria-controls', 'table');
  expect(tab('Done')).not.toHaveAttribute('aria-controls');
  rerender(<Page views={[...system]} controls="table" />);
  await settle();
  expect(changes()).toEqual(['pending']);
});

it('tells the application once in StrictMode', async () => {
  render(
    <StrictMode>
      <Page views={system} />
    </StrictMode>,
  );
  await waitFor(() => expect(onSdChange).toHaveBeenCalled());
  await act(async () => {});
  expect(onSdChange).toHaveBeenCalledOnce();
});

it('prefers the default of the user, then the first view that opens', async () => {
  const store = memory([mine('late', 'Late', { default: true })]);
  const first = render(<Page store={store} storeKey="orders" selectedId="gone" />);
  expect(tabs().some((item) => item.getAttribute('aria-selected') === 'true')).toBe(false);
  expect(changes()).toEqual([]);
  await settle();
  expect(opened()).toBe('late');
  expect(changes()).toEqual(['late']);
  first.unmount();
  onSdChange.mockReset();
  render(<Page views={[{ ...system[0]!, disabled: true }, system[1]!]} />);
  await settle();
  expect(changes()).toEqual(['shipping']);
});

it('leaves a valid view of the application alone', async () => {
  const onSelectedIdChange = vi.fn();
  const { rerender } = render(<Page selectedId="done" onSelectedIdChange={onSelectedIdChange} />);
  await settle();
  expect(opened()).toBe('done');
  rerender(<Page selectedId="shipping" onSelectedIdChange={onSelectedIdChange} />);
  expect(opened()).toBe('shipping');
  expect(onSelectedIdChange).not.toHaveBeenCalled();
  fireEvent.click(tab('Done'));
  // The application decides.
  expect(opened()).toBe('shipping');
  expect(onSelectedIdChange).toHaveBeenCalledWith('done');
  expect(changes()).toEqual(['done']);
});

it('moves with the arrows and opens with Enter, Space or a click', async () => {
  const user = userEvent.setup();
  render(<Page />);
  await settle();
  onSdChange.mockReset();
  await user.tab();
  expect(tab('Pending')).toHaveFocus();
  await user.keyboard('{ArrowRight}');
  expect(tab('Shipping')).toHaveFocus();
  expect(tab('Shipping')).toHaveAttribute('tabindex', '0');
  expect(tab('Pending')).toHaveAttribute('tabindex', '-1');
  await user.keyboard('{End}{ArrowRight}{ArrowLeft}');
  expect(tab('Done')).toHaveFocus();
  await user.keyboard('{Home}{Control>}{ArrowRight}{/Control}');
  expect(tab('Pending')).toHaveFocus();
  expect(changes()).toEqual([]);
  await user.keyboard('{Enter}{ArrowRight}{Enter}{ArrowRight} ');
  expect(changes()).toEqual(['shipping', 'done']);
  await user.click(tab('Done'));
  expect(changes()).toEqual(['shipping', 'done']);
});

it('explains a view that cannot open', async () => {
  const user = userEvent.setup();
  render(
    <Page views={[...system, mine('x', 'Closed', { disabled: true, disabledReason: 'No permission' })]} />,
  );
  await settle();
  const closed = tab('Closed, My view');
  expect(closed).toHaveAttribute('aria-disabled', 'true');
  await user.click(closed);
  expect(opened()).toBe('pending');
  expect(await screen.findByText('No permission')).toBeInTheDocument();
});

it('shows the views of the user after the others', async () => {
  const store = memory([
    mine('late', 'Late'),
    mine('team', 'Team', { scope: 'shared' }),
    mine('done', 'Copy of a system view'),
  ]);
  render(<Page store={store} storeKey="orders" />);
  await settle();
  expect(names()).toEqual(['Pending', 'Shipping', 'Done', 'Late', 'Team']);
  expect(tab('Late, My view')).toHaveAttribute('data-scope', 'personal');
  expect(tab('Team, Shared view').querySelector('.sd-view-tabs__icon')).toBeInTheDocument();
  expect(screen.queryByText(/No saved views yet/)).toBeNull();
});

it('says when there are no views yet and when they could not load', async () => {
  const store = memory();
  const ref: { current: SdViewTabsRef | null } = { current: null };
  render(<Page ref={ref} store={store} storeKey="orders" />);
  await settle();
  expect(screen.getByText(/No saved views yet/)).toBeInTheDocument();
  const error = new Error('offline');
  store.list.mockRejectedValueOnce(error);
  act(() => ref.current!.reloadViews());
  expect(await screen.findByText('Could not load saved views.')).toBeInTheDocument();
  expect(onStoreError).toHaveBeenCalledWith({ action: 'list', error });
  expect(names()).toHaveLength(3);
});

it('drops the list of an earlier key', async () => {
  let answer: (views: SdViewTab<Order>[]) => void = () => {};
  const store = memory([mine('late', 'Late')]);
  store.list.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
  const { rerender } = render(<Page store={store} storeKey="old" />);
  await settle();
  rerender(<Page store={store} storeKey="new" />);
  expect(store.list.mock.calls[0]![1]!.aborted).toBe(true);
  await settle();
  await act(async () => answer([mine('other', 'Other')]));
  expect(names()).toEqual(['Pending', 'Shipping', 'Done', 'Late']);
  rerender(<Page store={store} />);
  expect(names()).toEqual(['Pending', 'Shipping', 'Done']);
});

it('shows counts and reads them in full', async () => {
  render(<Page counts={{ pending: 1234, shipping: 'loading', done: 'error' }} />);
  await settle();
  const text = (name: string) => tab(name).querySelector('.sd-view-tabs__count')?.textContent;
  expect(text('Pending, 1,234')).toBe('1.2K');
  expect(text('Shipping, loading count')).toBe('···');
  expect(text('Done, count unavailable')).toBe('!');
});

it('counts new and changed views only, and all of them on request', async () => {
  const count = vi.fn(async (view: SdViewTab<Order>) => {
    if (view.id === 'done') throw new Error('offline');
    return view.id.length;
  });
  const ref: { current: SdViewTabsRef | null } = { current: null };
  const { rerender } = render(<Page ref={ref} count={count} />);
  expect(tab('Pending, loading count')).toBeInTheDocument();
  await waitFor(() => expect(tab('Done, count unavailable')).toBeInTheDocument());
  expect(tab('Pending, 7')).toBeInTheDocument();
  expect(count).toHaveBeenCalledTimes(3);
  rerender(<Page ref={ref} count={count} views={system.map((view) => ({ ...view }))} />);
  await settle();
  expect(count).toHaveBeenCalledTimes(3);
  const changed = [system[0]!, { ...system[1]!, query: status('sent') }];
  rerender(<Page ref={ref} count={count} views={changed} />);
  await waitFor(() => expect(tab('Shipping, 8')).toBeInTheDocument());
  expect(count.mock.calls.slice(3).map(([view]) => view.id)).toEqual(['shipping']);
  act(() => ref.current!.refreshCounts());
  // The old numbers stay while the new ones are on their way.
  expect(tab('Pending, 7')).toBeInTheDocument();
  await waitFor(() => expect(count).toHaveBeenCalledTimes(6));
  rerender(<Page ref={ref} count={count} counts={{ pending: 1 }} views={changed} />);
  act(() => ref.current!.refreshCounts());
  await settle();
  expect(tab('Pending, 1')).toBeInTheDocument();
  expect(count).toHaveBeenCalledTimes(6);
});

it('reads changed counts aloud at most once a second', () => {
  vi.useFakeTimers();
  try {
    const { container, rerender } = render(<Page counts={{ pending: 1, done: 2 }} />);
    const news = container.querySelector('[aria-live="polite"][aria-atomic]');
    rerender(<Page counts={{ pending: 3, done: 2 }} />);
    rerender(<Page counts={{ pending: 1500, done: 4 }} />);
    expect(news).toHaveTextContent('');
    act(() => vi.advanceTimersByTime(1000));
    expect(news).toHaveTextContent('Pending, 1,500; Done, 4');
  } finally {
    vi.useRealTimers();
  }
});

const many = Array.from({ length: 10 }, (_, i) => mine(`v${i + 1}`, `View ${i + 1}`, { scope: 'system' }));
it('moves tabs past the limit to a menu, never the open one', async () => {
  const user = userEvent.setup();
  render(<Page views={many} selectedId="v9" />);
  await settle();
  expect(names()).toEqual(['View 1', 'View 2', 'View 3', 'View 4', 'View 5', 'View 9']);
  const more = screen.getByRole('button', { name: 'More (4)' });
  expect(more).toHaveAttribute('aria-haspopup', 'menu');
  expect(screen.getByRole('tablist')).not.toContainElement(more);
  await user.click(more);
  expect((await screen.findAllByRole('menuitem')).map((item) => item.textContent)).toEqual([
    'View 6',
    'View 7',
    'View 8',
    'View 10',
  ]);
});

it('opens a view from the menu and brings its tab out', async () => {
  const user = userEvent.setup();
  const store = memory([mine('late', 'Late')]);
  render(<Page views={many} store={store} storeKey="orders" />);
  await settle();
  await user.click(screen.getByRole('button', { name: 'More (5)' }));
  expect(await screen.findByText('System view')).toBeInTheDocument();
  expect(screen.getByText('My view')).toBeInTheDocument();
  await user.click(screen.getByRole('menuitem', { name: 'Late' }));
  expect(opened()).toBe('late');
  await waitFor(() => expect(tab('Late, My view')).toHaveFocus());
});

/** The size observer of a page with 100 pixel tabs in a component of the given width. */
function sizes(width: number) {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(readonly tell: () => void) {}
      observe() {
        queueMicrotask(this.tell);
      }
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return { width: this.classList.contains('sd-view-tabs') ? width : 100 } as DOMRect;
  });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width);
}

it('moves tabs that do not fit to the menu', async () => {
  sizes(700);
  render(<Page views={many} selectedId="v8" maxVisible={20} />);
  await settle();
  expect(names()).toEqual(['View 1', 'View 2', 'View 3', 'View 4', 'View 8']);
  expect(screen.getByRole('button', { name: 'More (5)' })).toBeInTheDocument();
  vi.unstubAllGlobals();
});

it('scrolls in a narrow place and puts the actions in one menu', async () => {
  sizes(320);
  const user = userEvent.setup();
  const store = memory([mine('late', 'Late')]);
  const { container } = render(
    <Page store={store} storeKey="orders" selectedId="late" current={status('other')} />,
  );
  await settle();
  expect(container.querySelector('.sd-view-tabs')).toHaveAttribute('data-narrow');
  expect(names()).toHaveLength(4);
  await user.click(screen.getByRole('button', { name: 'View actions' }));
  expect((await screen.findAllByRole('menuitem')).map((item) => item.textContent)).toEqual([
    'Save',
    'Save as new…',
    'Rename',
    'Delete view',
  ]);
  vi.unstubAllGlobals();
});

it('saves the changed filters over a view of the user', async () => {
  const user = userEvent.setup();
  const store = memory([mine('late', 'Late')]);
  const { rerender } = render(<Page store={store} storeKey="orders" current={status('pending')} />);
  await settle();
  expect(screen.queryByText('Filters changed')).toBeNull();
  rerender(<Page store={store} storeKey="orders" current={status('other')} />);
  expect(screen.getByText('Filters changed').closest('[role="status"]')).toBeInTheDocument();
  // A view from code cannot change.
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Save as new…' })).toBeInTheDocument();
  await user.click(tab('Late, My view'));
  await user.click(screen.getByRole('button', { name: 'Save' }));
  expect(store.save).toHaveBeenCalledWith('orders', mine('late', 'Late', { query: status('other') }));
  expect(onSaved).toHaveBeenCalledOnce();
  expect(await screen.findByText('Saved "Late"')).toBeInTheDocument();
  expect(screen.queryByText('Filters changed')).toBeNull();
  const error = new Error('offline');
  store.save.mockRejectedValueOnce(error);
  rerender(<Page store={store} storeKey="orders" current={status('third')} />);
  await user.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('Could not save "Late".')).toBeInTheDocument();
  expect(onStoreError).toHaveBeenCalledWith({ action: 'save', error });
});

it('saves a new view, asks for a free name and selects the view without opening it', async () => {
  const user = userEvent.setup();
  const store = memory();
  render(
    <Page
      store={store}
      storeKey="orders"
      current={status('other')}
      shareScopes={[{ id: 'sales', label: 'Sales team' }]}
    />,
  );
  await settle();
  onSdChange.mockReset();
  await user.click(screen.getByRole('button', { name: 'Save as new…' }));
  const dialog = await screen.findByRole('dialog');
  await waitFor(() => expect(dialog).toBeVisible());
  const save = within(dialog).getByRole('button', { name: 'Save' });
  await user.click(save);
  expect(await within(dialog).findByText('Enter a view name')).toBeInTheDocument();
  const name = within(dialog).getByRole('textbox', { name: /View name/ });
  await user.type(name, 'shipping');
  expect(within(dialog).getByText(/already/)).toBeInTheDocument();
  await user.clear(name);
  await user.type(name, 'Mine');
  await user.click(within(dialog).getByRole('radio', { name: 'Sales team' }));
  await user.click(within(dialog).getByRole('checkbox', { name: 'Open this view by default' }));
  const taken = Object.assign(new Error('taken'), { code: 'name-taken' });
  store.save.mockRejectedValueOnce(taken).mockRejectedValueOnce(new Error('offline'));
  await user.type(name, '{Enter}');
  expect(await within(dialog).findByText(/"Mine"/)).toBeInTheDocument();
  expect(onStoreError).not.toHaveBeenCalled();
  await user.type(name, '!{Enter}');
  expect(await within(dialog).findByText('Could not save "Mine!".')).toBeInTheDocument();
  expect(onStoreError).toHaveBeenCalledOnce();
  await user.type(name, '{Enter}');
  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
  const saved = onSaved.mock.calls[0]![0] as SdViewTab<Order>;
  expect(saved).toMatchObject({
    label: 'Mine!',
    scope: 'shared',
    shareScopeId: 'sales',
    default: true,
    query: status('other'),
  });
  expect(opened()).toBe(saved.id);
  expect(changes()).toEqual([]);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('has nothing to save without a key, and closes the dialog when the key changes', async () => {
  const ref: { current: SdViewTabsRef | null } = { current: null };
  const store = memory();
  const { rerender } = render(<Page ref={ref} store={store} current={status('other')} />);
  await settle();
  act(() => ref.current!.openSaveDialog());
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Save as new…' })).toBeNull();
  rerender(<Page ref={ref} store={store} storeKey="a" current={status('other')} />);
  await settle();
  act(() => ref.current!.openSaveDialog());
  await waitFor(() => expect(screen.getByRole('dialog')).toBeVisible());
  // Private views only: nothing to choose.
  expect(screen.queryByRole('radio')).toBeNull();
  rerender(<Page ref={ref} store={store} storeKey="b" current={status('other')} />);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('drops the answer to a save when the list has changed', async () => {
  let answer: (view: SdViewTab<Order>) => void = () => {};
  const store = memory([mine('late', 'Late')]);
  store.save.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
  const { rerender } = render(<Page store={store} storeKey="a" selectedId="late" current={status('x')} />);
  await settle();
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  rerender(<Page store={store} storeKey="b" selectedId="late" current={status('x')} />);
  await act(async () => answer(mine('late', 'Changed')));
  expect(onSaved).not.toHaveBeenCalled();
  expect(tab('Late, My view')).toBeInTheDocument();
});

it('renames a view of the user in place', async () => {
  const user = userEvent.setup();
  const store = memory([mine('late', 'Late')]);
  render(<Page store={store} storeKey="orders" selectedId="late" />);
  await settle();
  act(() => tab('Pending').focus());
  await user.keyboard('{F2}{Delete}');
  expect(screen.queryByRole('textbox')).toBeNull();
  act(() => tab('Late, My view').focus());
  await user.keyboard('{F2}');
  const field = () => screen.getByRole('textbox', { name: 'Rename' });
  expect(field()).toHaveFocus();
  expect(field()).toHaveValue('Late');
  await user.keyboard('Changed{Escape}');
  expect(tab('Late, My view')).toHaveFocus();
  expect(store.save).not.toHaveBeenCalled();
  await user.keyboard('{F2}DONE{Enter}');
  expect(field()).toHaveAttribute('aria-invalid', 'true');
  expect(store.save).not.toHaveBeenCalled();
  await user.clear(field());
  await user.keyboard('Very late{Enter}');
  await waitFor(() => expect(tab('Very late, My view')).toHaveFocus());
  expect(store.save).toHaveBeenCalledOnce();
  expect(onSaved).toHaveBeenCalledWith(mine('late', 'Very late'));
});

it('deletes a view after a question and brings it back in its place', async () => {
  const user = userEvent.setup();
  const store = memory([mine('a', 'First'), mine('late', 'Late'), mine('z', 'Last')]);
  render(<Page store={store} storeKey="orders" />);
  await settle();
  await user.click(tab('Late, My view'));
  onSdChange.mockReset();
  await user.keyboard('{Delete}');
  await user.click(await screen.findByRole('button', { name: 'Cancel' }));
  expect(store.remove).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'View actions' }));
  await user.click(await screen.findByRole('menuitem', { name: 'Delete view' }));
  await user.click(await screen.findByRole('button', { name: 'Delete view' }));
  await waitFor(() => expect(onRemoved).toHaveBeenCalledWith('late'));
  expect(names()).toEqual(['Pending', 'Shipping', 'Done', 'First', 'Last']);
  expect(changes()).toEqual(['pending']);
  await user.click(await screen.findByRole('button', { name: 'Undo' }));
  await waitFor(() => expect(names()).toEqual(['Pending', 'Shipping', 'Done', 'First', 'Late', 'Last']));
  expect(opened()).toBe('late');
  expect(changes()).toEqual(['pending', 'late']);
});

it('keeps a view that could not be deleted', async () => {
  const user = userEvent.setup();
  const store = memory([mine('late', 'Late')]);
  store.remove.mockRejectedValueOnce(new Error('offline'));
  render(<Page store={store} storeKey="orders" selectedId="late" />);
  await settle();
  act(() => tab('Late, My view').focus());
  await user.keyboard('{Delete}');
  await user.click(await screen.findByRole('button', { name: 'Delete view' }));
  expect(await screen.findByText('Could not delete "Late".')).toBeInTheDocument();
  expect(onStoreError).toHaveBeenCalledWith({ action: 'remove', error: expect.any(Error) as Error });
  expect(tab('Late, My view')).toBeInTheDocument();
});

const search = () => window.location.search;
it('keeps the open view in the address', async () => {
  render(<Page syncQueryParams />);
  await settle();
  expect(search()).toBe('');
  fireEvent.click(tab('Done'));
  expect(search()).toBe('?view-orders=done');
  fireEvent.click(tab('Pending'));
  expect(search()).toBe('');
});

it('opens the view of a link once, also a view of the user', async () => {
  window.history.replaceState(null, '', '/?view-orders=late');
  const store = memory([mine('late', 'Late')]);
  function Owner() {
    const [id, select] = useState<string | null>(null);
    return (
      <Page store={store} storeKey="orders" syncQueryParams selectedId={id} onSelectedIdChange={select} />
    );
  }
  render(<Owner />);
  await settle();
  expect(opened()).toBe('late');
  expect(changes()).toEqual(['late']);
  expect(search()).toBe('?view-orders=late');
});

it('ignores a link to an unknown view', async () => {
  window.history.replaceState(null, '', '/?view-orders=gone');
  render(<Page syncQueryParams />);
  await settle();
  expect(changes()).toEqual(['pending']);
  expect(search()).toBe('');
});

it('needs autoId for the address', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  render(<Page syncQueryParams autoId={null} />);
  await settle();
  fireEvent.click(tab('Done'));
  expect(search()).toBe('');
  expect(warn).toHaveBeenCalledOnce();
});
