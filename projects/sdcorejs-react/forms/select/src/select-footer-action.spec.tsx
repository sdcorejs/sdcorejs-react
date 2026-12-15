import type {} from '@testing-library/jest-dom/vitest';
import { StrictMode } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { it, expect, vi } from 'vitest';
import { SdSelect, SdSelectFooterAction, type SdSelectFooterActionContext } from '../index.js';

const context = (searchText: string, filteredItems: string[] = []): SdSelectFooterActionContext<string> => ({
  searchText,
  filteredItems,
  selectedItems: [],
});
it.each([
  ['', [], false, false],
  ['   ', [], false, false],
  ['absent', [], true, false],
  ['apple', ['apple'], false, true],
  ['', ['apple'], false, true],
] as const)('evaluates preset rules in declaration order for %j and %j', (query, rows, empty, found) => {
  const data = context(query, [...rows]);
  const { container } = render(
    <>
      <SdSelectFooterAction context={data}>Default</SdSelectFooterAction>
      <SdSelectFooterAction context={data} when="always">
        Always
      </SdSelectFooterAction>
      <SdSelectFooterAction context={data} when="empty">
        Add
      </SdSelectFooterAction>
      <SdSelectFooterAction context={data} when="has-result">
        Use
      </SdSelectFooterAction>
    </>,
  );
  expect(container.textContent).toBe('DefaultAlways' + (empty ? 'Add' : '') + (found ? 'Use' : ''));
});
it('forwards current selected and filtered objects without editing the model', async () => {
  const user = userEvent.setup();
  const cities = Array.from({ length: 15 }, (_, id) => ({ id, name: 'City ' + id }));
  const click = vi.fn(),
    change = vi.fn();
  render(
    <SdSelect
      label="City"
      model={0}
      items={cities}
      valueField="id"
      displayField="name"
      onSdChange={change}
      renderFooter={(ctx) => (
        <SdSelectFooterAction context={ctx} when="has-result">
          {(data) => (
            <button type="button" onClick={() => click(data)}>
              Use results
            </button>
          )}
        </SdSelectFooterAction>
      )}
    />,
  );
  const input = screen.getByRole('combobox', { name: 'City' });
  await user.click(input);
  await user.type(input, 'City 12');
  await user.click(screen.getByRole('button', { name: 'Use results' }));
  expect(click).toHaveBeenCalledExactlyOnceWith({
    searchText: 'City 12',
    selectedItems: [cities[0]],
    filteredItems: [cities[0], cities[12]],
  });
  expect(change).not.toHaveBeenCalled();
});
it('renders no action for hidden content, reports the original query and ignores stale promises', async () => {
  let finish!: (value: boolean) => void;
  const old = new Promise<boolean>((resolve) => {
    finish = resolve;
  });
  const predicate = vi.fn((ctx: SdSelectFooterActionContext<string>) =>
    ctx.searchText === 'old' ? old : ctx.searchText === 'yes',
  );
  const view = (query: string) => (
    <StrictMode>
      <SdSelectFooterAction context={context(query)} when={predicate}>
        {(ctx) => <span>{ctx.searchText}</span>}
      </SdSelectFooterAction>
    </StrictMode>
  );
  const { rerender, container } = render(view('old'));
  await waitFor(() => expect(predicate).toHaveBeenCalledTimes(1));
  expect(container).toBeEmptyDOMElement();
  rerender(view('no'));
  await waitFor(() => expect(predicate).toHaveBeenCalledTimes(2));
  await act(async () => finish(true));
  expect(container).toBeEmptyDOMElement();
  rerender(view('yes'));
  expect(await screen.findByText('yes')).toBeVisible();
  rerender(view('no'));
  expect(container).toBeEmptyDOMElement();
});
it('keeps rejected conditions hidden and accepts an asynchronous predicate', async () => {
  const data = context('abc');
  const when = vi.fn().mockRejectedValue(Error('unavailable'));
  const { rerender, container } = render(
    <SdSelectFooterAction context={data} when={when}>
      Hidden
    </SdSelectFooterAction>,
  );
  await waitFor(() => expect(when).toHaveBeenCalledExactlyOnceWith(data));
  expect(container).toBeEmptyDOMElement();
  rerender(
    <SdSelectFooterAction context={data} when={async (ctx) => ctx.searchText === 'abc'}>
      Visible
    </SdSelectFooterAction>,
  );
  expect(await screen.findByText('Visible')).toBeVisible();
});
it('keeps a visible async action focused across normal field rerenders and supports activation', async () => {
  const user = userEvent.setup();
  const action = vi.fn();
  const canUse = vi.fn(async () => true);
  const items = ['South', 'North'];
  render(
    <SdSelect
      label="Area"
      items={items}
      renderFooter={(data) => (
        <SdSelectFooterAction context={data} when={canUse}>
          <button type="button" onClick={action}>
            Use
          </button>
        </SdSelectFooterAction>
      )}
    />,
  );
  const editor = screen.getByRole('combobox', { name: 'Area' });
  await user.click(editor);
  const button = await screen.findByRole('button', { name: 'Use' });
  await user.tab();
  expect(button).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(action).toHaveBeenCalledOnce();
  await user.keyboard('{Escape}');
  expect(editor).toHaveFocus();
});
