/** A point in the window. */
export interface Point {
  readonly x: number;
  readonly y: number;
}
export interface PointerWatch {
  move?(event: PointerEvent): void;
  up?(event: PointerEvent): void;
  /** Escape was pressed, or the browser took the pointer, for example to scroll. */
  cancel?(): void;
}

/**
 * Hear of one pointer until it goes up, wherever it is. The window listens, so an element that moves in the document
 * or goes away does not end it. The answer stops at once, without `cancel`.
 */
export function watchPointer({ pointerId }: { readonly pointerId: number }, watch: PointerWatch): () => void {
  const mine = (listen: (event: PointerEvent) => void) => (event: PointerEvent) => {
    if (event.pointerId === pointerId) listen(event);
  };
  const move = mine((event) => watch.move?.(event));
  const up = mine((event) => {
    stop();
    watch.up?.(event);
  });
  const lost = mine(() => {
    stop();
    watch.cancel?.();
  });
  const key = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    stop();
    watch.cancel?.();
  };
  function stop() {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', lost);
    window.removeEventListener('keydown', key, true);
  }
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', lost);
  window.addEventListener('keydown', key, true);
  return stop;
}

/** Pixels a press may move and still be a click. */
export const PRESS_SLOP = 5;
/** How long a finger rests on something before it can be dragged. Until then it scrolls. */
export const PRESS_HOLD = 400;

export interface PressDrag {
  /** The drag begins. `from` is where the press was. `false` refuses it. */
  start(from: Point, touch: boolean): boolean | void;
  move(to: Point): void;
  /** The item was let go, or the drag was cancelled with Escape or by the browser. */
  end(dropped: boolean): void;
}

/** The release of a drag is not a click on what is under it. */
function blockClick() {
  const block = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };
  window.addEventListener('click', block, true);
  setTimeout(() => window.removeEventListener('click', block, true));
}

/** A finger that drags does not scroll as well. Browsers only allow this from a listener that is there early. */
const holding = { on: false };
const keep = (event: TouchEvent) => {
  if (holding.on && event.cancelable) event.preventDefault();
};
/** Lets items inside `area` be dragged with a finger that rested on them, while others still scroll. */
export function allowTouchDrag(area: HTMLElement): () => void {
  area.addEventListener('touchmove', keep, { passive: false });
  return () => area.removeEventListener('touchmove', keep);
}

/**
 * Drag an item from a press on it: with a mouse after a few pixels, with a finger after it rested for a moment. A
 * press that does neither stays a click. The answer cancels without a word.
 */
export function pressDrag(
  event: Pick<PointerEvent, 'pointerId' | 'pointerType' | 'clientX' | 'clientY'>,
  drag: PressDrag,
): () => void {
  const from = { x: event.clientX, y: event.clientY };
  const touch = event.pointerType === 'touch';
  let started = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const begin = () => {
    if (drag.start(from, touch) === false) return stop();
    started = true;
    holding.on = touch;
  };
  const finish = () => {
    clearTimeout(timer);
    holding.on = false;
  };
  const unwatch = watchPointer(event, {
    move({ clientX: x, clientY: y }) {
      if (!started) {
        if (Math.hypot(x - from.x, y - from.y) < PRESS_SLOP) return;
        if (touch) return stop();
        begin();
      }
      if (started) drag.move({ x, y });
    },
    up() {
      finish();
      if (!started) return;
      blockClick();
      drag.end(true);
    },
    cancel() {
      finish();
      if (!started) return;
      // The button is still down after Escape.
      window.addEventListener('pointerup', blockClick, { once: true });
      drag.end(false);
    },
  });
  function stop() {
    finish();
    unwatch();
  }
  if (touch) timer = setTimeout(begin, PRESS_HOLD);
  return stop;
}
