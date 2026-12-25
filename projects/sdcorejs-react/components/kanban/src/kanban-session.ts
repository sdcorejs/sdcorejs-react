// Adapted from SDCoreJS Angular v19 at 085d4788d (components/kanban/src/kanban.component and kanban-loader), MIT.
// What the board does: the pages of its columns, and one move at a time that the application decides. It knows the
// page, and not React.
import { PageLoader, type PageState } from '../../../core/page-loader.js';
import { pressDrag, type Point } from '../../../core/pointer.js';
import { ValueChannel } from '../../../services/subscription.js';
import { SdCalendarEdgeScroller } from '../../calendar/src/calendar-edge-scroll.js';
import {
  CalendarAnnouncer,
  CalendarFocus,
  calendarAllows,
  type CalendarText,
} from '../../calendar/src/calendar-pipeline.js';
import { sdCalendarCssEscape } from '../../calendar/src/calendar.utils.js';
import type {
  SdKanbanCard,
  SdKanbanColumn,
  SdKanbanLoadError,
  SdKanbanLoadResult,
  SdKanbanMoveError,
  SdKanbanMoveRequest,
  SdKanbanMoveSource,
  SdKanbanOption,
} from './kanban.model.js';
import {
  kanbanApplyMove,
  kanbanColumnCards,
  kanbanNextColumn,
  kanbanResolveMove,
  kanbanStepTarget,
} from './kanban.utils.js';

export type KanbanLane<T> = PageState<SdKanbanCard<T>, SdKanbanLoadResult<T>>;
export type KanbanLanes<T> = ReadonlyMap<string, KanbanLane<T>>;

export interface KanbanTarget {
  readonly columnId: string;
  readonly beforeId?: string | null;
}

/** Where the cards of the application are after the moves that it accepted, as long as it gives the same places. */
export interface KanbanOwnPlaces {
  readonly key: string;
  readonly places: readonly (readonly [cardId: string, columnId: string])[];
}

export interface KanbanDrag {
  readonly cardId: string;
  readonly width: number;
  readonly height: number;
  /** From the corner of the card to the pointer. */
  readonly grip: Point;
  readonly target: { readonly columnId: string; readonly beforeId: string | null } | null;
  /** The columns that do not take the card. */
  readonly blocked: ReadonlySet<string>;
}

export interface KanbanState {
  /** The card whose move waits. */
  readonly pending: string | null;
  readonly failure: { readonly cardId: string; readonly message: string } | null;
  readonly drag: KanbanDrag | null;
  /** The card whose menu is open. */
  readonly menu: string | null;
  readonly own: KanbanOwnPlaces | null;
}

/** What the component shows now, and how it tells the application. */
export interface KanbanFacts<T> {
  readonly option: SdKanbanOption<T>;
  readonly columns: readonly SdKanbanColumn[];
  /** All cards that are here, also the ones that the search leaves out. */
  readonly cards: readonly SdKanbanCard<T>[];
  /** The places of `items`. `null` with a data source. */
  readonly itemsKey: string | null;
  readonly locked: boolean;
  readonly disabled: boolean;
  readonly keyword: string;
  readonly collapsed: readonly string[];
  readonly selectedId: string | null;
  /** The cards are here, so a card that is not does not exist. */
  readonly arrived: boolean;
  readonly t: CalendarText;
  readonly setCollapsed: (ids: readonly string[]) => void;
  readonly setSelected: (id: string | null) => void;
  readonly onSelect: ((card: SdKanbanCard<T>) => void) | undefined;
  readonly onMove: ((request: SdKanbanMoveRequest<T>) => void) | undefined;
  readonly onMoveError: ((error: SdKanbanMoveError<T>) => void) | undefined;
  readonly onLoadError: ((error: SdKanbanLoadError) => void) | undefined;
}

interface Operation<T> {
  readonly request: SdKanbanMoveRequest<T>;
  readonly controller: AbortController;
  readonly itemsKey: string | null;
}

/** The first page is here and is not loaded again, so a card can come or go. */
export const isSettled = (lane: KanbanLane<unknown> | undefined) =>
  !!lane?.loaded && lane.status !== 'loading';

/** Whether `to` takes a card of another column now. */
export function kanbanTakes<T>(
  { dataSource, move }: SdKanbanOption<T>,
  lanes: KanbanLanes<T>,
  card: SdKanbanCard<T>,
  from: SdKanbanColumn,
  to: SdKanbanColumn,
): boolean {
  if (to.disabled || (dataSource && !isSettled(lanes.get(to.id)))) return false;
  return calendarAllows(move?.droppable, { card, from, to });
}

const attribute = (id: string) => `[data-card-id="${sdCalendarCssEscape(encodeURIComponent(id))}"]`;
const warn = (message: string) => console.warn('[SdKanban] ' + message);

/** What scrolls the board up and down. */
function scrollerOf(element: HTMLElement): HTMLElement | null {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const { overflowY } = getComputedStyle(parent);
    if (/auto|scroll/.test(overflowY) && parent.scrollHeight > parent.clientHeight) return parent;
  }
  return document.scrollingElement as HTMLElement | null;
}

export class KanbanSession<T> {
  readonly announcer = new CalendarAnnouncer();
  readonly lanes = new ValueChannel<KanbanLanes<T>>(new Map());
  /** Where the card is that is dragged. On its own, so that only the card moves. */
  readonly pointer = new ValueChannel<Point>({ x: 0, y: 0 });
  readonly state = new ValueChannel<KanbanState>({
    ...{ pending: null, failure: null, drag: null, menu: null, own: null },
  });
  readonly #loaders = new Map<string, PageLoader<SdKanbanCard<T>, SdKanbanLoadResult<T>>>();
  readonly #focus = new CalendarFocus(attribute, '[data-kanban-card-main]');
  readonly #scroll = { x: new SdCalendarEdgeScroller(), y: new SdCalendarEdgeScroller() };
  #facts!: KanbanFacts<T>;
  #board: HTMLElement | null = null;
  #option: SdKanbanOption<T> | null = null;
  #operation: Operation<T> | null = null;
  #stopDrag: (() => void) | null = null;
  /** The selected card that the application still names although it is gone. */
  #lost: string | null = null;

  /** After each render, with what it shows. `board` is what scrolls sideways. */
  connect(facts: KanbanFacts<T>, host: HTMLElement | null, board: HTMLElement | null): void {
    this.#facts = facts;
    this.#board = board;
    this.#focus.attach(host);
    this.#focus.settle();
  }

  /** Ends what does not fit the cards any more. */
  check(): void {
    const { itemsKey, cards, option, selectedId, arrived, setSelected } = this.#facts;
    const operation = this.#operation;
    if (operation && operation.itemsKey !== itemsKey) {
      // The application may move the card itself before it answers.
      const { card, to } = operation.request;
      const now = cards.find(({ id }) => id === card.id);
      const done =
        now?.columnId === to.columnId && !kanbanResolveMove(cards, card.id, to, !!option.move?.reorder);
      if (!done) this.abort();
    }
    const lost = selectedId !== null && arrived && !cards.some(({ id }) => id === selectedId);
    if (lost && this.#lost !== selectedId) setSelected(null);
    this.#lost = lost ? selectedId : null;
  }

  /** The board goes away. */
  stop(): void {
    this.abort();
    this.#stopDrag?.();
    this.#dropLanes(() => false);
    this.#option = null;
  }

  #set(change: Partial<KanbanState>): void {
    this.state.next({ ...this.state.value, ...change });
  }

  #say(name: string, params?: Record<string, string | number>): string {
    const message = this.#facts.t(('core.component.kanban.' + name) as Parameters<CalendarText>[0], params);
    this.announcer.announce(message);
    return message;
  }

  // The pages of the columns.

  /** Loads the columns that are open, and all that were with another option. */
  sync(): void {
    const { option, columns, collapsed } = this.#facts;
    const replaced = this.#option !== option;
    this.#option = option;
    this.#dropLanes((id) => !!option.dataSource && columns.some((column) => column.id === id));
    if (!option.dataSource) return;
    for (const { id } of columns)
      if (this.#loaders.has(id) ? replaced : !collapsed.includes(id)) this.#load(id);
  }

  #dropLanes(keep: (id: string) => boolean): void {
    const gone = [...this.#loaders].filter(([id]) => !keep(id));
    if (!gone.length) return;
    for (const [id, loader] of gone) {
      loader.abort();
      this.#loaders.delete(id);
    }
    this.#publish();
  }

  #publish(): void {
    this.lanes.next(new Map([...this.#loaders].map(([id, loader]) => [id, loader.state.value])));
  }

  #lane(columnId: string): PageLoader<SdKanbanCard<T>, SdKanbanLoadResult<T>> {
    const known = this.#loaders.get(columnId);
    if (known) return known;
    const loader = new PageLoader<SdKanbanCard<T>, SdKanbanLoadResult<T>>({
      refuses: (card) => this.#refuses(columnId, card),
      onError: (error) => {
        this.#say('load-error');
        this.#facts.onLoadError?.({ columnId, error });
      },
      warn,
    });
    this.#loaders.set(columnId, loader);
    loader.state.subscribe(() => this.#publish());
    return loader;
  }

  #refuses(columnId: string, card: SdKanbanCard<T>): boolean {
    if (card.columnId !== columnId) {
      warn(`The card "${card.id}" came with the column "${columnId}" and is not of it. It was left out.`);
      return true;
    }
    for (const [id, { state, change }] of this.#others(columnId)) {
      if (!state.value.items.some((other) => other.id === card.id)) continue;
      if (state.value.status !== 'loading') {
        warn(`The card "${card.id}" is in the column "${id}" already. The second one was left out.`);
        return true;
      }
      // That column still shows its old page. The newer answer counts.
      change((items) => items.filter((other) => other.id !== card.id));
    }
    return false;
  }

  #others(columnId: string) {
    return [...this.#loaders]
      .filter(([id]) => id !== columnId)
      .map(
        ([id, loader]) =>
          [id, { state: loader.state, change: loader.change.bind(loader) as typeof loader.change }] as const,
      );
  }

  #load(columnId: string): void {
    const { option, keyword } = this.#facts;
    const { from, to } = this.#operation?.request ?? {};
    if (from?.columnId === columnId || to?.columnId === columnId) this.abort();
    const { onLoad } = option.dataSource!;
    this.#lane(columnId).load(
      {
        pageSize: option.pageSize,
        onLoad: async (page) => {
          const answer = await onLoad({ columnId, ...page });
          // A count of a later page would forget the moves since the first one.
          return page.cursor === null || !answer ? answer : { ...answer, total: undefined };
        },
      },
      keyword,
    );
  }

  /** Whether all columns were asked for this text. */
  searched(keyword: string): boolean {
    return [...this.#loaders.values()].every(({ state }) => state.value.keyword === keyword);
  }

  search(): void {
    for (const id of this.#loaders.keys()) this.#load(id);
  }

  reload(columnId?: string): void {
    const { option, columns, collapsed } = this.#facts;
    if (!option.dataSource) return;
    for (const { id } of columns)
      if (columnId === undefined ? this.#loaders.has(id) || !collapsed.includes(id) : id === columnId)
        this.#load(id);
  }

  more(columnId: string): void {
    this.#loaders.get(columnId)?.more();
  }

  // The selection, the columns and the menu.

  select(card: SdKanbanCard<T>): void {
    if (this.#facts.disabled) return;
    this.#facts.setSelected(card.id);
    this.#facts.onSelect?.(card);
    this.#say('selected', { title: card.title });
  }

  toggle(columnId: string): void {
    const { collapsed, disabled, setCollapsed } = this.#facts;
    if (disabled) return;
    setCollapsed(
      collapsed.includes(columnId) ? collapsed.filter((id) => id !== columnId) : [...collapsed, columnId],
    );
  }

  openMenu(cardId: string): void {
    if (!this.#blocked) this.#set({ menu: cardId });
  }

  closeMenu(focus: boolean): void {
    const { menu } = this.state.value;
    if (menu === null) return;
    this.#set({ menu: null });
    if (focus) this.#focusCard(menu);
  }

  dismiss(focus: boolean): void {
    const { failure } = this.state.value;
    this.#set({ failure: null });
    if (focus && failure) this.#focusCard(failure.cardId);
  }

  #focusCard(cardId: string): void {
    this.#board?.querySelector<HTMLElement>(attribute(cardId) + ' [data-kanban-card-main]')?.focus();
  }

  /** The keys on a card. Answers whether it did something. */
  key(
    event: Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>,
    cardId: string,
  ): boolean {
    const { cards, columns, collapsed, option, selectedId, setSelected } = this.#facts;
    const { key, altKey, ctrlKey, metaKey, shiftKey } = event;
    if (key === 'Escape') {
      if (selectedId === null || altKey || ctrlKey || metaKey || shiftKey) return false;
      setSelected(null);
      return true;
    }
    const card = cards.find(({ id }) => id === cardId);
    const from = columns.find(({ id }) => id === card?.columnId);
    if (!altKey || ctrlKey || metaKey || !card || !from || from.disabled || !this.#movable(card))
      return false;
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const rtl = !!this.#board && getComputedStyle(this.#board).direction === 'rtl';
      const to = kanbanNextColumn(
        ...([columns, from.id, key, rtl] as const),
        (column) => collapsed.includes(column.id) || !this.#takes(card, from, column),
      );
      if (to) void this.move(cardId, { columnId: to.id }, 'keyboard');
      return true;
    }
    if ((key !== 'ArrowUp' && key !== 'ArrowDown') || !option.move?.reorder) return false;
    const beforeId = kanbanStepTarget(cards, cardId, key === 'ArrowUp' ? -1 : 1);
    if (beforeId !== undefined) void this.move(cardId, { columnId: from.id, beforeId }, 'keyboard');
    return true;
  }

  // Moving a card.

  get #blocked(): boolean {
    return this.#facts.locked || !!this.#operation || !this.#facts.option.move;
  }

  #settled(columnId: string): boolean {
    return !this.#facts.option.dataSource || isSettled(this.lanes.value.get(columnId));
  }

  #movable(card: SdKanbanCard<T>): boolean {
    const { move } = this.#facts.option;
    return !this.#blocked && this.#settled(card.columnId) && calendarAllows(move!.movable, card);
  }

  #takes(card: SdKanbanCard<T>, from: SdKanbanColumn, to: SdKanbanColumn): boolean {
    return kanbanTakes(this.#facts.option, this.lanes.value, card, from, to);
  }

  /** Other cards, columns or options, or a lock: a late answer counts no more. */
  abort(): void {
    if (!this.#operation) return;
    this.#operation.controller.abort();
    this.#operation = null;
    this.#set({ pending: null });
    this.announcer.announce('');
  }

  async move(cardId: string, to: KanbanTarget, source: SdKanbanMoveSource = 'api'): Promise<boolean> {
    const { option, columns, cards, itemsKey } = this.#facts;
    const card = cards.find(({ id }) => id === cardId);
    const from = columns.find(({ id }) => id === card?.columnId);
    const target = columns.find(({ id }) => id === to.columnId);
    if (!card || !from || from.disabled || !target || target.disabled || !this.#movable(card)) return false;
    if (target !== from && !this.#takes(card, from, target)) return false;
    const { onMove, reorder = false } = option.move!;
    const place = kanbanResolveMove(cards, cardId, to, reorder);
    if (!place) return false;
    const controller = new AbortController();
    const { signal } = controller;
    const request: SdKanbanMoveRequest<T> = {
      ...{ card, source, signal },
      from: { columnId: from.id, index: place.fromIndex },
      to: { columnId: target.id, index: place.index, beforeId: place.beforeId },
    };
    this.#operation = { request, controller, itemsKey };
    this.#set({ pending: cardId, failure: null, menu: null });
    this.#say('pending', { title: card.title });
    const origin = this.#focus.holds(cardId) ? document.activeElement : null;
    const watch = this.#focus.watch(origin);
    let reason: SdKanbanMoveError['reason'] | null = null;
    let error: unknown;
    let answer: Awaited<ReturnType<typeof onMove>>;
    try {
      answer = await onMove(request);
      if (answer === false) reason = 'rejected';
    } catch (thrown) {
      [reason, error] = ['error', thrown];
    }
    watch.stop();
    if (signal.aborted) return false;
    // It is over before the application hears of it, which may move the card again.
    this.#operation = null;
    this.#set({ pending: null });
    if (origin) this.#focus.restore(cardId, origin, watch);
    if (reason) {
      this.#set({ failure: { cardId, message: this.#say(reason) } });
      this.#facts.onMoveError?.(reason === 'error' ? { request, reason, error } : { request, reason });
      return false;
    }
    if (answer! === 'cancel') {
      this.#say('cancelled', { title: card.title });
      return false;
    }
    const { collapsed, setCollapsed } = this.#facts;
    if (collapsed.includes(target.id)) setCollapsed(collapsed.filter((id) => id !== target.id));
    const position = this.#apply(request, reorder);
    this.#say('moved', { title: card.title, column: target.label, position });
    this.#facts.onMove?.(request);
    return true;
  }

  /** Answers the place in the column, counted from 1. */
  #apply({ card, from, to }: SdKanbanMoveRequest<T>, reorder: boolean): number {
    const placeIn = (cards: readonly SdKanbanCard<T>[]) =>
      kanbanColumnCards(cards, to.columnId).findIndex(({ id }) => id === card.id) + 1;
    const { cards, itemsKey } = this.#facts;
    if (itemsKey !== null) {
      const next = kanbanApplyMove(cards, card.id, to, reorder);
      this.#set({ own: { key: itemsKey, places: next.map(({ id, columnId }) => [id, columnId]) } });
      return placeIn(next);
    }
    const moved = { ...card, columnId: to.columnId };
    const insert = (items: readonly SdKanbanCard<T>[]) => {
      const rest = items.filter(({ id }) => id !== card.id);
      const before = rest.findIndex(({ id }) => id === to.beforeId);
      const at = !reorder ? 0 : before < 0 ? rest.length : before;
      return [...rest.slice(0, at), moved, ...rest.slice(at)];
    };
    if (from.columnId !== to.columnId)
      this.#lane(from.columnId).change((items) => items.filter(({ id }) => id !== card.id));
    this.#lane(to.columnId).change(insert);
    return placeIn(this.#lane(to.columnId).state.value.items);
  }

  // Dragging a card.

  press(event: PointerEvent, cardId: string, element: HTMLElement): void {
    if (event.button || !event.isPrimary || this.#blocked) return;
    this.#stopDrag?.();
    let at: Point = { x: event.clientX, y: event.clientY };
    let over: string | null = null;
    const place = () => {
      this.pointer.next(at);
      over = this.#aim(at);
    };
    const scroll = () => {
      const board = this.#board;
      if (!board) return;
      const { top, bottom, left, right } = board.getBoundingClientRect();
      const page = scrollerOf(board);
      const again = () => {
        place();
        scroll();
      };
      this.#scroll.x.update(board, { top, bottom, left, right }, at, { x: true, y: false }, again);
      const frame = page === document.scrollingElement ? null : page?.getBoundingClientRect();
      const view = {
        ...{ left, right, top: Math.max(0, frame?.top ?? 0) },
        bottom: Math.min(window.innerHeight, frame?.bottom ?? Infinity),
      };
      this.#scroll.y.update(page, view, at, { x: false, y: true }, again);
    };
    const cancel = pressDrag(event, {
      start: (from, touch) => {
        const { cards, columns } = this.#facts;
        const card = cards.find(({ id }) => id === cardId);
        const column = columns.find(({ id }) => id === card?.columnId);
        if (!card || !column || column.disabled || !this.#movable(card)) return false;
        const { left, top, width, height } = element.getBoundingClientRect();
        const blocked = new Set(
          columns.filter((to) => to !== column && !this.#takes(card, column, to)).map(({ id }) => id),
        );
        const grip = { x: from.x - left, y: from.y - top };
        this.#set({ menu: null, drag: { cardId, width, height, grip, target: null, blocked } });
        if (touch) navigator.vibrate?.(10);
        return true;
      },
      move: (point) => {
        at = point;
        place();
        scroll();
      },
      end: (dropped) => {
        const { drag } = this.state.value;
        end();
        if (!dropped || !drag) return;
        if (drag.target) void this.move(cardId, drag.target, 'drag');
        else if (over !== null && drag.blocked.has(over)) {
          const column = this.#facts.columns.find(({ id }) => id === over);
          if (column) this.#say('drop-blocked', { column: column.label });
        }
      },
    });
    const end = () => {
      this.#scroll.x.stop();
      this.#scroll.y.stop();
      this.#stopDrag = null;
      if (this.state.value.drag) this.#set({ drag: null });
    };
    this.#stopDrag = () => {
      cancel();
      end();
    };
  }

  /** Finds the place under the pointer. Answers the column there. */
  #aim({ x, y }: Point): string | null {
    const { drag } = this.state.value;
    const { cards, columns, collapsed, option } = this.#facts;
    const lane = [...(this.#board?.querySelectorAll<HTMLElement>('[data-column-id]') ?? [])].find(
      (element) => {
        const { left, right, top, bottom } = element.getBoundingClientRect();
        return x >= left && x < right && y >= top && y < bottom;
      },
    );
    const token = lane?.dataset.columnId;
    const column = columns.find(({ id }) => encodeURIComponent(id) === token);
    if (!drag) return null;
    let target: KanbanDrag['target'] = null;
    if (lane && column && !collapsed.includes(column.id) && !drag.blocked.has(column.id)) {
      const reorder = !!option.move?.reorder;
      const below = [...lane.querySelectorAll<HTMLElement>('[data-card-id]')].find((element) => {
        const { top, height } = element.getBoundingClientRect();
        return element.dataset.cardId !== encodeURIComponent(drag.cardId) && y < top + height / 2;
      });
      const beforeId = reorder && below ? decodeURIComponent(below.dataset.cardId!) : null;
      const place = { columnId: column.id, beforeId };
      if (kanbanResolveMove(cards, drag.cardId, place, reorder)) target = place;
    }
    const { columnId, beforeId } = drag.target ?? {};
    if (columnId !== target?.columnId || beforeId !== target?.beforeId)
      this.#set({ drag: { ...drag, target } });
    return column?.id ?? null;
  }
}
