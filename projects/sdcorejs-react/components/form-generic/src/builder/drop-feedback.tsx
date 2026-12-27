// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/canvas/drop-feedback), MIT.
import { useSyncExternalStore } from 'react';
import { GlyphInfo } from '../../../icon/src/lucide.js';
import { useBuilder, useBuilderText, useBuilderValue, type BuilderText } from './state/builder-context.js';
import type { CanvasGeometry, DropIntent, GeoRect } from './state/builder-layout.js';
import { itemLabel, type PaletteTranslate } from './state/builder-palette.js';
import type { BuilderDragState, FormBuilderStore } from './state/builder-store.js';

/** The space around a group in its row. */
const GROUP_PADDING = 6;
const INSET = 8;

interface Indicator {
  readonly kind: 'row' | 'inline';
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly label: string;
}

/** The frame of the group that takes the element. */
function targetOf(intent: DropIntent, { root }: CanvasGeometry): GeoRect | null {
  const row = intent.parentId === null ? undefined : root.rows.find(({ key }) => key === intent.parentId);
  if (!row) return null;
  return {
    left: row.left + GROUP_PADDING,
    top: row.top + GROUP_PADDING,
    right: row.right - GROUP_PADDING,
    bottom: row.bottom - GROUP_PADDING,
  };
}

function indicatorOf(
  { hint, subject }: BuilderDragState,
  intent: DropIntent,
  geometry: CanvasGeometry,
  store: FormBuilderStore,
  { t, tx }: { t: PaletteTranslate; tx: BuilderText },
): Indicator | null {
  const { parentId } = intent;
  const container =
    parentId === null ? geometry.root : geometry.groups.find((group) => group.parentId === parentId);
  if (!container) return null;
  const { rows } = container;
  const group = parentId && store.index().get(parentId)?.item;
  const into = group ? tx('drop.into-group', { label: itemLabel(group, t) }) : '';
  if (intent.kind === 'row') {
    const first = rows[0];
    const last = rows.at(-1);
    let top: number;
    if (!first || !last) top = container.top + INSET;
    else if (intent.beforeRowKey === null) top = last.bottom + 2;
    else {
      const index = rows.findIndex(({ key }) => key === intent.beforeRowKey);
      const row = rows[index];
      if (!row) return null;
      const before = rows[index - 1];
      top = before ? (before.bottom + row.top) / 2 : row.top - 2;
    }
    const { left, right } = first ?? container;
    return {
      kind: 'row',
      left: left + INSET,
      top: top - 1,
      width: Math.max(24, right - left - INSET * 2),
      height: 3,
      label: hint === 'row-full' ? tx('drop.row-full') : parentId ? into : tx('drop.new-row'),
    };
  }
  const row = rows.find(({ key }) => key === intent.rowKey);
  if (!row) return null;
  const items = row.items.filter(({ id }) => subject.kind !== 'move' || id !== subject.id);
  const before = items.find(({ id }) => id === intent.beforeItemId);
  return {
    kind: 'inline',
    left: (before ? before.left : (items.at(-1)?.right ?? row.left)) - 1.5,
    top: row.top + 4,
    width: 3,
    height: Math.max(24, row.bottom - row.top - 8),
    label: parentId ? into : tx('drop.inline'),
  };
}

const place = (left: number, top: number, width: number, height: number) => ({
  transform: `translate(${left}px, ${top}px)`,
  width,
  height,
});

/**
 * The line where the element would go, and the frame of the group that would take it, from the same places that a drop
 * uses. It lies over the part that scrolls, so that a step of the pointer renders these two boxes and nothing else.
 */
export function DropIndicator() {
  const { store, drag } = useBuilder();
  const texts = useBuilderText();
  const state = useBuilderValue((s) => s.state.drag);
  const { geometry, left, top } = useSyncExternalStore(drag.subscribe, drag.view, drag.view);
  const intent = state?.intent;
  const target = intent && geometry && targetOf(intent, geometry);
  const line = intent && geometry && indicatorOf(state, intent, geometry, store, texts);
  return (
    <div className="sd-form-builder__drop" aria-hidden="true">
      {target && (
        <div
          className="sd-form-builder__drop-target"
          style={place(
            target.left - left,
            target.top - top,
            target.right - target.left,
            target.bottom - target.top,
          )}
        />
      )}
      {line && (
        <div
          className="sd-form-builder__drop-line"
          data-kind={line.kind}
          style={place(line.left - left, line.top - top, line.width, line.height)}
        >
          {line.label && <span className="sd-form-builder__drop-label">{line.label}</span>}
        </div>
      )}
    </div>
  );
}

/** Why the element goes to another place, or that a drop here changes nothing. Read out during a drag. */
export function DropStatus() {
  const { tx } = useBuilderText();
  const drag = useBuilderValue((s) => s.state.drag);
  if (!drag) return null;
  const hint =
    drag.hint === 'nested-group'
      ? tx('drop.nested-group')
      : !drag.intent
        ? tx('drop.cancel')
        : drag.hint === 'row-full'
          ? tx('drop.row-full')
          : '';
  return (
    <div className="sd-form-builder__drop" data-status="true">
      <div className="sd-form-builder__drop-status" role="status" data-empty={!hint || undefined}>
        <GlyphInfo aria-hidden="true" />
        <span>{hint}</span>
      </div>
    </div>
  );
}
