// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/services/table-reorder), MIT.
import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { glyph } from '../../icon/src/glyph.js';
import { GlyphGripVertical } from '../../icon/src/lucide.js';
import type { TableRow } from './table-data.js';
import type { RowGroup, RowLine } from './table-lines.js';
import type { SdTableOption } from './table.types.js';
import { useReorder } from './use-reorder.js';

/**
 * Drag the rows of a page into another order. A tree moves a root with everything below it, and a row stays in its
 * group.
 */
export function useRowOrder<T>({
  option,
  rows,
  groups,
  list,
  label,
  autoId,
  reorder,
}: {
  option: SdTableOption<T>;
  /** The rows of the page, without the children of a tree. */
  rows: readonly TableRow<T>[];
  groups?: readonly RowGroup<T>[];
  list: RefObject<HTMLElement | null>;
  label: (row: TableRow<T>) => string;
  autoId: string;
  /** Show the page in this order. */
  reorder: (rows: TableRow<T>[]) => void;
}) {
  const { t } = useSdI18n();
  const { rowReorder } = option;
  // The order on screen: the rows of a group stand together.
  const shown = groups?.flatMap((group) => group.rows) ?? rows;
  const latest = useRef(shown);
  useEffect(() => {
    latest.current = shown;
  });
  const siblings = (key: string) =>
    (groups?.find((group) => group.rows.some((row) => row.key === key))?.rows ?? shown).map((row) => row.key);
  const drag = useReorder({
    list,
    keys: siblings,
    label: (key) => {
      const row = shown.find((item) => item.key === key);
      return row ? label(row) : '';
    },
    order(keys) {
      // Only the places of these rows change hands.
      const moved = new Set(keys);
      const byKey = new Map(latest.current.map((row) => [row.key, row]));
      let next = 0;
      const ordered = latest.current.map((row) => (moved.has(row.key) ? byKey.get(keys[next++]!)! : row));
      latest.current = ordered;
      reorder(ordered);
    },
    onDrop(key, before) {
      const after = latest.current;
      const to = after.findIndex((row) => row.key === key);
      const own = after.filter((row) => before.includes(row.key)).map((row) => row.key);
      const from = to + before.indexOf(key) - own.indexOf(key);
      if (to < 0 || from === to) return;
      rowReorder?.onChange?.(
        after.map((row) => row.item),
        after[to]!.item,
        from,
        to,
      );
    },
  });
  if (!rowReorder?.enabled) return;
  function handle({ row, level }: RowLine<T>): ReactNode {
    if (level > 0) return null;
    const index = shown.indexOf(row);
    const { onPointerDown, onKeyDown, onBlur } = drag.handle(row.key);
    const name = t('core.component.table.mobile.reorder');
    const fixed = !!rowReorder?.disabled?.(row.item, index);
    return (
      <button
        type="button"
        className="sd-table__handle"
        title={name}
        aria-label={name + ': ' + label(row)}
        disabled={fixed}
        data-autoid={autoId ? autoId + '-reorder-' + row.key.slice(row.key.indexOf(':') + 1) : undefined}
        // A disabled button still gets pointer events.
        onPointerDown={fixed ? undefined : onPointerDown}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
      >
        {glyph(rowReorder?.icon) ?? <GlyphGripVertical />}
      </button>
    );
  }
  return {
    handle,
    held: drag.held,
    /** For a live region. */
    message: drag.message,
  };
}
