import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';

const range = { min: 0.25, max: 4, step: 0.1 };
/** Pixels a finger moves before it asks for the next image. */
const swipe = 40;
const start = { zoom: 1, turn: 0, x: 0, y: 0 };
type View = typeof start;
const onButton = ({ target }: { target: EventTarget }) => !!(target as Element).closest('button');

/** Zoom, rotation and position of one image, and the wheel, mouse and fingers that change them. */
export function useImageView({
  stage,
  zoomable = true,
  active,
  onSwipe,
}: {
  /** The element around the image. It is there from the first render on. */
  stage: RefObject<HTMLElement | null>;
  zoomable?: boolean;
  /** An image shows. */
  active: boolean;
  onSwipe?: (direction: 1 | -1) => void;
}) {
  const [view, setView] = useState<View>(start);
  function zoomTo(change: (zoom: number) => number) {
    if (!zoomable) return;
    setView((old) => {
      const zoom = Math.min(range.max, Math.max(range.min, change(old.zoom)));
      // A whole image needs no position.
      return zoom <= 1 ? { ...old, zoom, x: 0, y: 0 } : { ...old, zoom };
    });
  }
  const reset = () => setView(start);

  // React listens to the wheel without a way to stop the page from scrolling.
  const wheel = useRef<(event: WheelEvent) => void>(undefined);
  useLayoutEffect(() => {
    wheel.current = (event) => {
      if (!zoomable || !active) return;
      event.preventDefault();
      zoomTo((zoom) => zoom * (event.deltaY < 0 ? 1 + range.step : 1 - range.step));
    };
  });
  useEffect(() => {
    const target = stage.current;
    const listen = (event: WheelEvent) => wheel.current?.(event);
    target?.addEventListener('wheel', listen, { passive: false });
    return () => target?.removeEventListener('wheel', listen);
  }, [stage]);

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number; view: View; distance?: number }>(undefined);
  const spread = () => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const gestures = {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.button !== 0 || !active || onButton(event)) return;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      const at = { x: event.clientX, y: event.clientY };
      pointers.current.set(event.pointerId, at);
      drag.current = { ...at, view, ...(pointers.current.size === 2 && { distance: spread() }) };
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const from = drag.current;
      if (!from || !pointers.current.has(event.pointerId)) return;
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.current.size === 2) {
        if (from.distance) zoomTo(() => (from.view.zoom * spread()) / from.distance!);
      } else if (view.zoom > 1 && !from.distance) {
        const x = from.view.x + event.clientX - from.x;
        const y = from.view.y + event.clientY - from.y;
        setView((old) => ({ ...old, x, y }));
      }
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const from = drag.current;
      // The second finger ends a zoom. The one that is left does not drag.
      if (!pointers.current.delete(event.pointerId) || !from || pointers.current.size) return;
      drag.current = undefined;
      const x = event.clientX - from.x;
      const y = event.clientY - from.y;
      if (!from.distance && view.zoom <= 1 && Math.abs(x) >= swipe && Math.abs(x) > Math.abs(y) * 1.5)
        onSwipe?.(x < 0 ? 1 : -1);
    },
    onPointerCancel(event: PointerEvent<HTMLElement>) {
      pointers.current.delete(event.pointerId);
      drag.current = undefined;
    },
    onDoubleClick(event: { target: EventTarget }) {
      if (!zoomable || !active || onButton(event)) return;
      if (view.zoom === 1) zoomTo(() => 2);
      else reset();
    },
  };
  return {
    zoom: view.zoom,
    percent: Math.round(view.zoom * 100),
    transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom}) rotate(${view.turn}deg)`,
    canZoomIn: view.zoom < range.max,
    canZoomOut: view.zoom > range.min,
    zoomIn: () => zoomTo((zoom) => zoom + range.step),
    zoomOut: () => zoomTo((zoom) => zoom - range.step),
    rotate: (direction: 'left' | 'right') =>
      setView((old) => ({ ...old, turn: old.turn + (direction === 'right' ? 90 : -90) })),
    /** The whole image, upright. */
    reset,
    gestures,
  };
}
