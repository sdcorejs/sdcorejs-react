// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/canvas/canvas), MIT.
import {
  memo,
  useEffect,
  useRef,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { SdButton, SdButtonItem, SdButtonItemDivider } from '../../../button/index.js';
import { glyph } from '../../../icon/src/glyph.js';
import {
  GlyphArrowDown,
  GlyphArrowUp,
  GlyphChevronDown,
  GlyphChevronUp,
  GlyphCopy,
  GlyphCornerDownLeft,
  GlyphEyeOff,
  GlyphFolderInput,
  GlyphGripVertical,
  GlyphInbox,
  GlyphLayoutGrid,
  GlyphLogOut,
  GlyphEllipsisVertical,
  GlyphPlus,
  GlyphTrash2,
  GlyphUngroup,
  GlyphZap,
} from '../../../icon/src/lucide.js';
import { sdSpanSource } from '../layout/form-generic-layout.js';
import type { SdFormGenericGroup } from '../models/form-generic-schema.model.js';
import { DropIndicator, DropStatus } from './drop-feedback.js';
import { FieldPreview } from './field-preview.js';
import { useBuilder, useBuilderText, useBuilderValue } from './state/builder-context.js';
import {
  canDuplicate,
  isGroup,
  isUnknown,
  type BuilderItem,
  type ContainerId,
} from './state/builder-document.js';
import {
  GRID_COLUMNS,
  itemSpan,
  layoutOf,
  type CanvasGeometry,
  type GeoContainer,
  type GeoRow,
  type LayoutRow,
} from './state/builder-layout.js';
import { itemIcon, itemLabel, itemTypeLabelKey } from './state/builder-palette.js';
import { startResize } from './state/builder-resize.js';

interface Flags {
  readonly hidden?: boolean;
  readonly validation?: { readonly required?: boolean };
}
const flagsOf = (item: BuilderItem) => item as unknown as Flags;

/** Selecting, the keys of a card, and dragging it. */
function useCard(item: BuilderItem) {
  const { store, drag, remove } = useBuilder();
  const { t, tx } = useBuilderText();
  const selected = useBuilderValue((s) => s.state.selectedId === item.id);
  const moving = useBuilderValue(({ state: { drag: held } }) =>
    held?.subject.kind === 'move' ? held.subject.id === item.id : false,
  );
  const label = itemLabel(item, t);
  const type = t(itemTypeLabelKey(item));
  const { hidden, validation } = flagsOf(item);
  // A static element without a text is called by its type already.
  const name = [
    label,
    type !== label && type,
    validation?.required && tx('required'),
    hidden && tx('hidden'),
  ].filter(Boolean);

  function arm(event: ReactPointerEvent) {
    drag.arm(event.nativeEvent, {
      subject: () => ({ kind: 'move', id: item.id }),
      label,
      icon: itemIcon(item),
      isGroup: isGroup(item),
      span: itemSpan(item, store.state.viewport),
    });
  }
  function onKeyDown(event: KeyboardEvent) {
    if (event.target !== event.currentTarget) return;
    const { key } = event;
    if (key === 'Enter' || key === ' ') store.select(item.id);
    else if (key === 'Delete' || key === 'Backspace') remove(item.id);
    else if (event.altKey && (key === 'ArrowUp' || key === 'ArrowDown')) {
      store.moveBy(item.id, key === 'ArrowUp' ? -1 : 1);
      store.requestFocus(item.id);
    } else if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === 'd') {
      const copy = store.duplicate(item.id);
      if (copy) store.requestFocus(copy);
    } else if (key === 'Escape' && store.state.selectedId) {
      event.stopPropagation();
      store.select(null);
    } else return;
    event.preventDefault();
  }
  return {
    selected,
    moving,
    label,
    arm,
    // Lies over what it selects and holds nothing itself: a drawing does not belong in the name of a button.
    card: {
      className: 'sd-form-builder__surface',
      'data-fb-card': '',
      role: 'button',
      tabIndex: 0,
      'aria-pressed': selected,
      'aria-label': name.join(', '),
      // A finger scrolls the canvas. It drags with the handle.
      onPointerDown: (event: ReactPointerEvent) => event.pointerType !== 'touch' && arm(event),
      onClick: () => store.select(item.id),
      onKeyDown,
    },
  };
}

function Grip({ arm }: { arm: (event: ReactPointerEvent) => void }) {
  const { tx } = useBuilderText();
  return (
    <button
      type="button"
      className="sd-form-builder__tool"
      data-grip="true"
      tabIndex={-1}
      aria-label={tx('move-handle')}
      title={tx('move-handle')}
      onPointerDown={arm}
    >
      <GlyphGripVertical />
    </button>
  );
}

function ItemMenu({ item, label }: { item: BuilderItem; label: string }) {
  const { store, remove } = useBuilder();
  const { t, tx } = useBuilderText();
  const location = useBuilderValue((s) => s.index().get(item.id));
  const groups = useBuilderValue((s) => s.groups());
  const siblings = useBuilderValue((s) => s.childrenOf(location?.parentId ?? null).length);
  const index = location?.index ?? 0;
  const parentId = location?.parentId ?? null;
  const others = isGroup(item) ? [] : groups.filter(({ id }) => id !== parentId);
  return (
    <SdButton
      type="text"
      color="secondary"
      size="sm"
      prefixIcon={<GlyphEllipsisVertical />}
      tooltip={`${tx('more-actions')}: ${label}`}
    >
      <SdButtonItem
        prefixIcon={<GlyphArrowUp />}
        disabled={index <= 0}
        onClick={() => store.moveBy(item.id, -1)}
      >
        {tx('move-up')}
      </SdButtonItem>
      <SdButtonItem
        prefixIcon={<GlyphArrowDown />}
        disabled={index >= siblings - 1}
        onClick={() => store.moveBy(item.id, 1)}
      >
        {tx('move-down')}
      </SdButtonItem>
      {others.length > 0 && <SdButtonItemDivider title={tx('move-into-group')} />}
      {others.map((group) => (
        <SdButtonItem
          key={group.id}
          prefixIcon={<GlyphFolderInput />}
          onClick={() => store.moveTo(item.id, group.id)}
        >
          {itemLabel(group, t)}
        </SdButtonItem>
      ))}
      {parentId && (
        <SdButtonItem prefixIcon={<GlyphLogOut />} onClick={() => store.moveTo(item.id, null)}>
          {tx('move-out-of-group')}
        </SdButtonItem>
      )}
      {!isUnknown(item) && <SdButtonItemDivider />}
      {isGroup(item) ? (
        <SdButtonItem
          prefixIcon={<GlyphUngroup />}
          disabled={!item.elements?.length}
          onClick={() => store.ungroup(item.id)}
        >
          {tx('ungroup')}
        </SdButtonItem>
      ) : (
        !isUnknown(item) && (
          <SdButtonItem
            checked={!!layoutOf(item)?.newRow}
            onClick={() => store.setNewRow(item.id, !layoutOf(item)?.newRow)}
          >
            {tx('new-row')}
          </SdButtonItem>
        )
      )}
      {canDuplicate(item) && (
        <SdButtonItem prefixIcon={<GlyphCopy />} onClick={() => store.duplicate(item.id)}>
          {tx('duplicate')}
        </SdButtonItem>
      )}
      <SdButtonItem prefixIcon={<GlyphTrash2 />} color="error" onClick={() => remove(item.id)}>
        {tx('delete')}
      </SdButtonItem>
    </SdButton>
  );
}

/** The width in columns of the device on show, and where it comes from. */
function SpanBadge({ item, span }: { item: BuilderItem; span: number }) {
  const { tx } = useBuilderText();
  const viewport = useBuilderValue((s) => s.state.viewport);
  const inherited = viewport !== 'desktop' && sdSpanSource(layoutOf(item), viewport) !== 'own';
  return (
    <span className="sd-form-builder__span" aria-hidden="true">
      {`${span}/${GRID_COLUMNS}`}
      {inherited && ` · ${tx(viewport === 'tablet' ? 'span.follow-desktop' : 'span.default')}`}
    </span>
  );
}

/**
 * A field in its row. The card is the button that selects it and holds a drawing only. Its commands are beside the card,
 * and only for the selected field: a menu for each of 300 fields would slow down every step of a drag.
 */
const Cell = memo(function Cell({ item }: { item: BuilderItem }) {
  const { store, remove } = useBuilder();
  const { tx } = useBuilderText();
  const { selected, moving, label, arm, card } = useCard(item);
  const span = useBuilderValue((s) => itemSpan(item, s.state.viewport, s.state.resize));
  const resizing = useBuilderValue((s) => s.state.resize?.id === item.id);
  const cell = useRef<HTMLDivElement>(null);
  const unknown = isUnknown(item);
  return (
    <div
      ref={cell}
      className="sd-form-builder__cell"
      data-fb-item={item.id}
      data-selected={selected || undefined}
      data-moving={moving || undefined}
      data-hidden={flagsOf(item).hidden || undefined}
      data-unknown={unknown || undefined}
      data-resizing={resizing || undefined}
      style={{ width: `${(span / GRID_COLUMNS) * 100}%` }}
    >
      <div className="sd-form-builder__card">
        <div aria-hidden="true">
          <FieldPreview item={item} />
        </div>
        <div {...card} />
      </div>
      {layoutOf(item)?.newRow && (
        <span className="sd-form-builder__new-row" aria-hidden="true" title={tx('new-row')}>
          <GlyphCornerDownLeft />
        </span>
      )}
      {selected && (
        <div className="sd-form-builder__tools">
          <Grip arm={arm} />
          {!unknown && (
            <button
              type="button"
              className="sd-form-builder__tool"
              aria-label={`${tx('duplicate')}: ${label}`}
              title={tx('duplicate')}
              onClick={() => store.duplicate(item.id)}
            >
              <GlyphCopy />
            </button>
          )}
          <button
            type="button"
            className="sd-form-builder__tool"
            data-danger="true"
            aria-label={`${tx('delete')}: ${label}`}
            title={tx('delete')}
            onClick={() => remove(item.id)}
          >
            <GlyphTrash2 />
          </button>
          <ItemMenu item={item} label={label} />
        </div>
      )}
      {/* With the keyboard the width changes in the panel of properties. */}
      {!unknown && (
        <div
          className="sd-form-builder__resize"
          aria-hidden="true"
          title={tx('resize-handle')}
          onPointerDown={(event) => cell.current && startResize(event.nativeEvent, item, cell.current, store)}
        />
      )}
      {!unknown && (selected || resizing) && <SpanBadge item={item} span={span} />}
    </div>
  );
});

const Group = memo(function Group({ group }: { group: SdFormGenericGroup }) {
  const { store } = useBuilder();
  const { tx } = useBuilderText();
  const { selected, moving, label, arm, card } = useCard(group);
  const collapsed = useBuilderValue((s) => s.state.collapsed.has(group.id));
  const rows = useBuilderValue((s) => s.rowsOf(group.id));
  const count = group.elements?.length ?? 0;
  const { rules } = group;
  return (
    <div
      className="sd-form-builder__group"
      data-fb-item={group.id}
      data-selected={selected || undefined}
      data-moving={moving || undefined}
      data-hidden={flagsOf(group).hidden || undefined}
    >
      <div className="sd-form-builder__group-head">
        <Grip arm={arm} />
        <div className="sd-form-builder__group-title">
          <div {...card} />
          <span className="sd-form-builder__group-icon" data-color={group.color || 'primary'}>
            {glyph(group.icon || 'category')}
          </span>
          <span className="sd-form-builder__group-label">{label}</span>
          <span className="sd-form-builder__group-count">{tx('group-fields', { count })}</span>
          {flagsOf(group).hidden && (
            <span className="sd-form-builder__chip">
              <GlyphEyeOff />
              {tx('hidden')}
            </span>
          )}
          {(rules?.visible || rules?.hidden) && (
            <span className="sd-form-builder__chip" data-accent="true">
              <GlyphZap />
              {tx('conditional')}
            </span>
          )}
        </div>
        <button
          type="button"
          className="sd-form-builder__tool"
          aria-expanded={!collapsed}
          aria-label={`${tx(collapsed ? 'expand' : 'collapse')}: ${label}`}
          title={tx(collapsed ? 'expand' : 'collapse')}
          onClick={() => store.toggleCollapsed(group.id)}
        >
          {collapsed ? <GlyphChevronDown /> : <GlyphChevronUp />}
        </button>
        <ItemMenu item={group} label={label} />
      </div>
      {!collapsed && (
        <div className="sd-form-builder__group-body" data-fb-group-body={group.id}>
          <Rows parentId={group.id} rows={rows} />
          {!count && (
            <div className="sd-form-builder__group-empty">
              <GlyphInbox />
              {tx('group-empty')}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

function Rows({ parentId, rows }: { parentId: ContainerId; rows: readonly LayoutRow[] }) {
  return (
    <div data-fb-container={parentId ?? 'root'}>
      {rows.map((row) => (
        <div
          key={row.key}
          className="sd-form-builder__row"
          data-group={row.kind === 'group' || undefined}
          data-fb-row={row.key}
        >
          {row.items.map((item): ReactNode =>
            isGroup(item) ? <Group key={item.id} group={item} /> : <Cell key={item.id} item={item} />,
          )}
        </div>
      ))}
    </div>
  );
}

/** The places of rows, elements and groups in the content of `scroller`. */
function measure(scroller: HTMLElement, page: HTMLElement): CanvasGeometry {
  const origin = scroller.getBoundingClientRect();
  const x = scroller.scrollLeft - origin.left;
  const y = scroller.scrollTop - origin.top;
  const rect = (element: Element) => {
    const box = element.getBoundingClientRect();
    return { left: box.left + x, right: box.right + x, top: box.top + y, bottom: box.bottom + y };
  };
  const rowsIn = (container: Element | null): GeoRow[] =>
    [...(container?.querySelectorAll(':scope > [data-fb-row]') ?? [])].map((row) => ({
      key: row.getAttribute('data-fb-row') ?? '',
      ...rect(row),
      items: [...row.querySelectorAll(':scope > [data-fb-item]')].map((item) => ({
        id: item.getAttribute('data-fb-item') ?? '',
        ...rect(item),
      })),
    }));
  return {
    root: { parentId: null, ...rect(page), rows: rowsIn(page.querySelector('[data-fb-container="root"]')) },
    groups: [...page.querySelectorAll('[data-fb-group-body]')].map((body): GeoContainer => ({
      parentId: body.getAttribute('data-fb-group-body'),
      ...rect(body),
      rows: rowsIn(body.querySelector('[data-fb-container]')),
    })),
  };
}

/** Shows an item of a list that scrolls. The page around it stays where it is. */
function showIn(scroller: HTMLElement, item: Element) {
  const frame = scroller.getBoundingClientRect();
  const box = item.getBoundingClientRect();
  const room = 20;
  const above = box.top - room - frame.top;
  const below = box.bottom + room - frame.bottom;
  const by = above < 0 ? above : below > 0 ? Math.min(below, above) : 0;
  if (by) scroller.scrollBy?.({ top: by });
}

/** The form as it is designed: one page, in the width of the device. `onAdd` leads to the list of components. */
export function Canvas({ onAdd }: { onAdd: () => void }) {
  const { store, drag } = useBuilder();
  const { tx } = useBuilderText();
  const viewport = useBuilderValue((s) => s.state.viewport);
  const rows = useBuilderValue((s) => s.rowsOf(null));
  const busy = useBuilderValue(({ state }) => (state.drag ? 'drag' : state.resize ? 'resize' : undefined));
  const request = useBuilderValue((s) => s.state.reveal);
  const scroller = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const [box, content] = [scroller.current, page.current];
    if (!box || !content) return;
    const release = drag.registerTarget({ scroller: box, measure: () => measure(box, content) });
    const observer =
      typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => drag.remeasure());
    observer?.observe(content);
    return () => {
      release();
      observer?.disconnect();
    };
  }, [drag]);

  // A request from before this canvas is done already.
  const answered = useRef(request);
  useEffect(() => {
    const box = scroller.current;
    if (!box || !request || answered.current === request) return;
    answered.current = request;
    const item = request.id && page.current?.querySelector(`[data-fb-item="${CSS.escape(request.id)}"]`);
    if (item) showIn(box, item);
    if (!request.focus) return;
    const card = item ? item.querySelector<HTMLElement>('[data-fb-card]') : null;
    (card ?? box).focus({ preventScroll: true });
  }, [request]);

  return (
    <>
      <div
        ref={scroller}
        className="sd-form-builder__canvas"
        role="region"
        tabIndex={-1}
        aria-label={tx('canvas')}
        data-busy={busy}
        onClick={(event) => {
          if (event.target === scroller.current || event.target === page.current) store.select(null);
        }}
      >
        <div ref={page} className="sd-form-builder__page" data-viewport={viewport}>
          <Rows parentId={null} rows={rows} />
          {!rows.length && (
            <div className="sd-form-builder__empty">
              <GlyphLayoutGrid />
              <div className="sd-form-builder__empty-title">{tx('empty.title')}</div>
              <div>{tx('empty.hint')}</div>
            </div>
          )}
          <button
            type="button"
            className="sd-form-builder__add"
            onClick={() => {
              store.select(null);
              onAdd();
            }}
          >
            <GlyphPlus />
            {tx('add-zone')}
          </button>
        </div>
      </div>
      <DropIndicator />
      <DropStatus />
    </>
  );
}
