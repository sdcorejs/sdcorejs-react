// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/state/builder-drag), MIT.
import { hitTest, itemSpan, planDrop, type CanvasGeometry, type DragSubject } from './builder-layout.js';
import type { BuilderDragState, FormBuilderStore } from './builder-store.js';

/** The canvas, to measure and to scroll. */
export interface CanvasDropTarget {
  readonly scroller: HTMLElement;
  /** The place of rows, elements and groups in the content of `scroller`. */
  measure(): CanvasGeometry;
}

export interface DragStartRequest {
  /** Called when the drag begins. The palette makes its new element here. */
  readonly subject: () => DragSubject;
  readonly label: string;
  readonly icon: string;
  readonly isGroup: boolean;
  /** The columns it would take. */
  readonly span: number;
}

/** What the indicator needs beside the state of the store. */
export interface DragView {
  readonly geometry: CanvasGeometry | null;
  /** How far the canvas is scrolled. The indicator lies outside of the part that scrolls. */
  readonly top: number;
  readonly left: number;
}

interface Session {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  x: number;
  y: number;
  readonly request: DragStartRequest;
  /** Set when the drag has begun. */
  subject?: DragSubject;
  frame?: number;
  lastKey?: string;
  stopScroll?: () => void;
}

/** A pointer that moves less than this many px is a click. */
export const DRAG_THRESHOLD = 5;
/** Near the upper and lower edge the canvas scrolls. */
const AUTOSCROLL_EDGE = 56;
const AUTOSCROLL_MAX_STEP = 18;
const AT_REST: DragView = Object.freeze({ geometry: null, top: 0, left: 0 });

/**
 * Dragging in one builder with pointer events: mouse, pen and touch. `hitTest` and `planDrop` say where it goes, for the
 * indicator and for the drop alike. The schema changes once, on the drop. Escape or a drop outside changes nothing.
 */
export class BuilderDrag {
  readonly #store: FormBuilderStore;
  readonly #listeners = new Set<() => void>();
  #target?: CanvasDropTarget;
  #session: Session | null = null;
  #view = AT_REST;
  #ghost: HTMLElement | null = null;

  constructor(store: FormBuilderStore) {
    this.#store = store;
  }

  get active(): boolean {
    return !!this.#session?.subject;
  }
  readonly view = (): DragView => this.#view;
  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };
  #show(view: DragView): void {
    this.#view = view;
    for (const listener of [...this.#listeners]) listener();
  }

  /** The card that follows the pointer. It moves without a render. */
  readonly setGhost = (element: HTMLElement | null): void => {
    this.#ghost = element;
    this.#moveGhost();
  };
  #moveGhost(): void {
    const session = this.#session;
    if (this.#ghost && session)
      this.#ghost.style.transform = `translate(${session.x + 14}px, ${session.y + 14}px)`;
  }

  registerTarget(target: CanvasDropTarget): () => void {
    this.#target = target;
    return () => {
      if (this.#target === target) this.#target = undefined;
    };
  }

  /** The content of the canvas changed its size during a drag. */
  remeasure(): void {
    if (!this.active || !this.#target) return;
    this.#show({ ...this.#view, geometry: this.#target.measure() });
    this.#evaluate();
  }

  /** A pointer went down. The drag begins when it moves further than a click does. */
  arm(event: PointerEvent, request: DragStartRequest): void {
    if (event.button !== 0 || this.#session || this.#store.state.mode !== 'design') return;
    this.#session = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      request,
    };
    window.addEventListener('pointermove', this.#onMove, true);
    window.addEventListener('pointerup', this.#onUp, true);
    window.addEventListener('pointercancel', this.#onCancel, true);
    window.addEventListener('keydown', this.#onKeydown, true);
  }

  /** Ends a drag without a change. */
  cancel(): void {
    this.#end(false);
  }

  readonly #onMove = (event: PointerEvent): void => {
    const session = this.#session;
    if (!session || event.pointerId !== session.pointerId) return;
    session.x = event.clientX;
    session.y = event.clientY;
    if (!session.subject) {
      if (Math.hypot(session.x - session.startX, session.y - session.startY) < DRAG_THRESHOLD) return;
      this.#start(session);
    }
    event.preventDefault();
    this.#moveGhost();
    this.#evaluate();
  };

  readonly #onUp = (event: PointerEvent): void => {
    const session = this.#session;
    if (!session || event.pointerId !== session.pointerId) return;
    session.x = event.clientX;
    session.y = event.clientY;
    const { active } = this;
    if (active) {
      this.#evaluate();
      swallowNextClick();
    }
    this.#end(active);
  };

  readonly #onCancel = (event: PointerEvent): void => {
    if (event.pointerId === this.#session?.pointerId) this.#end(false);
  };

  readonly #onKeydown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || !this.active) return;
    event.preventDefault();
    event.stopPropagation();
    // The button is still down. Its release makes a click, which would add the entry of the palette after all.
    const onUp = () => {
      window.removeEventListener('pointerdown', onDown, true);
      swallowNextClick();
    };
    // It was released where no event tells of it, such as outside the window.
    const onDown = () => window.removeEventListener('pointerup', onUp, true);
    window.addEventListener('pointerup', onUp, { capture: true, once: true });
    window.addEventListener('pointerdown', onDown, { capture: true, once: true });
    this.#end(false);
  };

  #start(session: Session): void {
    const subject = (session.subject = session.request.subject());
    const { scroller } = this.#target ?? {};
    const geometry = this.#target?.measure() ?? null;
    const scrolled = () =>
      this.#show({ ...this.#view, top: scroller?.scrollTop ?? 0, left: scroller?.scrollLeft ?? 0 });
    if (scroller) {
      scroller.addEventListener('scroll', scrolled, { passive: true });
      session.stopScroll = () => scroller.removeEventListener('scroll', scrolled);
    }
    this.#view = { ...this.#view, geometry };
    scrolled();
    const { label, icon } = session.request;
    this.#store.set({ drag: { subject, label, icon, intent: null } });
    const loop = () => {
      if (this.#session !== session) return;
      this.#autoscroll(session);
      session.frame = requestAnimationFrame(loop);
    };
    session.frame = requestAnimationFrame(loop);
  }

  #evaluate(): void {
    const session = this.#session;
    const target = this.#target;
    const { geometry } = this.#view;
    const store = this.#store;
    if (!session?.subject) return;
    const { subject, request } = session;
    let intent: BuilderDragState['intent'] = null;
    let hint: BuilderDragState['hint'];
    if (target && geometry) {
      const { scroller } = target;
      const rect = scroller.getBoundingClientRect();
      const inside =
        session.x >= rect.left &&
        session.x <= rect.right &&
        session.y >= rect.top &&
        session.y <= rect.bottom;
      const mode = store.state.viewport;
      const moving = subject.kind === 'move' ? store.index().get(subject.id)?.item : undefined;
      const hit = inside
        ? hitTest(
            geometry,
            store.rowsOf,
            session.x - rect.left + scroller.scrollLeft,
            session.y - rect.top + scroller.scrollTop,
            {
              id: subject.kind === 'move' ? subject.id : undefined,
              isGroup: request.isGroup,
              span: moving ? itemSpan(moving, mode) : request.span,
              adaptive: subject.kind === 'new' && !request.isGroup,
            },
            mode,
          )
        : { intent: null, hint: undefined };
      hint = hit.hint ?? (inside ? undefined : 'outside');
      if (hit.intent) {
        const plan = planDrop(store.doc, hit.intent, subject, mode);
        if (plan.ok) intent = hit.intent;
        else if (plan.reason === 'row-full' || plan.reason === 'nested-group') hint = plan.reason;
      }
    }
    const key = JSON.stringify([intent, hint]);
    const { drag } = store.state;
    if (key === session.lastKey || !drag) return;
    session.lastKey = key;
    store.set({ drag: { ...drag, intent, hint } });
  }

  #autoscroll(session: Session): void {
    const scroller = this.#target?.scroller;
    if (!scroller) return;
    const rect = scroller.getBoundingClientRect();
    if (session.x < rect.left - AUTOSCROLL_EDGE || session.x > rect.right + AUTOSCROLL_EDGE) return;
    const above = rect.top + AUTOSCROLL_EDGE - session.y;
    const below = session.y - (rect.bottom - AUTOSCROLL_EDGE);
    const reach = Math.max(above, below);
    if (reach <= 0) return;
    const step = Math.min(AUTOSCROLL_MAX_STEP, Math.ceil((reach / AUTOSCROLL_EDGE) * AUTOSCROLL_MAX_STEP));
    const before = scroller.scrollTop;
    scroller.scrollTop = before + (above > 0 ? -step : step);
    if (scroller.scrollTop !== before) this.#evaluate();
  }

  #end(commit: boolean): void {
    const session = this.#session;
    if (!session) return;
    this.#session = null;
    session.stopScroll?.();
    window.removeEventListener('pointermove', this.#onMove, true);
    window.removeEventListener('pointerup', this.#onUp, true);
    window.removeEventListener('pointercancel', this.#onCancel, true);
    window.removeEventListener('keydown', this.#onKeydown, true);
    if (session.frame !== undefined) cancelAnimationFrame(session.frame);
    if (!session.subject) return;
    const intent = this.#store.state.drag?.intent;
    if (commit && intent) this.#store.drop(intent, session.subject, session.request.label);
    this.#store.set({ drag: null });
    this.#show(AT_REST);
  }
}

/** The browser sends a click after the release, to the element under the pointer. */
function swallowNextClick(): void {
  const swallow = (event: Event) => {
    event.stopPropagation();
    event.preventDefault();
  };
  window.addEventListener('click', swallow, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', swallow, true), 0);
}
