// Adapted from SDCoreJS Angular v19 at 085d4788d (components/kanban/src/kanban.utils), MIT.
import type { SdKanbanCard, SdKanbanColumn } from './kanban.model.js';

/** Where a card goes. Without an order in the columns, `index` and `beforeId` are `null`. */
export interface KanbanPlacement {
  /** Its place now, in its column. */
  readonly fromIndex: number;
  readonly index: number | null;
  readonly beforeId: string | null;
}

export const kanbanColumnCards = <T>(cards: readonly SdKanbanCard<T>[], columnId: string) =>
  cards.filter((card) => card.columnId === columnId);

/** `undefined` when the card or `beforeId` is not there, and when the card is in that place already. */
export function kanbanResolveMove<T>(
  cards: readonly SdKanbanCard<T>[],
  cardId: string,
  to: { readonly columnId: string; readonly beforeId?: string | null },
  reorder: boolean,
): KanbanPlacement | undefined {
  const card = cards.find(({ id }) => id === cardId);
  if (!card) return undefined;
  const same = card.columnId === to.columnId;
  const fromIndex = kanbanColumnCards(cards, card.columnId).indexOf(card);
  if (!reorder) return same ? undefined : { fromIndex, index: null, beforeId: null };
  const others = kanbanColumnCards(cards, to.columnId).filter(({ id }) => id !== cardId);
  const beforeId = to.beforeId ?? null;
  const index = beforeId === null ? others.length : others.findIndex(({ id }) => id === beforeId);
  if (index < 0 || (same && index === fromIndex)) return undefined;
  return { fromIndex, index, beforeId };
}

/** The `beforeId` for one place up (-1) or down (1). `undefined` at the end of the column. */
export function kanbanStepTarget<T>(
  cards: readonly SdKanbanCard<T>[],
  cardId: string,
  step: -1 | 1,
): string | null | undefined {
  const card = cards.find(({ id }) => id === cardId);
  if (!card) return undefined;
  const column = kanbanColumnCards(cards, card.columnId);
  const index = column.indexOf(card);
  if (step < 0) return column[index - 1]?.id;
  return index < column.length - 1 ? (column[index + 2]?.id ?? null) : undefined;
}

/**
 * The cards after a move. Without an order in the columns the card keeps its place in the list. With one it goes before
 * `beforeId`, or after the last card of the column.
 */
export function kanbanApplyMove<T>(
  cards: readonly SdKanbanCard<T>[],
  cardId: string,
  to: { readonly columnId: string; readonly beforeId: string | null },
  reorder: boolean,
): readonly SdKanbanCard<T>[] {
  const card = cards.find(({ id }) => id === cardId);
  if (!card) return cards;
  const moved = { ...card, columnId: to.columnId };
  if (!reorder) return cards.map((other) => (other === card ? moved : other));
  const rest = cards.filter((other) => other !== card);
  let at = to.beforeId === null ? -1 : rest.findIndex(({ id }) => id === to.beforeId);
  if (at < 0) {
    const last = kanbanColumnCards(rest, to.columnId).at(-1);
    at = last ? rest.indexOf(last) + 1 : rest.length;
  }
  return [...rest.slice(0, at), moved, ...rest.slice(at)];
}

const blank = (value: unknown) => typeof value !== 'string' || !value.trim();

/** Whether a card or a column has no name, no column, or the id of another one. Such a board shows nothing. */
export function kanbanDataInvalid<T>(
  cards: readonly SdKanbanCard<T>[],
  columns: readonly SdKanbanColumn[],
): boolean {
  const columnIds = new Set<string>();
  for (const { id, label } of columns) {
    if (blank(id) || columnIds.has(id) || blank(label)) return true;
    columnIds.add(id);
  }
  const cardIds = new Set<string>();
  for (const card of cards) {
    if (!card || blank(card.id) || cardIds.has(card.id) || blank(card.title)) return true;
    if (!columnIds.has(card.columnId)) return true;
    if (card.searchText !== undefined && typeof card.searchText !== 'string') return true;
    cardIds.add(card.id);
  }
  return false;
}

/** The next column on the side of the arrow that takes cards and that `skip` does not leave out. */
export function kanbanNextColumn(
  columns: readonly SdKanbanColumn[],
  fromColumnId: string,
  key: 'ArrowLeft' | 'ArrowRight',
  rtl: boolean,
  skip: (column: SdKanbanColumn) => boolean,
): SdKanbanColumn | undefined {
  const from = columns.findIndex(({ id }) => id === fromColumnId);
  const free = (column: SdKanbanColumn) => !column.disabled && !skip(column);
  if (from < 0) return undefined;
  return (key === 'ArrowLeft') === rtl
    ? columns.slice(from + 1).find(free)
    : columns.slice(0, from).reverse().find(free);
}
