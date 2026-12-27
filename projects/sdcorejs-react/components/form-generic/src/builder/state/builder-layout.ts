// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/state/builder-layout), MIT.
import type { SdFormGenericBreakpoint } from '../../configurations/form-generic-breakpoints.js';
import {
  SD_FORM_GENERIC_COLUMNS,
  sdPackRows,
  sdResolveSpan,
  sdWithNewRow,
  sdWithSpan,
} from '../../layout/form-generic-layout.js';
import type { SdFormGenericLayout } from '../../models/form-generic-field.model.js';
import { sdStableStringify } from '../../models/form-generic-schema.js';
import {
  type BuilderDocument,
  type BuilderItem,
  childrenOf,
  type ContainerId,
  indexDocument,
  isGroup,
  withChildren,
} from './builder-document.js';

/**
 * The layout of the builder, without DOM.
 *
 * Rows come from `sdPackRows`, as in the form, so a row on the canvas is a row of the form at the same level. Where the
 * user wants a new row and the element would move up, `planDrop` sets its `layout.newRow`: the rows of the builder are in
 * the schema.
 *
 * The indicator of a drag and the change on a drop both come from `planDrop`, so what shows is what is saved.
 */

/** The device that is designed for. */
export type LayoutMode = SdFormGenericBreakpoint;

export const GRID_COLUMNS = SD_FORM_GENERIC_COLUMNS;

/**
 * The free columns that a new field needs to go into a row. It fills what is free, and no other field shrinks.
 */
export const MIN_INLINE_SPAN = 3;

/** A width while someone drags a handle. */
export interface SpanOverride {
  readonly id: string;
  readonly span: number;
  readonly mode: LayoutMode;
}

export const layoutOf = (item: BuilderItem | null | undefined): SdFormGenericLayout | undefined =>
  item && !isGroup(item) ? (item as { layout?: SdFormGenericLayout }).layout : undefined;

/** A copy with another layout. An empty one is left out. */
export const withLayout = (item: BuilderItem, layout: SdFormGenericLayout): BuilderItem => {
  const next = { ...item } as BuilderItem & { layout?: SdFormGenericLayout };
  if (Object.keys(layout).length) next.layout = layout;
  else delete next.layout;
  return next;
};
const withNewRow = (item: BuilderItem, newRow: boolean): BuilderItem =>
  isGroup(item) ? item : withLayout(item, sdWithNewRow(layoutOf(item), newRow));

/** The columns of an element. A group always takes 12, a field follows `sdResolveSpan`. */
export const itemSpan = (
  item: BuilderItem,
  mode: LayoutMode = 'desktop',
  override?: SpanOverride | null,
): number => {
  if (isGroup(item)) return GRID_COLUMNS;
  if (override && override.id === item.id && override.mode === mode) return override.span;
  return sdResolveSpan(layoutOf(item), mode);
};

/** One row of the canvas. */
export interface LayoutRow {
  /** The id of its first element. */
  readonly key: string;
  readonly kind: 'fields' | 'group';
  readonly items: readonly BuilderItem[];
  /** The columns in use. */
  readonly used: number;
}

/** Splits a container into rows as the form does, with the width of a drag on a handle. */
export const buildRows = (
  items: readonly BuilderItem[],
  mode: LayoutMode = 'desktop',
  override?: SpanOverride | null,
): LayoutRow[] => {
  const present = items.filter((item): item is BuilderItem => !!item);
  const original = new Map<BuilderItem, BuilderItem>();
  const effective = present.map((item) => {
    const next =
      override && override.id === item.id && override.mode === mode && !isGroup(item)
        ? withLayout(item, sdWithSpan(layoutOf(item), mode, override.span))
        : item;
    original.set(next, item);
    return next;
  });
  return sdPackRows(effective, mode).map((row) => {
    const members = row.map((cell) => original.get(cell.element) ?? cell.element);
    return {
      key: members[0]!.id,
      kind: row.length === 1 && isGroup(members[0]!) ? 'group' : 'fields',
      items: members,
      used: row.reduce((sum, cell) => sum + cell.span, 0),
    };
  });
};

// ──────────────────────────────────────────────────────────────────────────────
// Drop intent & planning
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Where something goes, by ids of the document and not by position:
 * - `row`: a new row before the row `beforeRowKey` (`null`: at the end of the container);
 * - `inline`: into the row `rowKey`, before `beforeItemId` (`null`: at its end).
 */
export type DropIntent =
  | { readonly kind: 'row'; readonly parentId: ContainerId; readonly beforeRowKey: string | null }
  | {
      readonly kind: 'inline';
      readonly parentId: ContainerId;
      readonly rowKey: string;
      readonly beforeItemId: string | null;
    };

/** What is dropped: a new element of the palette, or one of the document by id. */
export type DragSubject =
  { readonly kind: 'new'; readonly item: BuilderItem } | { readonly kind: 'move'; readonly id: string };

export type DropRejectReason = 'not-found' | 'nested-group' | 'row-full' | 'invalid';

export interface DropPlan {
  readonly doc: BuilderDocument;
  /** The id of the element, new or moved. */
  readonly itemId: string;
  /** False when it is already there. That makes no undo step. */
  readonly changed: boolean;
  /** How often `newRow` was set to keep the rows that the user sees. */
  readonly insertedRowStarts: number;
}

export type DropResult =
  { readonly ok: true; readonly plan: DropPlan } | { readonly ok: false; readonly reason: DropRejectReason };

/**
 * Whether two lists hold the same elements. It compares only those that are not the same object: `planDrop` runs for every
 * new target of a drag, and 300 fields as text take about 10 ms.
 */
const sameSequence = (left: readonly BuilderItem[], right: readonly BuilderItem[]): boolean =>
  left.length === right.length &&
  left.every(
    (item, index) =>
      item === right[index] ||
      sdStableStringify(comparable(item)) === sdStableStringify(comparable(right[index]!)),
  );

/** An empty layout is the same as none. */
const comparable = (item: BuilderItem): BuilderItem => {
  const layout = layoutOf(item);
  return layout && !Object.keys(layout).length ? withLayout(item, {}) : item;
};

/** The row that holds `id`. */
const rowOf = (rows: readonly LayoutRow[], id: string): LayoutRow | undefined =>
  rows.find((row) => row.items.some((item) => item.id === id));

/** Whether the row of `subjectId` holds exactly `expected`. */
const rowMembersEqual = (
  rows: readonly LayoutRow[],
  subjectId: string,
  expected: ReadonlySet<string>,
): boolean => {
  const row = rowOf(rows, subjectId);
  if (!row || row.kind !== 'fields') return false;
  if (row.items.length !== expected.size) return false;
  return row.items.every((item) => expected.has(item.id));
};

/** Whether the element at `index` starts a row. The end of the list counts as one. */
const startsRow = (sequence: readonly BuilderItem[], rows: readonly LayoutRow[], index: number): boolean => {
  const next = sequence[index];
  if (!next) return true;
  const row = rowOf(rows, next.id);
  return !!row && row.key === next.id;
};

/** The first element of the row after the one that holds `id`, with the key of that row. */
const rowStartAfter = (
  rows: readonly LayoutRow[],
  id: string,
): { readonly id: string; readonly rowKey: string } | null => {
  const index = rows.findIndex((row) => row.items.some((member) => member.id === id));
  const next = index >= 0 ? rows[index + 1] : undefined;
  return next?.items[0] ? { id: next.items[0].id, rowKey: next.key } : null;
};

/**
 * Lets the element at `index` start a row, with `newRow` when it would move up. Changes `sequence`, a list of the command
 * itself, and returns how often `newRow` was set.
 */
export const ensureRowStart = (
  sequence: BuilderItem[],
  index: number,
  mode: LayoutMode = 'desktop',
): number => {
  if (index <= 0 || index >= sequence.length) return 0;
  if (startsRow(sequence, buildRows(sequence, mode), index)) return 0;
  sequence[index] = withNewRow(sequence[index]!, true);
  return 1;
};

/** Keeps `keep` at the start of its row in `sequence`. Returns how often `newRow` was set. */
const keepRowStart = (
  sequence: BuilderItem[],
  keep: { readonly id: string } | null,
  mode: LayoutMode,
): number => {
  if (!keep) return 0;
  const position = sequence.findIndex((candidate) => candidate.id === keep.id);
  return position > 0 ? ensureRowStart(sequence, position, mode) : 0;
};

/**
 * Plans a drop, for the indicator of a drag and for the change. Returns the new document, or why it cannot go there.
 * No other field shrinks to make room: a full row gives `row-full`.
 */
export const planDrop = (
  doc: BuilderDocument,
  intent: DropIntent,
  subject: DragSubject,
  mode: LayoutMode = 'desktop',
): DropResult => {
  const index = indexDocument(doc);
  const moving = subject.kind === 'move' ? index.get(subject.id) : undefined;
  if (subject.kind === 'move' && !moving) return { ok: false, reason: 'not-found' };
  const item = subject.kind === 'move' ? moving!.item : subject.item;
  if (!item?.id) return { ok: false, reason: 'invalid' };
  if (subject.kind === 'new' && index.has(item.id)) return { ok: false, reason: 'invalid' };

  const parentId = intent.parentId;
  if (parentId !== null) {
    const parent = index.get(parentId);
    if (!parent || !isGroup(parent.item) || parent.parentId !== null)
      return { ok: false, reason: 'not-found' };
    // Groups do not nest, and a group cannot go into itself.
    if (isGroup(item) || parentId === item.id) return { ok: false, reason: 'nested-group' };
  }
  if (isGroup(item) && intent.kind === 'inline') return { ok: false, reason: 'invalid' };

  // In a row that is there, an old `newRow` would part the element from it. The steps below set it again where needed. In a
  // row of its own the flag stays.
  let placed = intent.kind === 'inline' ? withNewRow(item, false) : item;
  const sameContainer = !!moving && moving.parentId === parentId;
  // When an element leaves its row, the row after it could move up into the space, although nobody touched it. Keep its
  // start.
  const sourceRows = moving ? buildRows(childrenOf(doc, moving.parentId), mode) : [];
  const keep = moving ? rowStartAfter(sourceRows, item.id) : null;
  // When the element started its row, the next one in that row starts it now. That one must not move up either.
  const ownRow = rowOf(sourceRows, item.id);
  const ownNext =
    ownRow && ownRow.key === item.id && ownRow.items.length > 1
      ? { id: ownRow.items[1]!.id, rowKey: ownRow.key }
      : null;
  let keptStarts = 0;
  // Take the element out first and build the target from that document. From the old one, the old group would still hold it
  // and it would show twice.
  let base = doc;
  if (moving && !sameContainer) {
    const trimmed = childrenOf(doc, moving.parentId).filter((candidate) => candidate.id !== item.id);
    keptStarts = keepRowStart(trimmed, ownNext, mode) + keepRowStart(trimmed, keep, mode);
    base = withChildren(doc, moving.parentId, trimmed);
  }
  const original = childrenOf(base, parentId);
  const originalRows = buildRows(original, mode);
  const withoutSubject = original.filter((candidate) => candidate.id !== item.id);

  const positionOf = (id: string) => withoutSubject.findIndex((candidate) => candidate.id === id);
  let insertAt: number;
  let expectedRow: Set<string> | null = null;
  if (intent.kind === 'row') {
    if (intent.beforeRowKey === null) insertAt = withoutSubject.length;
    else {
      const row = originalRows.find((candidate) => candidate.key === intent.beforeRowKey);
      if (!row) return { ok: false, reason: 'not-found' };
      const members = row.items.filter((member) => member.id !== item.id);
      // In a row of its own, "before this row" is where it already is.
      insertAt = members.length
        ? positionOf(members[0]!.id)
        : sameContainer
          ? moving!.index
          : withoutSubject.length;
    }
  } else {
    const row = originalRows.find((candidate) => candidate.key === intent.rowKey);
    if (!row || row.kind !== 'fields') return { ok: false, reason: 'not-found' };
    const others = row.items.filter((member) => member.id !== item.id);
    const used = others.reduce((sum, member) => sum + itemSpan(member, mode), 0);
    const available = GRID_COLUMNS - used;
    if (subject.kind === 'new' && !isGroup(item)) {
      // A new field fills what is free in the row at this level.
      if (available < MIN_INLINE_SPAN) return { ok: false, reason: 'row-full' };
      placed = withLayout(placed, sdWithSpan(layoutOf(placed), mode, available));
    } else if (used + itemSpan(item, mode) > GRID_COLUMNS) return { ok: false, reason: 'row-full' };
    if (intent.beforeItemId && intent.beforeItemId !== item.id) {
      insertAt = positionOf(intent.beforeItemId);
      if (insertAt < 0 || !others.some((member) => member.id === intent.beforeItemId))
        return { ok: false, reason: 'not-found' };
    } else if (intent.beforeItemId === item.id) {
      insertAt = sameContainer ? moving!.index : withoutSubject.length;
    } else {
      const last = others[others.length - 1];
      insertAt = last ? positionOf(last.id) + 1 : sameContainer ? moving!.index : withoutSubject.length;
    }
    expectedRow = new Set([...others.map((member) => member.id), item.id]);
  }
  if (insertAt < 0) return { ok: false, reason: 'not-found' };

  // Tries what sets the fewest flags first: `newRow` on the element, and on (row) or off (inline) on the one after it. Takes
  // the first that gives the rows the user asked for.
  const variants: [boolean, boolean][] = [
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ];
  let chosen: { sequence: BuilderItem[]; starts: number } | null = null;
  for (const [startPlaced, adjustNext] of variants) {
    const sequence = [...withoutSubject];
    sequence.splice(insertAt, 0, startPlaced ? withNewRow(placed, true) : placed);
    const following = sequence[insertAt + 1];
    if (adjustNext) {
      if (!following) continue;
      sequence[insertAt + 1] = withNewRow(following, intent.kind === 'row');
    }
    // Before the first element of the kept row, the dropped element becomes its start.
    const headOf = (held: { readonly id: string; readonly rowKey: string } | null) =>
      intent.kind === 'inline' && held && intent.rowKey === held.rowKey && intent.beforeItemId === held.id
        ? item.id
        : held?.id;
    const ownNextId = headOf(ownNext);
    const keepId = headOf(keep);
    const kept = sameContainer
      ? (ownNextId ? keepRowStart(sequence, { id: ownNextId }, mode) : 0) +
        (keepId ? keepRowStart(sequence, { id: keepId }, mode) : 0)
      : 0;
    const rows = buildRows(sequence, mode);
    let valid: boolean;
    if (intent.kind === 'row') {
      const row = rowOf(rows, item.id);
      const alone = !!row && row.items.length === 1 && row.items[0]!.id === item.id;
      valid = alone && startsRow(sequence, rows, insertAt + 1);
    } else {
      valid = rowMembersEqual(rows, item.id, expectedRow!);
    }
    if (valid) {
      chosen = {
        sequence,
        starts: (startPlaced ? 1 : 0) + (adjustNext && intent.kind === 'row' ? 1 : 0) + kept + keptStarts,
      };
      break;
    }
  }
  if (!chosen) return { ok: false, reason: intent.kind === 'inline' ? 'row-full' : 'invalid' };

  const next = withChildren(base, parentId, chosen.sequence);
  const changed = !(sameContainer && sameSequence(original, chosen.sequence));
  return {
    ok: true,
    plan: { doc: changed ? next : doc, itemId: item.id, changed, insertedRowStarts: chosen.starts },
  };
};

// From a position to a place. Positions count from the content of the canvas, also when it is scrolled.

export interface GeoRect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface GeoItem extends GeoRect {
  readonly id: string;
}

export interface GeoRow extends GeoRect {
  readonly key: string;
  readonly items: readonly GeoItem[];
}

export interface GeoContainer extends GeoRect {
  readonly parentId: ContainerId;
  readonly rows: readonly GeoRow[];
}

export interface CanvasGeometry {
  /** The page. */
  readonly root: GeoContainer;
  /** The bodies of the groups. */
  readonly groups: readonly GeoContainer[];
}

export interface HitSubject {
  readonly id?: string;
  readonly isGroup: boolean;
  readonly span: number;
  /**
   * A new field from the palette goes into a row with at least `MIN_INLINE_SPAN` free columns and fills them.
   */
  readonly adaptive?: boolean;
}

export interface HitResult {
  readonly intent: DropIntent | null;
  /** Why another place was taken than the one under the pointer. The user gets a hint. */
  readonly hint?: 'row-full' | 'nested-group';
}

const inside = (rect: GeoRect, x: number, y: number) =>
  x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;

/** The part of a row at its upper and lower edge that stands for a new row. */
const ROW_EDGE_RATIO = 0.25;

/** The place for a position of the pointer. There is exactly one, and `planDrop` still checks it. */
export const hitTest = (
  geometry: CanvasGeometry,
  rowsOf: (parentId: ContainerId) => readonly LayoutRow[],
  x: number,
  y: number,
  subject: HitSubject,
  mode: LayoutMode = 'desktop',
): HitResult => {
  if (!inside(geometry.root, x, y)) return { intent: null };
  let container: GeoContainer = geometry.root;
  let hint: HitResult['hint'];
  const group = geometry.groups.find((candidate) => inside(candidate, x, y));
  if (group) {
    if (subject.isGroup) hint = 'nested-group';
    else container = group;
  }
  const logicalRows = rowsOf(container.parentId);
  const geoRows = container.rows;
  if (!geoRows.length || !logicalRows.length)
    return { intent: { kind: 'row', parentId: container.parentId, beforeRowKey: null }, hint };

  const rowIntent = (beforeRowKey: string | null): DropIntent => ({
    kind: 'row',
    parentId: container.parentId,
    beforeRowKey,
  });
  const nextKey = (position: number) => geoRows[position + 1]?.key ?? null;

  for (const [position, geoRow] of geoRows.entries()) {
    if (y < geoRow.top) return { intent: rowIntent(geoRow.key), hint };
    if (y > geoRow.bottom) continue;
    const logical = logicalRows.find((row) => row.key === geoRow.key);
    const height = Math.max(1, geoRow.bottom - geoRow.top);
    const ratio = (y - geoRow.top) / height;
    const upperHalf = ratio < 0.5;
    if (!logical || logical.kind !== 'fields' || subject.isGroup) {
      return { intent: rowIntent(upperHalf ? geoRow.key : nextKey(position)), hint };
    }
    if (ratio < ROW_EDGE_RATIO) return { intent: rowIntent(geoRow.key), hint };
    if (ratio > 1 - ROW_EDGE_RATIO) return { intent: rowIntent(nextKey(position)), hint };
    const others = logical.items.filter((item) => item.id !== subject.id);
    const used = others.reduce((sum, item) => sum + itemSpan(item, mode), 0);
    const needed = subject.adaptive ? MIN_INLINE_SPAN : subject.span;
    if (used + needed > GRID_COLUMNS) {
      return { intent: rowIntent(upperHalf ? geoRow.key : nextKey(position)), hint: 'row-full' };
    }
    const geoOthers = geoRow.items.filter((item) => item.id !== subject.id);
    const before = geoOthers.find((item) => x < (item.left + item.right) / 2);
    return {
      intent: {
        kind: 'inline',
        parentId: container.parentId,
        rowKey: geoRow.key,
        beforeItemId: before?.id ?? null,
      },
      hint,
    };
  }
  return { intent: rowIntent(null), hint };
};
