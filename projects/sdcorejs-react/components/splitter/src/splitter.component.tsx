import {
  Fragment,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { declaredChildren } from '../../../core/declared-children.js';
import { fieldFlag } from '../../../forms/models/src/field-flag.js';
import { useOptionalSdServices } from '../../../services/provider.js';
import type { SdStorageService } from '../../../services/storage/index.js';
import {
  collapse,
  drag,
  expand,
  reset,
  resize,
  restore,
  sameLayout,
  toLayout,
  type Panel,
  type Panels,
} from './splitter-layout.js';
import type { SdSplitterPanelProps, SdSplitterProps, SplitterLayoutState } from './splitter.model.js';

/** Declare a panel. SdSplitter reads its properties and renders its children. */
export function SdSplitterPanel(props: SdSplitterPanelProps) {
  void props;
  return null;
}

function readLayout(storage: SdStorageService, key: string) {
  const handle = storage.create<SplitterLayoutState>(key);
  try {
    return handle.get() ?? null;
  } finally {
    handle.destroy();
  }
}
function writeLayout(storage: SdStorageService, key: string, layout: SplitterLayoutState) {
  const handle = storage.create<SplitterLayoutState>(key);
  handle.setSilent(layout);
  handle.destroy();
}

function declare(props: SdSplitterPanelProps, index: number): Panel {
  const size = props.size ?? 1;
  return {
    id: props.panelId ?? index,
    unit: props.unit ?? 'flex',
    minSize: props.minSize ?? 0,
    maxSize: props.maxSize,
    collapsible: fieldFlag(props.collapsible),
    declared: size,
    size,
    last: size,
    collapsed: false,
  };
}

/** Panels with handles to resize or fold them by pointer, touch or keyboard. */
export function SdSplitter(props: SdSplitterProps) {
  // Another key is another stored layout. Start from it instead of carrying the sizes over.
  return <Splitter key={props.storageKey} {...props} />;
}

function Splitter({
  ref,
  orientation = 'horizontal',
  storageKey,
  snapThreshold = 0.5,
  keyboardStep = 10,
  autoId,
  onResizeEnd,
  onCollapsedChange,
  onLayoutChange,
  children,
  ...props
}: SdSplitterProps) {
  const services = useOptionalSdServices();
  if (storageKey && !services) throw new Error('SdSplitter storageKey requires SdServicesProvider');
  const storage = services?.storage;
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const items = declaredChildren(children, SdSplitterPanel);
  const horizontal = orientation === 'horizontal';
  const disabled = fieldFlag(props.disabled);
  const [stored] = useState(() => (storageKey && storage ? readLayout(storage, storageKey) : null));
  const [edited, edit] = useState<Panels>([]);
  // Keep the edits of a panel while its declaration is the same. Everything else starts from storage.
  const panels: Panels = items.map((item, index): Panel => {
    const declared = declare(item.props, index);
    const current = edited.find((panel) => panel.id === declared.id);
    const base =
      current && current.unit === declared.unit && current.declared === declared.declared
        ? { ...declared, size: current.size, last: current.last, collapsed: current.collapsed }
        : restore(declared, stored);
    return { ...base, collapsed: item.props.collapsed ?? base.collapsed };
  });
  // A drag reads and writes faster than React renders.
  const live = useRef(panels);
  useLayoutEffect(() => {
    live.current = panels;
  });
  const gesture = useRef<{
    pointer: number;
    start: number;
    used: number;
    before: Panels;
    moved: boolean;
    sign: number;
  }>(undefined);
  const [dragging, setDragging] = useState(false);

  function show(next: Panels) {
    live.current = next;
    edit(next);
  }
  function commit(before: Panels) {
    const next = live.current;
    const layout = toLayout(next);
    // Folding a folded panel or setting the current layout is no news.
    if (sameLayout(layout, toLayout(before))) return layout;
    if (storageKey && storage) writeLayout(storage, storageKey, layout);
    next.forEach((panel, index) => {
      if (panel.collapsed === before[index]?.collapsed) return;
      items[index]?.props.onCollapsedChange?.(panel.collapsed);
      onCollapsedChange?.({ panelId: panel.id, collapsed: panel.collapsed });
    });
    onLayoutChange?.(layout);
    return layout;
  }
  function finish(before: Panels) {
    const layout = commit(before);
    onResizeEnd?.(layout);
  }
  function change(update: (current: Panels) => Panels) {
    const before = live.current;
    const next = update(before);
    if (next === before) return;
    show(next);
    commit(before);
  }
  function find(panel: number | string) {
    const index =
      typeof panel === 'number' && live.current[panel]
        ? panel
        : live.current.findIndex((entry) => entry.id === panel);
    if (index < 0) throw new Error(`SdSplitter has no panel "${panel}"`);
    return index;
  }
  function toggle(index: number) {
    change((current) => (current[index]?.collapsed ? expand : collapse)(current, index));
  }
  useImperativeHandle(ref, () => ({
    getLayout: () => toLayout(live.current),
    setLayout: (layout) => change((current) => current.map((panel) => restore(panel, layout))),
    resetLayout: () => change(reset),
    collapse: (panel) => change((current) => collapse(current, find(panel))),
    expand: (panel) => change((current) => expand(current, find(panel))),
    toggle: (panel) => toggle(find(panel)),
    resizePanel: (panel, size) => change((current) => resize(current, find(panel), size)),
  }));
  /** Fold or open the panel before the handle, else the one after it. */
  function toggleBeside(index: number) {
    const target = [index, index + 1].find((i) => live.current[i]?.collapsible);
    if (target !== undefined) toggle(target);
  }
  const extent = () => {
    const rect = root.current?.getBoundingClientRect();
    return (horizontal ? rect?.width : rect?.height) ?? 0;
  };
  const direction = () =>
    horizontal && root.current && getComputedStyle(root.current).direction === 'rtl' ? -1 : 1;

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture?.(event.pointerId);
    gesture.current = {
      pointer: event.pointerId,
      start: horizontal ? event.clientX : event.clientY,
      used: 0,
      before: live.current,
      moved: false,
      sign: direction(),
    };
    setDragging(true);
  }
  function onPointerMove(event: PointerEvent<HTMLDivElement>, index: number) {
    const active = gesture.current;
    if (active?.pointer !== event.pointerId) return;
    const distance = ((horizontal ? event.clientX : event.clientY) - active.start) * active.sign;
    const [next, used] = drag(live.current, index, distance - active.used, extent(), snapThreshold);
    active.used += used;
    if (next === live.current) return;
    active.moved = true;
    show(next);
  }
  function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
    const active = gesture.current;
    if (active?.pointer !== event.pointerId) return;
    gesture.current = undefined;
    setDragging(false);
    if (active.moved) finish(active.before);
  }
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>, index: number) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggleBeside(index);
      return;
    }
    const step =
      event.key === (horizontal ? 'ArrowRight' : 'ArrowDown')
        ? keyboardStep
        : event.key === (horizontal ? 'ArrowLeft' : 'ArrowUp')
          ? -keyboardStep
          : 0;
    if (!step) return;
    event.preventDefault();
    const before = live.current;
    const [next] = drag(before, index, step * direction(), extent(), snapThreshold);
    if (next === before) return;
    show(next);
    finish(before);
  }

  const weight = panels.reduce(
    (total, panel) => total + (panel.unit === 'flex' && !panel.collapsed ? panel.size : 0),
    0,
  );
  return (
    <div
      ref={root}
      className="sd-splitter"
      data-orientation={orientation}
      data-disabled={disabled}
      data-dragging={dragging}
      data-autoid={autoId ? 'components-splitter-' + autoId : undefined}
    >
      {items.map(({ key, props: item }, index) => {
        const panel = panels[index];
        if (!panel) return null;
        const next = items[index + 1]?.props;
        const locked = disabled || !fieldFlag(item.resizable, true) || !fieldFlag(next?.resizable, true);
        const share = weight > 0 ? panel.size / weight : 1;
        const pixel = panel.unit === 'px';
        return (
          <Fragment key={key}>
            <div
              id={id + index}
              className="sd-splitter__panel"
              role={item['aria-label'] ? 'group' : undefined}
              aria-label={item['aria-label']}
              data-collapsed={panel.collapsed}
              inert={panel.collapsed}
              style={{ flex: panel.collapsed ? '0 0 0px' : pixel ? `0 0 ${panel.size}px` : `${share} 1 0px` }}
            >
              {item.children}
            </div>
            {next && (
              <div
                className="sd-splitter__handle"
                role="separator"
                tabIndex={locked ? -1 : 0}
                aria-label={item['aria-label']}
                aria-controls={id + index}
                aria-orientation={horizontal ? 'vertical' : 'horizontal'}
                aria-disabled={locked || undefined}
                aria-valuemin={pixel ? panel.minSize : 0}
                aria-valuemax={pixel ? panel.maxSize : 100}
                aria-valuenow={panel.collapsed ? 0 : Math.round(pixel ? panel.size : share * 100)}
                onDoubleClick={locked ? undefined : () => toggleBeside(index)}
                onKeyDown={locked ? undefined : (event) => onKeyDown(event, index)}
                onPointerDown={locked ? undefined : onPointerDown}
                onPointerMove={(event) => onPointerMove(event, index)}
                onPointerUp={onPointerEnd}
                onPointerCancel={onPointerEnd}
              />
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
