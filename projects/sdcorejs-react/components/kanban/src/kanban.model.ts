// Adapted from SDCoreJS Angular v19 at 085d4788d (components/kanban/src/kanban.model and kanban.templates), MIT.
import type { Color } from '@sdcorejs/utils/models';

/** `api`: with `move()` of the handle. */
export type SdKanbanMoveSource = 'drag' | 'menu' | 'keyboard' | 'api';

/** A flag, or a function that is asked while drawing and again right before the move. */
export type SdKanbanState<C> = boolean | ((context: C) => boolean);

export interface SdKanbanColumn {
  readonly id: string;
  readonly label: string;
  /** The dot before the label, or the icon when there is one. */
  readonly color?: Color;
  readonly prefixIcon?: string;
  /** Its cards stay, and no other card comes in. */
  readonly disabled?: boolean;
  /** A second line under the label, such as a sum. */
  readonly summary?: string;
}

export interface SdKanbanCard<T = unknown> {
  /** Unique on the whole board. */
  readonly id: string;
  /** The id of one of the `columns`. */
  readonly columnId: string;
  /** Screen readers read it, also when `renderCard` draws something else. It can not be blank. */
  readonly title: string;
  /** What the search looks in when there is no data source. `title` by default. */
  readonly searchText?: string;
  /** What the card is about. The board only hands it on. */
  readonly data?: T;
}

export interface SdKanbanLoadArgs {
  readonly columnId: string;
  /** `null` for the first page. */
  readonly cursor: string | null;
  readonly pageSize: number;
  /** Without spaces around it. */
  readonly keyword: string;
  readonly signal: AbortSignal;
}

export interface SdKanbanLoadResult<T = unknown> {
  /** Cards of `args.columnId`. Others are left out. */
  readonly items: readonly SdKanbanCard<T>[];
  /** `null` when this is the last page. */
  readonly nextCursor: string | null;
  /** How many cards the column has for the text of the search. Only the one of the first page counts. */
  readonly total?: number;
  /** In place of `column.summary`. Only the one of the first page counts. */
  readonly summary?: string;
}

export interface SdKanbanDropContext<T = unknown> {
  readonly card: SdKanbanCard<T>;
  readonly from: SdKanbanColumn;
  readonly to: SdKanbanColumn;
}

export interface SdKanbanMoveRequest<T = unknown> {
  readonly card: SdKanbanCard<T>;
  /** `index` counts the cards that the column has here. */
  readonly from: { readonly columnId: string; readonly index: number };
  /**
   * Both are `null` without `reorder`. With it, `index` is the new place without the card itself, and `beforeId` the
   * card after it. `null` is the end: with pages that are not here yet, the server decides where that is.
   */
  readonly to: { readonly columnId: string; readonly index: number | null; readonly beforeId: string | null };
  readonly source: SdKanbanMoveSource;
  /** Aborted by other cards, columns or options, when the board is locked, and when it goes away. */
  readonly signal: AbortSignal;
}

export interface SdKanbanMoveError<T = unknown> {
  readonly request: SdKanbanMoveRequest<T>;
  readonly reason: 'rejected' | 'error';
  readonly error?: unknown;
}

export interface SdKanbanLoadError {
  readonly columnId: string;
  readonly error: unknown;
}

/** Another object loads again, so keep it stable. */
export interface SdKanbanOption<T = unknown> {
  /** Loads each column in pages. Without it the board shows `items`. */
  dataSource?: {
    onLoad: (args: SdKanbanLoadArgs) => SdKanbanLoadResult<T> | Promise<SdKanbanLoadResult<T>>;
  };
  /** Cards of one page. 20 by default. */
  pageSize?: number;
  /** `auto` loads the next page when the end of a column comes near. `button` by default. */
  loadMore?: 'button' | 'auto';
  /** Without it the cards stay where they are. */
  move?: {
    /** `true` by default. */
    movable?: SdKanbanState<SdKanbanCard<T>>;
    /** Whether a column takes a card of another one. `true` by default. */
    droppable?: SdKanbanState<SdKanbanDropContext<T>>;
    /** Cards have an order inside a column. Without it they only change the column. */
    reorder?: boolean;
    /**
     * Decides. `false` refuses, and an error counts as a failure: the card says so. `'cancel'` puts it back without a
     * word, for example when the user closed a question. Everything else accepts.
     */
    onMove: (
      request: SdKanbanMoveRequest<T>,
    ) => boolean | 'cancel' | void | Promise<boolean | 'cancel' | void>;
  };
}

/** What `renderCard` and `renderCardActions` get. */
export interface SdKanbanCardContext<T = unknown> {
  readonly card: SdKanbanCard<T>;
  readonly column: SdKanbanColumn;
  readonly index: number;
  /** Its move waits for `onMove`. */
  readonly pending: boolean;
  readonly selected: boolean;
}

/** What `renderColumn` and `renderColumnActions` get. */
export interface SdKanbanColumnContext {
  readonly column: SdKanbanColumn;
  /** `null` as long as nobody knows. */
  readonly total: number | null;
  /** The cards that the search leaves. */
  readonly visibleCount: number;
  readonly summary: string | null;
  readonly collapsed: boolean;
}
