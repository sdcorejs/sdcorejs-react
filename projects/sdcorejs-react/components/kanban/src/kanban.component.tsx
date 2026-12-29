// Adapted from SDCoreJS Angular v19 at 085d4788d (components/kanban/src/kanban.component), MIT.
import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import { useSdI18n } from '../../../core/index.js';
import { pageSizeOf } from '../../../core/page-loader.js';
import { allowTouchDrag } from '../../../core/pointer.js';
import { useOwn } from '../../../core/use-own.js';
import { useWidth } from '../../../core/use-width.js';
import { SdSearchField } from '../../../forms/search-field/index.js';
import { useObserved } from '../../../services/use-observed.js';
import { calendarAllows } from '../../calendar/src/calendar-pipeline.js';
import { SdDataState } from '../../data-state/index.js';
import { KanbanCard, KanbanGhost, type KanbanDestination } from './kanban-card.js';
import { KanbanColumn, type KanbanColumnView } from './kanban-column.js';
import {
  KanbanSession,
  isSettled,
  kanbanTakes,
  type KanbanFacts,
  type KanbanLane,
  type KanbanTarget,
} from './kanban-session.js';
import type {
  SdKanbanCard,
  SdKanbanCardContext,
  SdKanbanColumn,
  SdKanbanColumnContext,
  SdKanbanLoadError,
  SdKanbanMoveError,
  SdKanbanMoveRequest,
  SdKanbanMoveSource,
  SdKanbanOption,
} from './kanban.model.js';
import { kanbanColumnCards, kanbanDataInvalid, kanbanStepTarget } from './kanban.utils.js';
import { ariaName } from '../../../core/aria-name.js';

/** A narrower board has narrower columns. */
const COMPACT = 600;
/** How long the text of the search rests before it goes to the data source. */
const SEARCH_DELAY = 300;
const NONE: readonly string[] = [];
const EMPTY: readonly never[] = [];

export interface SdKanbanHandle {
  /** Asks the data source for the first page again, for one column or for all that were loaded. */
  reload(columnId?: string): void;
  /** Asks the data source for the next page of a column. */
  loadMore(columnId: string): void;
  /**
   * Moves a card as a drag does, so `onMove` of the option decides. `beforeId` is the card after it, and `null` the
   * end of the column. The answer is `true` only when it was accepted.
   */
  move(cardId: string, to: KanbanTarget, source?: SdKanbanMoveSource): Promise<boolean>;
  /** The card whose move waits for `onMove` of the option. */
  readonly pendingId: string | null;
}

export interface SdKanbanProps<T = unknown> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdKanbanHandle>;
  /** From the start to the end of the board. */
  columns: readonly SdKanbanColumn[];
  /** What the user may do, and where the cards come from. Another object loads again, so keep it stable. */
  option: SdKanbanOption<T>;
  /**
   * The cards, when `option.dataSource` does not load them. A card that was moved stays there until this has other
   * cards, or cards in other places.
   */
  items?: readonly SdKanbanCard<T>[];
  /** The text of the search, also without `searchable`. Without it the board keeps its own. */
  keyword?: string;
  onKeywordChange?: (keyword: string) => void;
  /** Shows a field for the search. */
  searchable?: boolean;
  /** Columns can be folded away. */
  collapsible?: boolean;
  /** The ids of the columns that are folded away. Without it the board keeps its own. */
  collapsedColumns?: readonly string[];
  onCollapsedColumnsChange?: (ids: readonly string[]) => void;
  /** Nothing can be moved or selected. */
  disabled?: boolean;
  /** Nothing can be moved. */
  readonly?: boolean;
  /** The name of the board. */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string;
  /** Level of the names of the columns, by default 3. */
  headingLevel?: 2 | 3 | 4;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string;
  /** Without it the board keeps its own selection. */
  selectedId?: string | null;
  /** Gets `null` when the card is not there any more. */
  onSelectedIdChange?: (id: string | null) => void;
  /** A card was chosen, also the one that is selected already. */
  onSelect?: (card: SdKanbanCard<T>) => void;
  /** A move was accepted. */
  onMove?: (request: SdKanbanMoveRequest<T>) => void;
  /** A move was refused or failed. */
  onMoveError?: (error: SdKanbanMoveError<T>) => void;
  /** The data could not be loaded. */
  onLoadError?: (error: SdKanbanLoadError) => void;
  /** The content of a card. It is inside a button, so it has no buttons, links or fields of its own. */
  renderCard?: (context: SdKanbanCardContext<T>) => ReactNode;
  /** Buttons and links below the content of a card. */
  renderCardActions?: (context: SdKanbanCardContext<T>) => ReactNode;
  /** The content of the heading of a column. */
  renderColumn?: (context: SdKanbanColumnContext) => ReactNode;
  /** Buttons beside the heading of a column. */
  renderColumnActions?: (context: SdKanbanColumnContext) => ReactNode;
}

/** Cards in columns. The application decides about every move. */
export function SdKanban<T = unknown>(props: SdKanbanProps<T>) {
  const { ref, columns, option, items, autoId } = props;
  const { searchable = false, collapsible = true, disabled = false, readonly = false } = props;
  const { t, locale } = useSdI18n();
  const id = useId();
  const host = useRef<HTMLElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const [session] = useState(() => new KanbanSession<T>());
  const state = useObserved(session.state);
  const lanes = useObserved(session.lanes);
  const announcement = useObserved(session.announcer.text);
  const [keyword, setKeyword] = useOwn(props.keyword, '');
  const [collapsed, setCollapsed] = useOwn(props.collapsedColumns, NONE);
  const [selectedId, setSelected] = useOwn(props.selectedId, null as string | null);
  const width = useWidth(host);
  const { dataSource, move } = option;
  const remote = !!dataSource;
  const { own, pending, failure, drag } = state;

  const given = remote ? EMPTY : (items ?? EMPTY);
  const invalid = useMemo(() => kanbanDataInvalid(given, columns), [given, columns]);
  const itemsKey = useMemo(
    () => (invalid ? '' : JSON.stringify(given.map((card) => [card.id, card.columnId]))),
    [given, invalid],
  );
  const arranged = useMemo(() => {
    if (invalid) return EMPTY;
    if (own?.key !== itemsKey) return given;
    const byId = new Map(given.map((card) => [card.id, card]));
    return own.places.map(([cardId, columnId]) => {
      const card = byId.get(cardId)!;
      return card.columnId === columnId ? card : { ...card, columnId };
    });
  }, [given, invalid, itemsKey, own]);
  const cards = useMemo(
    () => (remote ? columns.flatMap((column) => lanes.get(column.id)?.items ?? []) : arranged),
    [remote, columns, lanes, arranged],
  );
  const locked = disabled || readonly || invalid;
  const pageSize = pageSizeOf(option.pageSize);

  const facts: KanbanFacts<T> = {
    ...{ option, columns, cards, locked, disabled, keyword, collapsed, selectedId, t },
    itemsKey: remote ? null : itemsKey,
    arrived: remote
      ? columns.every(({ id: column }) => {
          const lane = lanes.get(column);
          return collapsed.includes(column) || !!lane?.loaded || lane?.status === 'error';
        })
      : !!items,
    setCollapsed: (ids) => {
      setCollapsed(ids);
      props.onCollapsedColumnsChange?.(ids);
    },
    setSelected: (next) => {
      setSelected(next);
      props.onSelectedIdChange?.(next);
    },
    onSelect: props.onSelect,
    onMove: props.onMove,
    onMoveError: props.onMoveError,
    onLoadError: props.onLoadError,
  };
  useLayoutEffect(() => session.connect(facts, host.current, board.current));
  const columnKey = useMemo(
    () => JSON.stringify(columns.map((column) => [column.id, !!column.disabled])),
    [columns],
  );
  // A late answer is for a board that is not there any more.
  useEffect(() => () => session.abort(), [session, option, columnKey, locked]);
  useEffect(() => session.check());
  useEffect(() => session.sync(), [session, option, columnKey, collapsed]);
  useEffect(() => () => session.stop(), [session]);
  useEffect(() => {
    if (!remote || session.searched(keyword)) return;
    const timer = setTimeout(() => session.search(), SEARCH_DELAY);
    return () => clearTimeout(timer);
  }, [session, remote, keyword]);
  const bothSources = remote && !!items;
  useEffect(() => {
    if (bothSources)
      console.warn('[SdKanban] `items` is left out, because `option.dataSource` loads the cards.');
  }, [bothSources]);
  const shown = !invalid && columns.length > 0;
  useEffect(() => (shown ? allowTouchDrag(board.current!) : undefined), [shown]);

  useImperativeHandle(
    ref,
    () => ({
      reload: (columnId) => session.reload(columnId),
      loadMore: (columnId) => session.more(columnId),
      move: (cardId, to, source) => session.move(cardId, to, source),
      get pendingId() {
        return session.state.value.pending;
      },
    }),
    [session],
  );

  const views = useMemo(() => {
    const text = remote ? '' : keyword.trim().toLocaleLowerCase(locale);
    return columns.map((column): KanbanColumnView<T> => {
      const all = kanbanColumnCards(cards, column.id).map((card, index) => ({ card, index }));
      const lane = (remote && (lanes.get(column.id) ?? WAITING)) || null;
      const shownCards = text
        ? all.filter(({ card }) => (card.searchText ?? card.title).toLocaleLowerCase(locale).includes(text))
        : all;
      const { length } = all;
      const more = shownCards.length === length ? `${length}` : `${shownCards.length}/${length}`;
      const known = lane?.loaded ? length + (lane.nextCursor === null ? '' : '+') : '–';
      return {
        ...{ column, lane, cards: shownCards },
        total: lane ? lane.total : length,
        count: !lane ? more : lane.total === null ? known : `${lane.total}`,
        summary: lane?.first?.summary ?? column.summary ?? null,
        filtered: lane ? !!lane.keyword.trim() : length > 0,
      };
    });
  }, [remote, keyword, locale, columns, cards, lanes]);

  const blocked = locked || pending !== null || !move;
  /** The open menu: up and down, and the other columns. */
  const destinations = (card: SdKanbanCard<T>, from: SdKanbanColumn): KanbanDestination[] => {
    const step = (by: -1 | 1): KanbanTarget | null => {
      const beforeId = kanbanStepTarget(cards, card.id, by);
      return beforeId === undefined ? null : { columnId: from.id, beforeId };
    };
    return [
      ...(move?.reorder
        ? [
            { label: t('core.component.kanban.move-up'), to: step(-1) },
            { label: t('core.component.kanban.move-down'), to: step(1) },
          ]
        : []),
      ...columns
        .filter((column) => column !== from)
        .map((column) => ({
          label: t('core.component.kanban.move-to', { column: column.label }),
          to: kanbanTakes(option, lanes, card, from, column) ? { columnId: column.id } : null,
        })),
    ];
  };

  const label = ariaName(props) || t('core.component.kanban.label');
  const root = autoId ? 'components-kanban-' + autoId : undefined;
  /** Whether a text about a card can be on the card. */
  const onScreen = (cardId: string | undefined | null) =>
    views.some(
      ({ column, cards: list }) =>
        !collapsed.includes(column.id) && list.some(({ card }) => card.id === cardId),
    );
  const saving = pending !== null && !onScreen(pending);

  const cardOf = ({ card, index }: KanbanColumnView<T>['cards'][number], view: KanbanColumnView<T>) => {
    const { column, lane } = view;
    const free = !blocked && !column.disabled && (!lane || isSettled(lane));
    return (
      <KanbanCard
        key={card.id}
        session={session}
        card={card}
        column={column}
        index={index}
        id={`${id}${encodeURIComponent(card.id)}-`}
        autoId={root && `${root}-card-${encodeURIComponent(card.id)}`}
        help={move && id + 'help'}
        disabled={disabled}
        hasMenu={!!move}
        movable={free && calendarAllows(move?.movable, card)}
        pending={pending === card.id}
        selected={selectedId === card.id}
        dragged={drag?.cardId === card.id}
        failure={failure?.cardId === card.id ? failure.message : null}
        menu={state.menu === card.id ? destinations(card, column) : null}
        render={props.renderCard}
        renderActions={props.renderCardActions}
      />
    );
  };

  const list = (view: KanbanColumnView<T>) => {
    const target = drag?.target?.columnId === view.column.id && move?.reorder ? drag.target : null;
    const line = <div className="sd-kanban__line" key="line" aria-hidden="true" />;
    const content = view.cards.flatMap((entry) =>
      target && target.beforeId === entry.card.id ? [line, cardOf(entry, view)] : [cardOf(entry, view)],
    );
    return target?.beforeId === null ? [...content, line] : content;
  };

  const ghost = () => {
    const card = drag && cards.find((other) => other.id === drag.cardId);
    const column = columns.find((other) => other.id === card?.columnId);
    if (!drag || !card || !column) return null;
    const context = { card, column, index: 0, pending: false, selected: selectedId === card.id };
    return <KanbanGhost drag={drag} pointer={session.pointer} context={context} render={props.renderCard} />;
  };

  return (
    <section
      className="sd-kanban"
      ref={host}
      aria-label={label}
      aria-busy={pending !== null || undefined}
      data-autoid={root}
      data-compact={(!!width && width < COMPACT) || undefined}
      data-dragging={!!drag || undefined}
    >
      {(searchable || saving) && (
        <div className="sd-kanban__toolbar">
          {searchable && (
            <div className="sd-kanban__search">
              <SdSearchField
                ariaLabel={t('core.component.kanban.search')}
                placeholder={t('core.component.kanban.search')}
                size="sm"
                clearable
                model={keyword}
                disabled={disabled}
                autoId={root && root + '-search'}
                onModelChange={(text) => {
                  setKeyword(text);
                  props.onKeywordChange?.(text);
                }}
                onCleared={() => {
                  setKeyword('');
                  props.onKeywordChange?.('');
                }}
              />
            </div>
          )}
          {saving && <span className="sd-kanban__saving">{t('core.component.kanban.saving')}</span>}
        </div>
      )}
      {failure && !onScreen(failure.cardId) && shown && (
        <div className="sd-kanban__failure">
          <span>{failure.message}</span>
          <button type="button" className="sd-kanban__text-button" onClick={() => session.dismiss(false)}>
            {t('core.common.dismiss')}
          </button>
        </div>
      )}
      {!shown && (
        <SdDataState
          compact
          state={invalid ? 'error' : 'empty'}
          message={invalid ? t('core.component.kanban.invalid-data') : undefined}
        />
      )}
      {move && (
        <div id={id + 'help'} hidden>
          {t(
            move.reorder ? 'core.component.kanban.instructions' : 'core.component.kanban.instructions-column',
          )}
        </div>
      )}
      {shown && (
        <div className="sd-kanban__board" ref={board} role="group" aria-label={label} tabIndex={0}>
          {views.map((view) => {
            const { column } = view;
            const isTarget = drag?.target?.columnId === column.id;
            return (
              <KanbanColumn
                key={column.id}
                view={view}
                id={`${id}${encodeURIComponent(column.id)}-`}
                autoId={root && `${root}-column-${encodeURIComponent(column.id)}`}
                collapsed={collapsed.includes(column.id)}
                collapsible={collapsible}
                disabled={disabled}
                drop={isTarget ? 'target' : drag?.blocked.has(column.id) ? 'blocked' : null}
                pageSize={pageSize}
                headingLevel={props.headingLevel ?? 3}
                auto={option.loadMore === 'auto'}
                onToggle={() => session.toggle(column.id)}
                onMore={() => session.more(column.id)}
                render={props.renderColumn}
                renderActions={props.renderColumnActions}
              >
                {list(view)}
              </KanbanColumn>
            );
          })}
        </div>
      )}
      {ghost()}
      <div className="sd-kanban__hidden" role="status" aria-atomic="true">
        {announcement}
      </div>
    </section>
  );
}

/** A column that nobody asked for yet. */
const WAITING: KanbanLane<never> = {
  ...{ items: [], nextCursor: null, total: null, first: null },
  ...{ status: 'idle', loaded: false, keyword: '', generation: 0 },
};
