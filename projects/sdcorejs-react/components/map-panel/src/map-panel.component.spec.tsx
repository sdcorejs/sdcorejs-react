import '@testing-library/jest-dom/vitest';
import { StrictMode, createRef, type ReactNode } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { SD_MAP_PANEL_ADAPTER, SdMapPanel, type SdMapPanelProps, type SdMapPanelRef } from '../index.js';
import { FakeMapAdapter, SAMPLE_LAYERS, sampleItems, type Unit } from './map-panel.testing.js';

const NOW = Date.UTC(2026, 11, 7, 3);
const ITEMS = sampleItems(NOW);
type Props = Partial<SdMapPanelProps<Unit>>;

const ON_THE_MAP = ['01', '02', '04', '05', '06', '07', '08', '09'];
const frame = (panel: ReactNode) => (
  <SdCoreProvider configuration={{ language: 'en' }}>{panel}</SdCoreProvider>
);
async function show(props: Props = {}, adapter = new FakeMapAdapter()) {
  const element = (more: Props) => frame(<SdMapPanel items={ITEMS} adapter={adapter} {...props} {...more} />);
  const view = render(element({}));
  await act(async () => undefined);
  return {
    ...view,
    adapter,
    async update(more: Props) {
      view.rerender(element(more));
      await act(async () => undefined);
    },
  };
}
const panel = () => document.querySelector<HTMLElement>('.sd-map-panel')!;
const option = (name: RegExp) => screen.getByRole('option', { name });
const options = () => screen.queryAllByRole('option').map((node) => node.dataset.itemId);
const card = () => document.querySelector<HTMLElement>('.sd-map-panel__detail');
const nextFrame = () => act(() => void vi.advanceTimersByTime(20));

/** The width of every element, and a way to change it. */
let width = 1200;
const observers = new Set<() => void>();
const resize = (next: number) => {
  width = next;
  act(() => observers.forEach((call) => call()));
};

beforeEach(() => {
  width = 1200;
  vi.useFakeTimers({ now: NOW });
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.closest('[hidden]') ? 0 : width;
  });
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return this.closest('[hidden]') ? 0 : 560;
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      readonly #call: () => void;
      constructor(call: () => void) {
        this.#call = call;
      }
      observe() {
        observers.add(this.#call);
      }
      unobserve() {}
      disconnect() {
        observers.delete(this.#call);
      }
    },
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('SdMapPanel and its adapter', () => {
  it('mounts once and sends only the items with a position, again only for other items', async () => {
    const { adapter, update, unmount } = await show();
    expect(adapter.host).toBe(screen.getByRole('region', { name: 'Map, 8 items with a position' }));
    expect(adapter.calls).toEqual([['mount'], ['setItems', ON_THE_MAP]]);
    await update({ density: 'compact' });
    expect(adapter.calls.length).toBe(2);
    await update({ items: ITEMS.slice(0, 4) });
    expect(adapter.calls.slice(2)).toEqual([['setItems', ['01', '02', '04']]]);
    unmount();
    expect(adapter.of('destroy').length).toBe(1);
  });

  it('removes the old map before the new adapter mounts, and all of it when the map goes off', async () => {
    const first = new FakeMapAdapter();
    const second = new FakeMapAdapter();
    const { update } = await show({}, first);
    await update({ adapter: second });
    expect(first.of('destroy').length).toBe(1);
    expect(second.calls).toEqual([['mount'], ['setItems', ON_THE_MAP]]);
    await update({ adapter: second, mapState: 'disabled' });
    expect(second.of('destroy').length).toBe(1);
    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.getByText(/The map is not enabled/)).toBeVisible();
    expect(options().length).toBe(9);
    await update({ adapter: second });
    expect(second.of('mount').length).toBe(2);
  });

  it('takes the adapter of the application, unless the panel has its own', async () => {
    const provided = new FakeMapAdapter();
    const own = new FakeMapAdapter();
    const page = (adapter: FakeMapAdapter | null) =>
      frame(
        <SD_MAP_PANEL_ADAPTER value={provided}>
          <SdMapPanel items={ITEMS} adapter={adapter} />
        </SD_MAP_PANEL_ADAPTER>,
      );
    const view = render(page(null));
    await act(async () => undefined);
    expect(provided.of('mount').length).toBe(1);
    view.rerender(page(own));
    await act(async () => undefined);
    expect([provided.of('destroy').length, own.of('mount').length]).toEqual([1, 1]);
  });

  it('says that there is no map without an adapter, and warns the developer once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { update } = await show({ adapter: null });
    await update({ adapter: null, density: 'compact' });
    expect(panel()).toHaveAttribute('data-map-status', 'disabled');
    expect(warn.mock.calls.filter(([text]) => String(text).includes('No adapter')).length).toBe(1);
  });

  it('removes a map that comes after the page is gone, and one that comes after another adapter', async () => {
    const slow = new FakeMapAdapter();
    slow.mode = 'wait';
    const { update } = await show({}, slow);
    const next = new FakeMapAdapter();
    await update({ adapter: next });
    await act(async () => slow.answer());
    expect(slow.calls).toEqual([['mount'], ['destroy']]);
    act(() => slow.context.select('01'));
    expect(card()).toBeNull();
    expect(next.of('destroy')).toEqual([]);
  });

  it('works in StrictMode, where every effect runs twice', async () => {
    const adapter = new FakeMapAdapter();
    render(<StrictMode>{frame(<SdMapPanel items={ITEMS} adapter={adapter} />)}</StrictMode>);
    await act(async () => undefined);
    expect(adapter.of('mount').length - adapter.of('destroy').length).toBe(1);
    expect(panel()).toHaveAttribute('data-map-status', 'ready');
    expect(adapter.calls.at(-1)).toEqual(['setItems', ON_THE_MAP]);
  });

  it('works without the map while it loads, and moves it to the selection afterwards', async () => {
    const adapter = new FakeMapAdapter();
    adapter.mode = 'wait';
    await show({}, adapter);
    expect(screen.getByText('Loading map…')).toBeVisible();
    fireEvent.click(option(/^Xe 02/));
    expect(card()).toHaveTextContent('Xe 02');
    await act(async () => adapter.answer());
    expect(screen.queryByText('Loading map…')).toBeNull();
    expect(adapter.of('focus')).toEqual(['02']);
  });

  it('says that the map failed, and tries again', async () => {
    const adapter = new FakeMapAdapter();
    adapter.mode = 'error';
    const onMapError = vi.fn();
    await show({ onMapError }, adapter);
    expect(screen.getByText('Could not load the map. The list is still available.')).toBeVisible();
    expect(onMapError).toHaveBeenCalledWith(new Error('no map'));
    adapter.mode = 'map';
    const retry = screen.getByRole('button', { name: 'Try again' });
    retry.focus();
    fireEvent.click(retry);
    await act(async () => undefined);
    expect(panel()).toHaveAttribute('data-map-status', 'ready');
    // The button is gone, and the focus is not lost with it.
    expect(screen.getByRole('region')).toHaveFocus();
  });

  it('removes a map that reports an error, or throws one, and asks it nothing more', async () => {
    const onMapError = vi.fn();
    const ref = createRef<SdMapPanelRef>();
    const { adapter, update } = await show({ onMapError, ref });
    act(() => adapter.context.reportError('connection lost'));
    expect(onMapError).toHaveBeenLastCalledWith('connection lost');
    expect(adapter.of('destroy').length).toBe(1);
    await update({ ref, onMapError, items: ITEMS.slice(0, 2) });
    expect(adapter.of('setItems').length).toBe(1);
    await act(async () => ref.current!.retryMap());
    expect(adapter.of('setItems').length).toBe(2);
    adapter.broken = 'fitBounds';
    act(() => ref.current!.fitBounds());
    expect(onMapError).toHaveBeenLastCalledWith(new Error('fitBounds failed'));
    expect(panel()).toHaveAttribute('data-map-status', 'error');
  });
});

describe('SdMapPanel and its list', () => {
  it('lists every item, also one without a place on the map, and says so in words', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const wrong = { ...ITEMS[3]!, position: { lat: 200, lng: 0 } };
    const { adapter } = await show({ items: [ITEMS[0]!, ITEMS[2]!, wrong, { ...ITEMS[0]!, title: 'Copy' }] });
    expect(options()).toEqual(['01', '03', '04']);
    expect(option(/^Xe 03 Team B No position$/)).toBeVisible();
    expect(screen.getByText('2 without a position')).toBeVisible();
    expect(adapter.of('setItems')).toEqual([['01']]);
    expect(warn.mock.calls.map(([text]) => text)).toEqual([
      '[SdMapPanel] Two items have the id "01". Only the first one shows.',
      '[SdMapPanel] The position of the item "04" is not valid.',
    ]);
  });

  it('selects from the list: moves the map, opens the card and tells the page', async () => {
    const onSelect = vi.fn();
    const onSelectedIdChange = vi.fn();
    const { adapter } = await show({ onSelect, onSelectedIdChange });
    act(() => option(/^Xe 02/).focus());
    fireEvent.keyDown(option(/^Xe 02/), { key: 'Enter' });
    expect(option(/^Xe 02/)).toHaveAttribute('aria-selected', 'true');
    expect(option(/^Xe 02/)).toHaveFocus();
    expect(adapter.of('focus')).toEqual(['02']);
    expect(screen.getByRole('region', { name: 'Xe 02' })).toHaveTextContent('Team A');
    expect(onSelect).toHaveBeenCalledWith({ item: ITEMS[1], source: 'list' });
    expect(onSelectedIdChange.mock.calls).toEqual([['02']]);
    // Once more brings the map back to it. An item without a place moves nothing.
    fireEvent.click(option(/^Xe 02/));
    fireEvent.click(option(/^Xe 03/));
    expect(adapter.of('focus')).toEqual(['02', '02']);
    expect(card()).toHaveTextContent('No position');
  });

  it('selects from the map: opens the card and says it, without moving the map or the focus', async () => {
    const onSelect = vi.fn();
    const { adapter } = await show({ onSelect, toolbar: <input aria-label="Search" /> });
    screen.getByRole('textbox').focus();
    act(() => adapter.context.select('05'));
    expect(card()).toHaveTextContent('Drop 05');
    expect(screen.getByRole('status')).toHaveTextContent('Selected Drop 05');
    expect(onSelect).toHaveBeenCalledWith({ item: ITEMS[4], source: 'map' });
    expect(adapter.of('focus')).toEqual([]);
    expect(screen.getByRole('textbox')).toHaveFocus();
    act(() => adapter.context.select('nobody'));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('follows the selection of the parent, and tells it when the item is gone', async () => {
    const onSelectedIdChange = vi.fn();
    const { adapter, update } = await show({ selectedId: '04', onSelectedIdChange });
    expect(adapter.of('focus')).toEqual(['04']);
    await update({ selectedId: '06' });
    expect(adapter.of('focus')).toEqual(['04', '06']);
    fireEvent.click(option(/^Xe 01/));
    // The parent did not take it.
    expect(option(/^Drop 06/)).toHaveAttribute('aria-selected', 'true');
    await update({ selectedId: '06', items: ITEMS.slice(0, 3) });
    expect(onSelectedIdChange.mock.calls).toEqual([['01'], [null]]);
    expect(card()).toBeNull();
  });

  it('forgets its own selection when the item leaves, also if it comes back', async () => {
    const onSelectedIdChange = vi.fn();
    const { update } = await show({ onSelectedIdChange });
    fireEvent.click(option(/^Drop 04/));
    await update({ items: ITEMS.slice(0, 3) });
    await update({});
    expect(onSelectedIdChange.mock.calls).toEqual([['04'], [null]]);
    expect(option(/^Drop 04/)).toHaveAttribute('aria-selected', 'false');
  });

  it('moves through the list with one tab stop, and points at the marker', async () => {
    const { adapter } = await show();
    const stops = () =>
      screen
        .getAllByRole('option')
        .filter((node) => node.tabIndex === 0)
        .map((node) => node.dataset.itemId);
    expect(stops()).toEqual(['01']);
    act(() => option(/^Xe 01/).focus());
    const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
    press('ArrowDown');
    press('ArrowDown');
    expect(stops()).toEqual(['03']);
    press('End');
    press('ArrowDown');
    expect(option(/^Meeting/)).toHaveFocus();
    press('Home');
    press('ArrowUp');
    expect(option(/^Xe 01/)).toHaveFocus();
    nextFrame();
    // Only the last one of the frame.
    expect(adapter.of('highlight')).toEqual(['01']);
    act(() => option(/^Xe 01/).blur());
    nextFrame();
    expect(adapter.of('highlight')).toEqual(['01', null]);
    expect(adapter.of('setItems').length).toBe(1);
  });

  it('points at the marker under the mouse, and then again at the one with the focus', async () => {
    const { adapter } = await show();
    act(() => option(/^Xe 01/).focus());
    nextFrame();
    fireEvent.mouseEnter(option(/^Xe 02/));
    fireEvent.mouseLeave(option(/^Xe 02/));
    fireEvent.mouseEnter(option(/^Drop 04/));
    nextFrame();
    fireEvent.mouseLeave(option(/^Drop 04/));
    nextFrame();
    expect(adapter.of('highlight')).toEqual(['01', '04', '01']);
  });

  it('closes the card with Escape, and then clears the selection', async () => {
    const outside = vi.fn();
    const adapter = new FakeMapAdapter();
    render(
      <div onKeyDown={outside}>
        {frame(<SdMapPanel items={ITEMS} adapter={adapter} toolbar={<input />} />)}
      </div>,
    );
    await act(async () => undefined);
    const item = option(/^Drop 04/);
    act(() => item.focus());
    fireEvent.click(item);
    fireEvent.keyDown(item, { key: 'Escape' });
    expect(card()).toBeNull();
    expect(item).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(item, { key: 'Escape' });
    expect(item).toHaveAttribute('aria-selected', 'false');
    expect(outside).not.toHaveBeenCalled();
    // The third one belongs to the page.
    fireEvent.keyDown(item, { key: 'Escape' });
    expect(outside).toHaveBeenCalledTimes(1);
  });

  it('gives the focus back to the list when the card closes under it', async () => {
    await show();
    fireEvent.click(option(/^Drop 04/));
    const close = within(card()!).getByRole('button', { name: 'Close' });
    act(() => close.focus());
    fireEvent.click(close);
    expect(card()).toBeNull();
    expect(option(/^Drop 04/)).toHaveFocus();
    // Another selection opens it again.
    fireEvent.click(option(/^Drop 04/));
    expect(card()).toBeInTheDocument();
  });

  it('filters the list and the map by layer, and counts what each layer has on the map', async () => {
    const onVisibleLayersChange = vi.fn();
    const { adapter, update } = await show({ layers: SAMPLE_LAYERS, onVisibleLayersChange });
    const layer = (name: string) => screen.getByRole('checkbox', { name });
    expect(within(screen.getByRole('group', { name: 'Layers' })).getAllByRole('checkbox').length).toBe(3);
    fireEvent.click(layer('Vehicles (2)'));
    expect(onVisibleLayersChange).toHaveBeenLastCalledWith(['drop', 'depot']);
    expect(options()).toEqual(['04', '05', '06', '07', '08', '09']);
    expect(adapter.markers.map(({ id }) => id)).toEqual(['04', '05', '06', '07', '08', '09']);
    fireEvent.click(layer('Vehicles (2)'));
    expect(onVisibleLayersChange).toHaveBeenLastCalledWith(['vehicle', 'drop', 'depot']);
    await update({ visibleLayers: ['depot'] });
    fireEvent.click(screen.getByRole('button', { name: 'Fit to view' }));
    expect(adapter.of('fitBounds')).toEqual([['07', '08', '09']]);
  });

  it('marks an old position in the list and on the map, as soon as it is one', async () => {
    const { adapter } = await show({ staleAfter: 100_000 });
    expect(option(/^Xe 02/)).toHaveTextContent('Old position · updated 2 minutes ago');
    expect(adapter.markers.filter(({ stale }) => stale).map(({ id }) => id)).toEqual(['02']);
    act(() => void vi.advanceTimersByTime(30_000));
    expect(adapter.of('setItems').length).toBe(1);
    act(() => void vi.advanceTimersByTime(30_000));
    expect(option(/^Xe 01/)).toHaveTextContent('Old position · updated 2 minutes ago');
    expect(adapter.of('setItems').length).toBe(2);
    // From now on only the words change, which are not on the map.
    act(() => void vi.advanceTimersByTime(60_000));
    expect(option(/^Xe 02/)).toHaveTextContent('Old position · updated 4 minutes ago');
    expect(adapter.of('setItems').length).toBe(2);
  });

  it('lets the application draw the option, the card and the empty list', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { update } = await show({
      autoId: 'fleet',
      ariaLabel: 'Fleet',
      renderItem: ({ item, selected, hasPosition }) => (
        <b>
          {item.data.code} {String(selected)} {String(hasPosition)}
        </b>
      ),
      renderDetail: ({ item, close }) => (
        <button type="button" onClick={close}>
          Open {item.data.code}
        </button>
      ),
    });
    expect(panel()).toHaveAttribute('data-autoid', 'components-map-panel-fleet');
    expect(screen.getByRole('listbox', { name: 'Fleet' })).toBeVisible();
    fireEvent.click(option(/^V03/));
    expect(option(/^V03/)).toHaveTextContent('V03 true false No position');
    fireEvent.click(screen.getByRole('button', { name: 'Open V03' }));
    expect(card()).toBeNull();
    await update({ renderItem: () => <button type="button">Call</button> });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('`renderItem` draws inside a list option'));
    await update({ items: [], renderEmpty: () => <span>Nobody drives</span> });
    expect(screen.getByText('Nobody drives')).toBeVisible();
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});

describe('SdMapPanel with little room', () => {
  it('shows the list or the map, and mounts the map when it shows for the first time', async () => {
    width = 600;
    const { adapter } = await show();
    expect(panel()).toHaveAttribute('data-narrow', 'true');
    expect(adapter.calls).toEqual([]);
    const choose = async (name: string) => {
      fireEvent.click(screen.getByRole('radio', { name }));
      await act(async () => undefined);
    };
    await choose('Map');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(adapter.of('mount').length).toBe(1);
    await choose('List');
    expect(screen.queryByRole('region')).toBeNull();
    expect(adapter.of('destroy')).toEqual([]);
    fireEvent.click(option(/^Drop 04/));
    expect(adapter.of('focus')).toEqual(['04']);
  });

  it('gives the focus of the closed card to the switch while the map shows', async () => {
    width = 600;
    const { adapter } = await show();
    fireEvent.click(screen.getByRole('radio', { name: 'Map' }));
    await act(async () => undefined);
    act(() => adapter.context.select('05'));
    const close = within(card()!).getByRole('button', { name: 'Close' });
    act(() => close.focus());
    fireEvent.keyDown(close, { key: 'Escape' });
    expect(screen.getByRole('radio', { name: 'Map' })).toHaveFocus();
  });

  it('tells the map once in a frame that it has another size, and nothing while it is hidden', async () => {
    const { adapter } = await show();
    resize(1100);
    resize(1000);
    nextFrame();
    expect(adapter.of('resize').length).toBe(1);
    resize(600);
    expect(screen.queryByRole('region')).toBeNull();
    // A panel in a hidden tab has no width. That is not a narrow one.
    resize(1000);
    resize(0);
    expect(panel()).not.toHaveAttribute('data-narrow');
  });
});
