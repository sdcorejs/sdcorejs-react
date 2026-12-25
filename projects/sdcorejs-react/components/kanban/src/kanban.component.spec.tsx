import '@testing-library/jest-dom/vitest';
import { StrictMode, createRef } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { deferred, moveTo, press, release } from '../../calendar/src/calendar.testing.js';
import {
  SdKanban,
  type SdKanbanHandle,
  type SdKanbanLoadArgs,
  type SdKanbanLoadResult,
  type SdKanbanOption,
  type SdKanbanProps,
} from '../index.js';
import { deals, fakeLayout, over, stages, type Deal, type DealCard } from './kanban.testing.js';

type Props = Partial<SdKanbanProps<Deal>>;
type Option = SdKanbanOption<Deal>;
type Move = NonNullable<Option['move']>;
type Answer = Awaited<ReturnType<Move['onMove']>>;

const flush = () => act(async () => void vi.advanceTimersByTime(0));
const wait = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));

const moving = (more: Partial<Move> = {}) => {
  const onMove = vi.fn<Move['onMove']>(more.onMove ?? (() => true));
  return { move: { ...more, onMove } } satisfies Option;
};

async function show(props: Props = {}, strict = false) {
  const ref = createRef<SdKanbanHandle>();
  const spies = {
    ...{ onSelect: vi.fn(), onMove: vi.fn(), onMoveError: vi.fn(), onLoadError: vi.fn() },
    ...{ onSelectedIdChange: vi.fn(), onCollapsedColumnsChange: vi.fn(), onKeywordChange: vi.fn() },
  };
  const option = moving();
  const given = {
    ...{ option, columns: stages(), ...spies },
    ...(props.option?.dataSource ? {} : { items: deals() }),
    ...props,
  };
  const element = (more: Props) => (
    <ConfigProvider theme={{ token: { motion: false } }}>
      <SdCoreProvider configuration={{ language: 'en' }}>
        <button>Outside</button>
        <SdKanban<Deal> ref={ref} autoId="deals" {...given} {...more} />
      </SdCoreProvider>
    </ConfigProvider>
  );
  const wrap = (more: Props) => (strict ? <StrictMode>{element(more)}</StrictMode> : element(more));
  const view = render(wrap({}));
  await flush();
  return {
    ...{ ...view, ...spies, option },
    ref: ref.current!,
    async update(more: Props) {
      view.rerender(wrap(more));
      await flush();
    },
  };
}

const root = () => document.querySelector<HTMLElement>('.sd-kanban')!;
const lane = (name: string) => screen.getByRole('region', { name });
const names = (column: string) =>
  within(lane(column))
    .queryAllByRole('article')
    .map((card) => card.getAttribute('aria-label'));
const card = (name: string) => screen.getByRole('article', { name });
const main = (name: string) => within(card(name)).getAllByRole('button')[0]!;
const count = (column: string) => lane(column).querySelector('.sd-kanban__count > span')!.textContent;
const status = () => within(root()).getByRole('status').textContent;
const menuButton = (name: string) => screen.getByRole('button', { name: `Movement options for ${name}` });
const key = async (target: Element, name: string, more: object = {}) => {
  const passed = fireEvent.keyDown(target, { key: name, ...more });
  await flush();
  return passed;
};
const alt = (name: string, arrow: string) => key(main(name), arrow, { altKey: true });
const openMenu = async (name: string) => {
  fireEvent.click(menuButton(name));
  await flush();
  return screen.getAllByRole('menuitem');
};
const pull = async (name: string, from: [number, number], to: [number, number]) => {
  press(card(name), over(...from));
  moveTo(over(from[0], from[1] + 0.2));
  moveTo(over(...to));
  await flush();
};
const drag = async (name: string, from: [number, number], to: [number, number]) => {
  await pull(name, from, to);
  release(over(...to));
  await flush();
};
const lanes = () => [...document.querySelectorAll<HTMLElement>('[data-column-id]')];

beforeEach(() => {
  vi.useFakeTimers();
  fakeLayout();
});

describe('SdKanban on screen', () => {
  it('shows the cards in their columns, with a count and a name', async () => {
    await show();
    expect(
      screen.getAllByRole('region').map((region) => region.getAttribute('aria-label') ?? ''),
    ).toHaveLength(5);
    expect(names('New')).toEqual(['Lotus Hotel', 'Daisy School', 'Rose Clinic']);
    expect(names('Talking')).toEqual(['Orchid Bank']);
    expect([count('New'), count('Talking'), count('Won')]).toEqual(['3', '1', '0']);
    expect(lane('Won')).toHaveTextContent('12,000');
    expect(within(lane('Won')).getByText('No cards')).toBeVisible();
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
      'New',
      'Talking',
      'Won',
      'Archive',
    ]);
    expect(root()).toHaveAttribute('data-autoid', 'components-kanban-deals');
    expect(lane('Talking')).toHaveAttribute('data-autoid', 'components-kanban-deals-column-talk%2F1');
    expect(card('Lotus Hotel')).toHaveAttribute('data-autoid', 'components-kanban-deals-card-d1');
    expect(lane('Talking')).toHaveAttribute('data-color', 'warning');
    expect(lane('Archive')).toHaveAttribute('data-color', 'secondary');
  });

  it('draws what the application gives it for cards and columns', async () => {
    await show({
      renderCard: ({ card: { title, data }, column, index }) =>
        `${title} ${data!.amount} ${column.label} ${index}`,
      renderCardActions: ({ card: { title } }) => <button>Call {title}</button>,
      renderColumn: ({ column, total, visibleCount }) => `${column.label}: ${visibleCount} of ${total}`,
      renderColumnActions: ({ column }) => <button>Add to {column.label}</button>,
    });
    expect(main('Daisy School')).toHaveTextContent('Daisy School 30 New 1');
    expect(screen.getByRole('button', { name: 'Call Orchid Bank' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'New: 3 of 3' })).toBeVisible();
    expect(screen.getAllByRole('button', { name: /^Add to/ })).toHaveLength(4);
  });

  it('says it when the data can not be shown', async () => {
    const { update } = await show({ items: [...deals(), { id: 'd1', columnId: 'new', title: 'Twice' }] });
    expect(screen.queryAllByRole('article')).toHaveLength(0);
    expect(root().querySelector('.sd-data-state')).toHaveTextContent('IDs must be unique');
    await update({ items: deals() });
    expect(screen.getAllByRole('article')).toHaveLength(5);
    await update({ columns: [], items: [] });
    expect(screen.queryAllByRole('region')).toHaveLength(1);
  });

  it('has narrower columns on a narrow board', async () => {
    fakeLayout(500);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(readonly call: () => void) {}
        observe() {
          this.call();
        }
        disconnect() {}
      },
    );
    await show();
    expect(root()).toHaveAttribute('data-compact', 'true');
  });
});

describe('SdKanban selection', () => {
  it('selects a card with a click, also again, and leaves it with Escape', async () => {
    const { onSelect, onSelectedIdChange } = await show();
    fireEvent.click(main('Lotus Hotel'));
    fireEvent.click(main('Lotus Hotel'));
    expect(card('Lotus Hotel')).toHaveAttribute('aria-current', 'true');
    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(status()).toContain('Lotus Hotel');
    expect(await key(main('Lotus Hotel'), 'Escape')).toBe(false);
    expect(card('Lotus Hotel')).not.toHaveAttribute('aria-current');
    expect(onSelectedIdChange).toHaveBeenLastCalledWith(null);
    // Nothing to leave: a dialog around the board may close.
    expect(await key(main('Lotus Hotel'), 'Escape')).toBe(true);
  });

  it('gives the selection up once when the card is gone', async () => {
    const { update, onSelectedIdChange } = await show({ selectedId: 'd2' });
    expect(card('Orchid Bank')).toHaveAttribute('aria-current', 'true');
    await update({ selectedId: 'd2', items: deals().filter(({ id }) => id !== 'd2') });
    await update({ selectedId: 'd2', items: deals().filter(({ id }) => id !== 'd2') });
    expect(onSelectedIdChange).toHaveBeenCalledTimes(1);
    expect(onSelectedIdChange).toHaveBeenCalledWith(null);
  });

  it('keeps the selection as long as the cards are not here', async () => {
    const answer = deferred<SdKanbanLoadResult<Deal>>();
    const { onSelectedIdChange } = await show({
      ...{ columns: stages().slice(0, 1), selectedId: 'd1' },
      option: { dataSource: { onLoad: () => answer.promise } },
    });
    expect(onSelectedIdChange).not.toHaveBeenCalled();
    answer.resolve({ items: deals().slice(1, 1), nextCursor: null });
    await flush();
    expect(onSelectedIdChange).toHaveBeenCalledExactlyOnceWith(null);
  });
});

describe('SdKanban moves', () => {
  it('asks first, and moves the card when it is accepted', async () => {
    const answer = deferred<Answer>();
    const option = moving({ onMove: () => answer.promise });
    const { onMove, ref } = await show({ option });
    main('Lotus Hotel').focus();
    await alt('Lotus Hotel', 'ArrowRight');
    expect(option.move.onMove).toHaveBeenCalledTimes(1);
    const request = option.move.onMove.mock.lastCall![0];
    expect(request).toMatchObject({
      ...{ card: { id: 'd1', data: { amount: 10 } }, source: 'keyboard' },
      from: { columnId: 'new', index: 0 },
      to: { columnId: 'talk/1', index: null, beforeId: null },
    });
    expect(names('New')).toContain('Lotus Hotel');
    expect(card('Lotus Hotel')).toHaveTextContent('Saving move…');
    expect(root()).toHaveAttribute('aria-busy', 'true');
    expect(ref.pendingId).toBe('d1');
    expect(menuButton('Orchid Bank')).toBeDisabled();
    // One at a time.
    await alt('Orchid Bank', 'ArrowRight');
    expect(option.move.onMove).toHaveBeenCalledTimes(1);
    answer.resolve(true);
    await flush();
    expect(names('New')).toEqual(['Daisy School', 'Rose Clinic']);
    expect(names('Talking')).toEqual(['Lotus Hotel', 'Orchid Bank']);
    expect(onMove).toHaveBeenCalledExactlyOnceWith(request);
    expect(status()).toMatch(/Lotus Hotel.*Talking/);
    expect(main('Lotus Hotel')).toHaveFocus();
    expect(root()).not.toHaveAttribute('aria-busy');
    expect(ref.pendingId).toBeNull();
  });

  it('leaves the focus where the user put it while a move waits', async () => {
    const answer = deferred<Answer>();
    await show({ option: moving({ onMove: () => answer.promise }) });
    main('Lotus Hotel').focus();
    await alt('Lotus Hotel', 'ArrowRight');
    screen.getByRole('button', { name: 'Outside' }).focus();
    answer.resolve(true);
    await flush();
    expect(screen.getByRole('button', { name: 'Outside' })).toHaveFocus();
  });

  const offline = (): Promise<never> => Promise.reject(new Error('offline'));
  it.each<[string, string, Move['onMove']]>([
    ['refused', 'rejected', () => false],
    ['failed', 'error', offline],
  ])('says on the card that a move was %s', async (_, reason, onMove) => {
    const { onMoveError, onMove: accepted } = await show({ option: moving({ onMove }) });
    await alt('Lotus Hotel', 'ArrowRight');
    expect(names('New')).toContain('Lotus Hotel');
    const message = card('Lotus Hotel').querySelector('.sd-kanban__card-status-text')!.textContent!;
    expect(message).not.toBe('');
    expect(status()).toBe(message);
    expect(main('Lotus Hotel')).toHaveAccessibleDescription(expect.stringContaining(message));
    expect(onMoveError).toHaveBeenCalledTimes(1);
    expect(onMoveError.mock.lastCall![0]).toMatchObject({ reason, request: { card: { id: 'd1' } } });
    expect('error' in onMoveError.mock.lastCall![0]).toBe(reason === 'error');
    expect(accepted).not.toHaveBeenCalled();
    fireEvent.click(within(card('Lotus Hotel')).getByRole('button', { name: 'Dismiss' }));
    await flush();
    expect(card('Lotus Hotel')).not.toHaveTextContent(message);
    expect(main('Lotus Hotel')).toHaveFocus();
  });

  it('puts the card back without an error when the user cancelled', async () => {
    const { onMoveError, onMove } = await show({ option: moving({ onMove: () => 'cancel' }) });
    await alt('Lotus Hotel', 'ArrowRight');
    expect(names('New')).toContain('Lotus Hotel');
    expect(card('Lotus Hotel').querySelector('.sd-kanban__card-status')).toBeNull();
    expect(status()).toBe('Change cancelled');
    expect(onMoveError).not.toHaveBeenCalled();
    expect(onMove).not.toHaveBeenCalled();
  });

  it('keeps an accepted move while the application gives the same places, and shows new texts', async () => {
    const { update } = await show();
    await alt('Lotus Hotel', 'ArrowRight');
    await update({ items: deals().map((item) => ({ ...item, title: item.title + ' 2' })) });
    expect(names('Talking')).toEqual(['Lotus Hotel 2', 'Orchid Bank 2']);
    await update({ items: deals().filter(({ id }) => id !== 'd4') });
    expect(names('New')).toEqual(['Lotus Hotel', 'Daisy School']);
    expect(names('Talking')).toEqual(['Orchid Bank']);
  });

  it.each<[string, Props]>([
    ['other cards', { items: deals().slice(1) }],
    ['a lock', { readonly: true }],
    ['another option', { option: moving() }],
    ['other columns', { columns: stages().slice(0, 3), items: deals().slice(0, 4) }],
  ])('drops a move that waits when there is %s', async (_, change) => {
    const answer = deferred<Answer>();
    const option = moving({ onMove: () => answer.promise });
    const { update, onMove, onMoveError } = await show({ option });
    await alt('Daisy School', 'ArrowRight');
    const { signal } = option.move.onMove.mock.lastCall![0];
    expect(signal.aborted).toBe(false);
    await update(change);
    expect(signal.aborted).toBe(true);
    answer.resolve(true);
    await flush();
    expect(names('New')).toContain('Daisy School');
    expect(root()).not.toHaveAttribute('aria-busy');
    expect(onMove).not.toHaveBeenCalled();
    expect(onMoveError).not.toHaveBeenCalled();
  });

  it('accepts that the application moves the card before it answers', async () => {
    const answer = deferred<Answer>();
    const { update, onMove } = await show({ option: moving({ onMove: () => answer.promise }) });
    await alt('Lotus Hotel', 'ArrowRight');
    const moved = deals().map((item) => (item.id === 'd1' ? { ...item, columnId: 'talk/1' } : item));
    await update({ items: moved });
    answer.resolve(true);
    await flush();
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(names('Talking')).toEqual(['Lotus Hotel', 'Orchid Bank']);
  });

  it('can not be moved when it is locked, and never into a column that is closed', async () => {
    const { ref, option, update } = await show({ disabled: true });
    expect(main('Lotus Hotel')).toBeDisabled();
    expect(await act(() => ref.move('d1', { columnId: 'won' }))).toBe(false);
    await update({ disabled: false, readonly: true });
    expect(main('Lotus Hotel')).toBeEnabled();
    expect(menuButton('Lotus Hotel')).toBeDisabled();
    expect(await act(() => ref.move('d1', { columnId: 'won' }))).toBe(false);
    await update({ disabled: false, readonly: false });
    expect(await act(() => ref.move('d1', { columnId: 'old' }))).toBe(false);
    expect(await act(() => ref.move('d5', { columnId: 'won' }))).toBe(false);
    expect(await act(() => ref.move('d1', { columnId: 'new' }))).toBe(false);
    expect(await act(() => ref.move('nobody', { columnId: 'won' }))).toBe(false);
    expect(option.move.onMove).not.toHaveBeenCalled();
    expect(await act(() => ref.move('d1', { columnId: 'won' }))).toBe(true);
    expect(option.move.onMove).toHaveBeenLastCalledWith(expect.objectContaining({ source: 'api' }));
  });

  it('asks the application which cards can go and which column takes them', async () => {
    const option = moving({
      movable: ({ id }) => id !== 'd3',
      droppable: ({ card: { data }, from, to }) =>
        from.id === 'new' && (to.id !== 'talk/1' || data!.amount > 10),
    });
    await show({ option });
    expect(menuButton('Daisy School')).toBeDisabled();
    const items = await openMenu('Lotus Hotel');
    expect(items.map((item) => [item.textContent, item.getAttribute('aria-disabled') ?? 'false'])).toEqual([
      ['Move to Talking', 'true'],
      ['Move to Won', 'false'],
      ['Move to Archive', 'true'],
    ]);
    await alt('Lotus Hotel', 'ArrowRight');
    expect(names('Won')).toEqual(['Lotus Hotel']);
  });

  it('has a menu with the other columns', async () => {
    await show({ option: moving({ reorder: true }) });
    menuButton('Lotus Hotel').focus();
    const items = await openMenu('Lotus Hotel');
    expect(items.map((item) => item.textContent)).toEqual([
      ...['Move up', 'Move down', 'Move to Talking', 'Move to Won', 'Move to Archive'],
    ]);
    expect(items[0]).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(items[1]!);
    await flush();
    expect(names('New')).toEqual(['Daisy School', 'Lotus Hotel', 'Rose Clinic']);
    fireEvent.click((await openMenu('Lotus Hotel'))[3]!);
    await flush();
    expect(names('Won')).toEqual(['Lotus Hotel']);
    expect(screen.queryAllByRole('menuitem')).toHaveLength(0);
  });

  it('shows nothing about moves when there are none', async () => {
    const { ref } = await show({ option: {} });
    expect(screen.queryByRole('button', { name: 'Movement options for Lotus Hotel' })).toBeNull();
    expect(main('Lotus Hotel')).not.toHaveAttribute('aria-describedby');
    expect(await act(() => ref.move('d1', { columnId: 'won' }))).toBe(false);
  });
});

describe('SdKanban keys', () => {
  it('leaves out columns that are closed or folded away', async () => {
    await show({ collapsedColumns: ['talk/1'] });
    await alt('Lotus Hotel', 'ArrowRight');
    expect(names('Won')).toEqual(['Lotus Hotel']);
    // The archive takes nothing, and the browser does not go a page forward.
    expect(await alt('Lotus Hotel', 'ArrowRight')).toBe(false);
    expect(names('Won')).toEqual(['Lotus Hotel']);
  });

  it('follows the direction of the text', async () => {
    document.documentElement.dir = 'rtl';
    const style = document.createElement('style');
    style.textContent = '.sd-kanban__board { direction: rtl }';
    document.head.append(style);
    try {
      await show();
      await alt('Orchid Bank', 'ArrowRight');
      expect(names('New')).toContain('Orchid Bank');
    } finally {
      style.remove();
      document.documentElement.dir = '';
    }
  });

  it('moves a card up and down when the columns have an order', async () => {
    await show({ option: moving({ reorder: true }) });
    main('Rose Clinic').focus();
    await alt('Rose Clinic', 'ArrowUp');
    expect(names('New')).toEqual(['Lotus Hotel', 'Rose Clinic', 'Daisy School']);
    expect(main('Rose Clinic')).toHaveFocus();
    expect(status()).toContain('2');
    await alt('Rose Clinic', 'ArrowDown');
    expect(names('New')).toEqual(['Lotus Hotel', 'Daisy School', 'Rose Clinic']);
    expect(await alt('Rose Clinic', 'ArrowDown')).toBe(false);
  });

  it('leaves the keys to the browser when they do nothing', async () => {
    const { option } = await show();
    expect(await alt('Lotus Hotel', 'ArrowDown')).toBe(true);
    expect(await key(main('Lotus Hotel'), 'ArrowRight')).toBe(true);
    expect(await key(main('Lotus Hotel'), 'ArrowRight', { altKey: true, ctrlKey: true })).toBe(true);
    expect(option.move.onMove).not.toHaveBeenCalled();
  });
});

describe('SdKanban dragging', () => {
  it('moves a card to the column where it is dropped', async () => {
    const { option, onSelect } = await show();
    await pull('Daisy School', [0, 1.5], [2, 0.5]);
    expect(card('Daisy School')).toHaveAttribute('data-dragged', 'true');
    expect(document.querySelector('.sd-kanban__ghost')).toHaveTextContent('Daisy School');
    expect(document.querySelector<HTMLElement>('.sd-kanban__ghost')!.style.transform).toBe(
      `translate(608px, ${over(2, 0.5).y - over(0, 1.5).y + 136}px)`,
    );
    expect(lane('Won')).toHaveAttribute('data-drop', 'target');
    expect(lane('Archive')).toHaveAttribute('data-drop', 'blocked');
    release(over(2, 0.5));
    // The click that a browser sends after it is not a choice.
    fireEvent.click(main('Daisy School'));
    await flush();
    expect(names('Won')).toEqual(['Daisy School']);
    expect(option.move.onMove.mock.lastCall![0]).toMatchObject({ source: 'drag', to: { index: null } });
    expect(onSelect).not.toHaveBeenCalled();
    expect(document.querySelector('.sd-kanban__ghost')).toBeNull();
    expect(lanes().some((element) => element.dataset.drop)).toBe(false);
  });

  it('shows the place, and drops the card before the one below it', async () => {
    const option = moving({ reorder: true });
    await show({ option });
    await pull('Orchid Bank', [1, 0.5], [0, 1.2]);
    const line = document.querySelector('.sd-kanban__line')!;
    expect(line.nextElementSibling).toBe(card('Daisy School'));
    moveTo(over(0, 5));
    await flush();
    expect(document.querySelector('.sd-kanban__line')!.previousElementSibling).toBe(card('Rose Clinic'));
    moveTo(over(0, 1.2));
    release(over(0, 1.2));
    await flush();
    expect(option.move.onMove.mock.lastCall![0].to).toEqual({ columnId: 'new', index: 1, beforeId: 'd3' });
    expect(names('New')).toEqual(['Lotus Hotel', 'Orchid Bank', 'Daisy School', 'Rose Clinic']);
  });

  it('does nothing for a drop on the same place', async () => {
    const option = moving({ reorder: true });
    await show({ option });
    await pull('Daisy School', [0, 1.5], [0, 2.1]);
    expect(document.querySelector('.sd-kanban__line')).toBeNull();
    release(over(0, 2.1));
    await flush();
    expect(option.move.onMove).not.toHaveBeenCalled();
  });

  it('says that a column does not take the card', async () => {
    const { option } = await show();
    await drag('Lotus Hotel', [0, 0.5], [3, 0.5]);
    expect(option.move.onMove).not.toHaveBeenCalled();
    expect(status()).toContain('Archive');
  });

  it('stops with Escape, and when the board goes away', async () => {
    const { option, unmount } = await show();
    await pull('Lotus Hotel', [0, 0.5], [1, 0.5]);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await flush();
    expect(document.querySelector('.sd-kanban__ghost')).toBeNull();
    release(over(1, 0.5));
    await flush();
    expect(option.move.onMove).not.toHaveBeenCalled();
    await pull('Lotus Hotel', [0, 0.5], [1, 0.5]);
    unmount();
    release(over(1, 0.5));
    await flush();
    expect(option.move.onMove).not.toHaveBeenCalled();
  });

  it('waits for a finger to rest, so that the page can be scrolled', async () => {
    const { option } = await show();
    press(card('Lotus Hotel'), over(0, 0.5), 'touch');
    moveTo(over(1, 0.5), 'touch');
    release(over(1, 0.5), 'touch');
    await flush();
    expect(option.move.onMove).not.toHaveBeenCalled();
    press(card('Lotus Hotel'), over(0, 0.5), 'touch');
    await wait(450);
    moveTo(over(1, 0.5), 'touch');
    release(over(1, 0.5), 'touch');
    await flush();
    expect(option.move.onMove).toHaveBeenCalledTimes(1);
  });

  it('leaves buttons on a card and cards that can not go alone', async () => {
    const option = moving({ movable: ({ id }) => id !== 'd1' });
    await show({ option, renderCardActions: ({ card: { title } }) => <button>Call {title}</button> });
    await drag('Lotus Hotel', [0, 0.5], [1, 0.5]);
    press(screen.getByRole('button', { name: 'Call Daisy School' }), over(0, 1.5));
    moveTo(over(1, 0.5));
    release(over(1, 0.5));
    await flush();
    expect(option.move.onMove).not.toHaveBeenCalled();
  });
});

describe('SdKanban columns', () => {
  it('folds a column away and back', async () => {
    const { onCollapsedColumnsChange } = await show();
    const toggle = within(lane('New')).getByRole('button', { name: 'Collapse New' });
    fireEvent.click(toggle);
    await flush();
    expect(onCollapsedColumnsChange).toHaveBeenLastCalledWith(['new']);
    expect(names('New')).toEqual([]);
    expect(count('New')).toBe('3');
    const back = within(lane('New')).getByRole('button', { name: 'Expand New' });
    expect(back).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(back);
    await flush();
    expect(onCollapsedColumnsChange).toHaveBeenLastCalledWith([]);
    expect(names('New')).toHaveLength(3);
  });

  it('opens a column again when a card comes in', async () => {
    const { ref, onCollapsedColumnsChange } = await show();
    fireEvent.click(screen.getByRole('button', { name: 'Collapse Won' }));
    await flush();
    await act(() => ref.move('d1', { columnId: 'won' }));
    expect(onCollapsedColumnsChange).toHaveBeenLastCalledWith([]);
    expect(names('Won')).toEqual(['Lotus Hotel']);
  });

  it('says above the board what happened to a card that can not be seen', async () => {
    const answer = deferred<Answer>();
    await show({ option: moving({ onMove: () => answer.promise }) });
    await alt('Lotus Hotel', 'ArrowRight');
    fireEvent.click(screen.getByRole('button', { name: 'Collapse New' }));
    await flush();
    expect(root().querySelector('.sd-kanban__toolbar')).toHaveTextContent('Saving move…');
    answer.resolve(false);
    await flush();
    const band = root().querySelector<HTMLElement>('.sd-kanban__failure')!;
    expect(band).toHaveTextContent(status()!);
    fireEvent.click(within(band).getByRole('button', { name: 'Dismiss' }));
    await flush();
    expect(root().querySelector('.sd-kanban__failure')).toBeNull();
  });

  it('has no buttons for it without collapsible', async () => {
    await show({ collapsible: false });
    expect(screen.queryByRole('button', { name: /^(Collapse|Expand)/ })).toBeNull();
  });
});

describe('SdKanban search', () => {
  it('looks in the texts of the cards', async () => {
    const { onKeywordChange, onSelectedIdChange } = await show({ searchable: true, selectedId: 'd3' });
    fireEvent.change(screen.getByRole('textbox', { name: 'Search cards' }), { target: { value: ' LAN ' } });
    await flush();
    expect(onKeywordChange).toHaveBeenLastCalledWith(' LAN ');
    expect(names('New')).toEqual(['Lotus Hotel']);
    expect(count('New')).toBe('1/3');
    expect(count('Talking')).toBe('0/1');
    expect(within(lane('Talking')).getByText('No matching cards')).toBeVisible();
    expect(within(lane('Won')).getByText('No cards')).toBeVisible();
    // It is only out of sight.
    expect(onSelectedIdChange).not.toHaveBeenCalled();
  });

  it('puts a card at the end behind the ones that the search leaves out', async () => {
    const option = moving({ reorder: true });
    const { update } = await show({ option, keyword: 'lotus' });
    await alt('Lotus Hotel', 'ArrowRight');
    await update({ keyword: '' });
    expect(names('Talking')).toEqual(['Orchid Bank', 'Lotus Hotel']);
  });
});

describe('SdKanban with a data source', () => {
  const page = (columnId: string, from: number, size: number): DealCard[] =>
    Array.from({ length: size }, (_, index) => ({
      ...{ id: `${columnId}-${from + index}`, columnId, title: `${columnId} ${from + index}` },
      data: { amount: from + index },
    }));
  const two = () => stages().slice(0, 2);
  const source = (
    onLoad: (args: SdKanbanLoadArgs) => SdKanbanLoadResult<Deal> | Promise<SdKanbanLoadResult<Deal>>,
  ) => vi.fn(onLoad);
  const simple = () =>
    source(({ columnId, cursor }) =>
      cursor === null
        ? { items: page(columnId, 1, 2), nextCursor: 'p2', total: 3, summary: columnId + ' sum' }
        : { items: page(columnId, 3, 1), nextCursor: null, total: 99 },
    );

  it('loads each open column in pages', async () => {
    const onLoad = simple();
    const option = { ...moving(), dataSource: { onLoad }, pageSize: 2 };
    await show({ option, columns: two(), collapsedColumns: ['talk/1'] });
    expect(onLoad).toHaveBeenCalledTimes(1);
    expect(onLoad.mock.lastCall![0]).toMatchObject({
      columnId: 'new',
      cursor: null,
      pageSize: 2,
      keyword: '',
    });
    expect(count('New')).toBe('3');
    expect(count('Talking')).toBe('–');
    expect(lane('New')).toHaveTextContent('new sum');
    fireEvent.click(within(lane('New')).getByRole('button', { name: 'Show 1 more' }));
    await flush();
    expect(onLoad.mock.lastCall![0]).toMatchObject({ columnId: 'new', cursor: 'p2' });
    expect(names('New')).toEqual(['new 1', 'new 2', 'new 3']);
    expect(count('New')).toBe('3');
    expect(within(lane('New')).queryByRole('button', { name: /^Show/ })).toBeNull();
  });

  it('loads a column when it is opened, and keeps it', async () => {
    const onLoad = simple();
    const option = { dataSource: { onLoad } };
    const { update } = await show({ option, columns: two(), collapsedColumns: ['talk/1'] });
    await update({ collapsedColumns: [] });
    expect(names('Talking')).toEqual(['talk/1 1', 'talk/1 2']);
    await update({ collapsedColumns: ['talk/1'] });
    await update({ collapsedColumns: [] });
    expect(onLoad).toHaveBeenCalledTimes(2);
  });

  it('counts what is here when nobody says how many there are', async () => {
    const onLoad = source(({ columnId, cursor }) => ({
      items: page(columnId, cursor ? 3 : 1, 2),
      nextCursor: cursor ? null : 'p2',
    }));
    const { ref } = await show({ option: { dataSource: { onLoad } }, columns: two() });
    expect(count('New')).toBe('2+');
    await act(async () => ref.loadMore('new'));
    expect(count('New')).toBe('4');
  });

  it('shows that a page failed, and loads it again', async () => {
    const error = new Error('offline');
    let fails = true;
    const onLoad = source(({ columnId, cursor }) => {
      if (fails) throw error;
      return { items: page(columnId, cursor ? 3 : 1, 2), nextCursor: cursor ? null : 'p2' };
    });
    const { onLoadError } = await show({ option: { dataSource: { onLoad } }, columns: stages().slice(0, 1) });
    expect(onLoadError).toHaveBeenCalledExactlyOnceWith({ columnId: 'new', error });
    fails = false;
    fireEvent.click(within(lane('New')).getByRole('button', { name: 'Retry' }));
    await flush();
    expect(names('New')).toEqual(['new 1', 'new 2']);
    fails = true;
    fireEvent.click(within(lane('New')).getByRole('button', { name: /^Show/ }));
    await flush();
    expect(names('New')).toEqual(['new 1', 'new 2']);
    fails = false;
    fireEvent.click(within(lane('New')).getByRole('button', { name: 'Retry' }));
    await flush();
    expect(names('New')).toHaveLength(4);
  });

  it('asks for the text of the search when it rests', async () => {
    const onLoad = simple();
    const option = { dataSource: { onLoad } };
    const { update } = await show({ option, columns: two(), collapsedColumns: ['talk/1'], keyword: '' });
    await update({ keyword: 'lo' });
    await wait(200);
    await update({ keyword: 'lotus ' });
    await wait(200);
    expect(onLoad).toHaveBeenCalledTimes(1);
    await wait(100);
    expect(onLoad).toHaveBeenCalledTimes(2);
    expect(onLoad.mock.lastCall![0]).toMatchObject({ columnId: 'new', keyword: 'lotus' });
  });

  it('leaves out cards of another column and cards that are there already', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onLoad = source(({ columnId }) => ({
      nextCursor: null,
      items: [
        ...page(columnId, 1, 1),
        { id: 'same', columnId, title: 'Same ' + columnId },
        { id: 'foreign-' + columnId, columnId: 'won', title: 'Foreign' },
      ],
    }));
    await show({ option: { dataSource: { onLoad } }, columns: two() });
    expect(names('New')).toEqual(['new 1', 'Same new']);
    expect(names('Talking')).toEqual(['talk/1 1']);
    expect(warn).toHaveBeenCalledTimes(3);
  });

  it('puts an accepted card at the top of its new column, and counts it there', async () => {
    const option = { ...moving(), dataSource: { onLoad: simple() } };
    const { ref } = await show({ option, columns: two() });
    expect(await act(() => ref.move('new-2', { columnId: 'talk/1' }))).toBe(true);
    expect(names('New')).toEqual(['new 1']);
    expect(names('Talking')).toEqual(['new 2', 'talk/1 1', 'talk/1 2']);
    expect([count('New'), count('Talking')]).toEqual(['2', '4']);
    // A later page does not bring the old number back.
    await act(async () => ref.loadMore('new'));
    expect(count('New')).toBe('2');
  });

  it('puts it in its place when the columns have an order', async () => {
    const option = { ...moving({ reorder: true }), dataSource: { onLoad: simple() } };
    const { ref } = await show({ option, columns: two() });
    await act(() => ref.move('new-2', { columnId: 'talk/1', beforeId: 'talk/1-2' }));
    expect(names('Talking')).toEqual(['talk/1 1', 'new 2', 'talk/1 2']);
    await act(() => ref.move('new-1', { columnId: 'talk/1' }));
    expect(names('Talking')).toEqual(['talk/1 1', 'new 2', 'talk/1 2', 'new 1']);
  });

  it('drops a waiting move when one of its columns loads again', async () => {
    const answer = deferred<Answer>();
    const option = { ...moving({ onMove: () => answer.promise }), dataSource: { onLoad: simple() } };
    const { ref, onMove: accepted } = await show({ option, columns: two() });
    let result: Promise<boolean>;
    act(() => void (result = ref.move('new-2', { columnId: 'talk/1' })));
    await act(async () => ref.reload('talk/1'));
    expect(option.move.onMove.mock.lastCall![0].signal.aborted).toBe(true);
    answer.resolve(true);
    expect(await act(() => result)).toBe(false);
    expect(accepted).not.toHaveBeenCalled();
    expect(names('New')).toEqual(['new 1', 'new 2']);
  });

  it('forgets a late answer after a new option', async () => {
    const answers: { resolve: (result: SdKanbanLoadResult<Deal>) => void }[] = [];
    const late = source(() => {
      const answer = deferred<SdKanbanLoadResult<Deal>>();
      answers.push(answer);
      return answer.promise;
    });
    const columns = stages().slice(0, 1);
    const { update } = await show({ option: { dataSource: { onLoad: late } }, columns });
    expect(document.querySelectorAll('.sd-kanban__skeleton')).toHaveLength(3);
    const signal = late.mock.lastCall![0].signal;
    await update({ option: { dataSource: { onLoad: simple() } } });
    expect(signal.aborted).toBe(true);
    answers[0]!.resolve({ items: page('new', 7, 1), nextCursor: null });
    await flush();
    expect(names('New')).toEqual(['new 1', 'new 2']);
  });

  it('loads the next page by itself when the end comes near', async () => {
    const seen: (() => void)[] = [];
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(call: (entries: { isIntersecting: boolean }[]) => void) {
          seen.push(() => call([{ isIntersecting: true }]));
        }
        observe() {}
        disconnect() {}
      },
    );
    const onLoad = simple();
    const option: Option = { dataSource: { onLoad }, loadMore: 'auto' };
    await show({ option, columns: stages().slice(0, 1) });
    expect(seen).toHaveLength(1);
    await act(async () => seen[0]!());
    expect(names('New')).toEqual(['new 1', 'new 2', 'new 3']);
  });

  it('works in strict mode', async () => {
    const option = { ...moving(), dataSource: { onLoad: simple() } };
    const { ref } = await show({ option, columns: two() }, true);
    expect(names('New')).toEqual(['new 1', 'new 2']);
    expect(await act(() => ref.move('new-1', { columnId: 'talk/1' }))).toBe(true);
    expect(names('Talking')).toEqual(['new 1', 'talk/1 1', 'talk/1 2']);
  });
});
