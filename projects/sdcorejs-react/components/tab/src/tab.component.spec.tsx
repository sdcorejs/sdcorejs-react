import '@testing-library/jest-dom/vitest';
import { createRef, useState } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { SdTab, SdTabGroup, type SdTabGroupRef } from '../index.js';

afterEach(() => window.history.replaceState(null, '', '/'));

const selected = () => screen.getByRole('tab', { selected: true });

it('draws no panel for a tab without content', () => {
  render(
    <SdTabGroup aria-label="Customer">
      <SdTab label="Overview" />
      <SdTab label="Orders" />
    </SdTabGroup>,
  );
  expect(selected()).toHaveAccessibleName('Overview');
  expect(selected()).not.toHaveAttribute('aria-controls');
  expect(screen.queryByRole('tabpanel')).toBeNull();
});

it('moves focus with the arrow keys and selects on activation', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  render(
    <SdTabGroup aria-label="Order" onSelectedIndexChange={change}>
      <SdTab label="General">One</SdTab>
      <SdTab label="Locked" disabled>
        Two
      </SdTab>
      <>
        <SdTab label="History" badge={3} icon="history">
          Three
        </SdTab>
      </>
    </SdTabGroup>,
  );
  expect(screen.getByRole('tablist', { name: 'Order' })).toBeVisible();
  expect(screen.getByRole('tabpanel', { name: 'General' })).toHaveTextContent('One');
  await user.tab();
  expect(selected()).toHaveFocus();
  await user.keyboard('{ArrowRight}');
  const history = screen.getByRole('tab', { name: /History/ });
  expect(history).toHaveFocus();
  expect(change).not.toHaveBeenCalled();
  await user.keyboard('{Enter}');
  expect(change.mock.calls).toEqual([[2]]);
  expect(selected()).toBe(history);
  expect(screen.queryByText('One')).toBeNull();
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Three');
  await user.keyboard('{ArrowRight}');
  expect(screen.getByRole('tab', { name: 'General' })).toHaveFocus();
  await user.keyboard('{End}{Home}');
  expect(screen.getByRole('tab', { name: 'General' })).toHaveFocus();
});

it('keeps visited bodies mounted on request', async () => {
  const user = userEvent.setup();
  render(
    <SdTabGroup preserveContent>
      <SdTab label="A">
        <input aria-label="Draft" />
      </SdTab>
      <SdTab label="B">Two</SdTab>
      <SdTab label="C">Three</SdTab>
    </SdTabGroup>,
  );
  await user.type(screen.getByRole('textbox'), 'hello');
  await user.click(screen.getByRole('tab', { name: 'B' }));
  expect(screen.getByLabelText('Draft')).not.toBeVisible();
  expect(screen.queryByText('Three')).toBeNull();
  await user.click(screen.getByRole('tab', { name: 'A' }));
  expect(screen.getByRole('textbox')).toHaveValue('hello');
});

it('asks once before closing and lets the owner remove the tab', async () => {
  const user = userEvent.setup();
  let answer!: (allow: boolean) => void;
  const guard = vi.fn(() => new Promise<boolean>((resolve) => (answer = resolve)));
  const closed = vi.fn();
  const change = vi.fn();
  function Files() {
    const [names, setNames] = useState(['a', 'b']);
    return (
      <SdTabGroup
        selectedIndex={1}
        onSelectedIndexChange={change}
        onTabClosed={({ index, tab }) => {
          closed(index, tab.label);
          setNames((list) => list.filter((_, i) => i !== index));
        }}
      >
        {names.map((name) => (
          <SdTab key={name} label={name} closable beforeClose={name === 'b' ? guard : undefined}>
            {name} body
          </SdTab>
        ))}
      </SdTabGroup>
    );
  }
  render(<Files />);
  const list = screen.getByRole('tablist');
  expect(list.getAttribute('aria-owns')?.split(' ')).toEqual(screen.getAllByRole('tab').map((tab) => tab.id));
  const close = screen.getByRole('button', { name: 'Đóng b' });
  await user.click(close);
  await user.click(close);
  expect(guard).toHaveBeenCalledTimes(1);
  await act(async () => answer(false));
  expect(closed).not.toHaveBeenCalled();
  await user.click(close);
  await act(async () => answer(true));
  expect(closed.mock.calls).toEqual([[1, 'b']]);
  expect(change).toHaveBeenLastCalledWith(0);
  expect(screen.getByRole('tabpanel')).toHaveTextContent('a body');
  screen.getByRole('tab', { name: 'a' }).focus();
  await user.keyboard('{Delete}');
  expect(closed).toHaveBeenLastCalledWith(0, 'a');
});

it('keeps the selected tab when one before it is closed or added', async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  function Files({ controlled }: { controlled: boolean }) {
    const [names, setNames] = useState(['a', 'b', 'c', 'd']);
    const [selected, select] = useState(0);
    return (
      <>
        <SdTabGroup
          selectedIndex={controlled ? selected : undefined}
          onSelectedIndexChange={(index) => {
            change(index);
            select(index);
          }}
          onTabClosed={({ index }) => setNames((list) => list.filter((_, i) => i !== index))}
        >
          {names.map((name) => (
            <SdTab key={name} label={name} closable>
              {name} body
            </SdTab>
          ))}
        </SdTabGroup>
        <button onClick={() => setNames((list) => ['new', ...list])}>Add</button>
      </>
    );
  }
  for (const controlled of [false, true]) {
    const { unmount } = render(<Files controlled={controlled} />);
    await user.click(screen.getByRole('tab', { name: 'c' }));
    await user.click(screen.getByRole('button', { name: 'Đóng a' }));
    expect(screen.getByRole('tabpanel')).toHaveTextContent('c body');
    expect(change).toHaveBeenLastCalledWith(1);
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByRole('tabpanel')).toHaveTextContent('c body');
    expect(change).toHaveBeenLastCalledWith(2);
    await user.click(screen.getByRole('button', { name: 'Đóng c' }));
    expect(screen.getByRole('tabpanel')).toHaveTextContent('d body');
    await user.click(screen.getByRole('tab', { name: 'b' }));
    expect(screen.getByRole('tabpanel')).toHaveTextContent('b body');
    unmount();
  }
});

it('reports a failed guard and keeps the tab', async () => {
  const user = userEvent.setup();
  const failed = vi.fn();
  const error = new Error('offline');
  render(
    <SdTabGroup>
      <SdTab label="A" closable beforeClose={() => Promise.reject(error)} onCloseError={failed}>
        One
      </SdTab>
    </SdTabGroup>,
  );
  await user.click(screen.getByRole('button', { name: 'Đóng A' }));
  await waitFor(() => expect(failed).toHaveBeenCalledWith(error));
  expect(screen.getByRole('tab', { name: 'A' })).toBeVisible();
});

it('clamps imperative selection', () => {
  const ref = createRef<SdTabGroupRef>();
  render(
    <SdTabGroup ref={ref}>
      <SdTab label="A">One</SdTab>
      <SdTab label="B">Two</SdTab>
    </SdTabGroup>,
  );
  act(() => ref.current?.selectTab(9));
  expect(ref.current?.selectedIndex).toBe(1);
  act(() => ref.current?.selectTab(-4));
  expect(selected()).toHaveTextContent('A');
});

it('opens the tab of a link, waits for late tabs and writes changes', async () => {
  const user = userEvent.setup();
  window.history.replaceState({ router: 1 }, '', '/orders?q=x&tab-order=2#top');
  const tabs = (labels: string[]) => (
    <SdTabGroup autoId="order" syncQueryParams>
      {labels.map((label) => (
        <SdTab key={label} label={label}>
          {label}
        </SdTab>
      ))}
    </SdTabGroup>
  );
  const { rerender } = render(tabs(['A', 'B']));
  expect(selected()).toHaveTextContent('A');
  expect(window.location.search).toBe('?q=x&tab-order=2');
  rerender(tabs(['A', 'B', 'C']));
  expect(selected()).toHaveTextContent('C');
  await user.click(screen.getByRole('tab', { name: 'B' }));
  expect(window.location.href).toContain('/orders?q=x&tab-order=1#top');
  expect(window.history.state).toEqual({ router: 1 });
  act(() => {
    window.history.replaceState(null, '', '/orders?tab-order=2');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  expect(selected()).toHaveTextContent('C');
  await user.click(screen.getByRole('tab', { name: 'A' }));
  expect(window.location.search).toBe('');
});

it('warns when the link state has no key', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  render(
    <SdTabGroup syncQueryParams>
      <SdTab label="A">One</SdTab>
    </SdTabGroup>,
  );
  expect(warn).toHaveBeenCalledTimes(1);
});

it('links a tab to its body when the key has spaces', () => {
  render(
    <SdTabGroup aria-label="Files">
      {['Hợp đồng', 'Phụ lục 1'].map((name) => (
        <SdTab key={name} label={name} closable>
          {name}
        </SdTab>
      ))}
    </SdTabGroup>,
  );
  const tab = screen.getByRole('tab', { name: 'Hợp đồng' });
  expect(tab.getAttribute('aria-controls')).not.toMatch(/\s/);
  expect(document.getElementById(tab.getAttribute('aria-controls')!)).toBe(screen.getByRole('tabpanel'));
  expect(screen.getByRole('tabpanel', { name: 'Hợp đồng' })).toHaveTextContent('Hợp đồng');
});

it('keeps the focus in the list after the focused tab is removed', async () => {
  const user = userEvent.setup();
  function Files() {
    const [names, setNames] = useState(['A', 'B', 'C']);
    return (
      <>
        <SdTabGroup onTabClosed={({ tab }) => setNames((all) => all.filter((name) => name !== tab.label))}>
          {names.map((name) => (
            <SdTab key={name} label={name} closable>
              {name}
            </SdTab>
          ))}
        </SdTabGroup>
        <button onClick={() => setNames(['C'])}>Keep C</button>
      </>
    );
  }
  render(<Files />);
  act(() => screen.getByRole('tab', { name: 'A' }).focus());
  await user.keyboard('{Delete}');
  expect(screen.getByRole('tab', { name: 'B' })).toHaveFocus();
  // The list does not take the focus from another control.
  await user.click(screen.getByRole('button', { name: 'Keep C' }));
  expect(screen.getByRole('button', { name: 'Keep C' })).toHaveFocus();
});

it('mounts every body with eager, and takes the index as it is with exactIndex', () => {
  const group = (names: string[], index: number, exact: boolean) => (
    <SdTabGroup eager exactIndex={exact} selectedIndex={index}>
      {names.map((name) => (
        <SdTab key={name} label={name}>
          <input aria-label={'Field ' + name} />
        </SdTab>
      ))}
    </SdTabGroup>
  );
  const view = render(group(['B', 'C'], 1, false));
  expect(screen.getByLabelText('Field B')).not.toBeVisible();
  expect(screen.getByLabelText('Field C')).toBeVisible();
  for (const tab of screen.getAllByRole('tab')) expect(tab).toHaveAttribute('aria-controls');
  view.rerender(group(['A', 'B', 'C'], 1, false));
  expect(selected()).toHaveTextContent('C');
  view.rerender(group(['A', 'B', 'C'], 1, true));
  expect(selected()).toHaveTextContent('B');
});
