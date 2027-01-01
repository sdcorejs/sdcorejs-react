// Adapted from SDCoreJS Angular v19 at f10b97102 (components/preview/src/preview-pdf), MIT.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { selectedPages } from './pdf-text.js';
import type { PdfScrollMode, PdfZoomMode } from './preview-pdf.types.js';
import type { OpenPdf, PageSize } from './use-pdf-document.js';

/** Space around a page. */
const gap = 16;
const zooms = { min: 0.25, max: 4, step: 0.1 };
/** Most pages that stay for a selection. */
const held = 10;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function scroll(target: HTMLElement, top: number, left = target.scrollLeft) {
  target.scrollTop = top;
  target.scrollLeft = left;
}

/** The place in the document that stays under a point of the viewer while the size changes. */
interface Anchor {
  page: number;
  /** Fractions of the page. */
  x: number;
  y: number;
  /** Pixels from the corner of the viewer. */
  left: number;
  top: number;
}

/** Size and place of every page, the pages near the visible part, and the scroll position that belongs to them. */
export function usePdfLayout({
  stage,
  pdf,
  page,
  zoom,
  rotation,
  mode,
  lead,
  onPage,
  onZoom,
}: {
  stage: RefObject<HTMLDivElement | null>;
  pdf: OpenPdf | undefined;
  page: number;
  zoom: PdfZoomMode;
  rotation: number;
  mode: PdfScrollMode;
  /** Free pixels above the first page, for what lies over the top of the viewer. */
  lead: number;
  onPage: (page: number) => void;
  onZoom: (zoom: number) => void;
}) {
  const [box, setBox] = useState<PageSize>([0, 0]);
  const [known, setKnown] = useState<{ document?: PDFDocumentProxy; sizes: ReadonlyMap<number, PageSize> }>({
    sizes: new Map(),
  });
  const document = pdf?.document;
  const total = document?.numPages ?? 0;
  /** The only page on show, or 0. */
  const single = mode === 'page' ? page : 0;
  const layout = useMemo(() => {
    const sizes = known.document === document ? known.sizes : undefined;
    const sizeOf = (number: number): PageSize => {
      const [width, height] = sizes?.get(number) ?? pdf?.first ?? [1, 1];
      return rotation % 180 ? [height, width] : [width, height];
    };
    const [width, height] = sizeOf(single || 1);
    const room = [Math.max(1, box[0] - 2 * gap), Math.max(1, box[1] - 2 * gap)] as const;
    const scale =
      typeof zoom === 'number'
        ? clamp(zoom, zooms.min, zooms.max)
        : zoom === 'page-actual'
          ? 1
          : clamp(
              zoom === 'page-width' ? room[0] / width : Math.min(room[0] / width, room[1] / height),
              0.05,
              zooms.max,
            );
    const numbers = single ? [single] : Array.from({ length: total }, (_, index) => index + 1);
    let top = gap + lead;
    let widest = 0;
    const places = numbers.map((number) => {
      const size = sizeOf(number).map((side) => side * scale) as [number, number];
      const place = { number, top, width: size[0], height: size[1] };
      top += size[1] + gap;
      widest = Math.max(widest, size[0]);
      return place;
    });
    // A single page stands in the middle.
    if (single && places[0] && top < box[1])
      places[0].top = Math.max(gap + lead, (box[1] - places[0].height) / 2);
    return { scale, places, width: Math.max(box[0], widest + 2 * gap), height: Math.max(box[1], top) };
  }, [known, document, pdf, single, zoom, rotation, box, total, lead]);

  const [range, setRange] = useState<readonly [number, number]>([0, 0]);
  const latest = useRef({ layout, page, mode, onPage, onZoom });
  useLayoutEffect(() => {
    latest.current = { layout, page, mode, onPage, onZoom };
  });
  /** Tells a new page once, also when the scroll event arrives before the next render. */
  function turnTo(next: number) {
    if (next === latest.current.page) return;
    latest.current.page = next;
    latest.current.onPage(next);
  }
  const anchor = useRef<Anchor>(undefined);
  /** A page someone asked for stays the current one until the document moves. */
  const asked = useRef<{ page: number; top: number }>(undefined);

  /** The first page that ends below this height. */
  const placeAt = (y: number) => {
    const { places } = latest.current.layout;
    let low = 0;
    let high = places.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (places[middle]!.top + places[middle]!.height < y) low = middle + 1;
      else high = middle;
    }
    return low;
  };
  const anchorAt = useCallback(
    (left: number, top: number): Anchor | undefined => {
      const target = stage.current;
      const { layout } = latest.current;
      if (!target) return undefined;
      const place = layout.places[placeAt(target.scrollTop + top)];
      if (!place) return undefined;
      return {
        page: place.number,
        left,
        top,
        x: (target.scrollLeft + left - (layout.width - place.width) / 2) / place.width,
        y: (target.scrollTop + top - place.top) / place.height,
      };
    },
    [stage],
  );
  /** Reads what is visible. */
  const follow = useCallback(() => {
    const target = stage.current;
    const { layout, mode } = latest.current;
    if (!target || !layout.places.length) return;
    const { scrollTop, clientHeight } = target;
    const last = layout.places.length - 1;
    let from = Math.max(0, placeAt(scrollTop) - 1);
    let to = Math.min(last, placeAt(scrollTop + clientHeight) + 1);
    const selected = mode === 'continuous' ? selectedPages(target) : undefined;
    if (selected && selected[1] - selected[0] < held) {
      from = Math.min(from, selected[0] - 1);
      to = Math.max(to, selected[1] - 1);
    }
    setRange((old) => (old[0] === from && old[1] === to ? old : [from, to]));
    if (mode !== 'continuous') return;
    if (asked.current && Math.abs(asked.current.top - scrollTop) > 2) asked.current = undefined;
    turnTo(asked.current?.page ?? layout.places[placeAt(scrollTop + clientHeight / 2)]!.number);
  }, [stage]);

  // The size of the viewer.
  useEffect(() => {
    const target = stage.current;
    if (!target) return;
    const measure = () => {
      const { clientWidth, clientHeight } = target;
      setBox((old) =>
        old[0] === clientWidth && old[1] === clientHeight ? old : [clientWidth, clientHeight],
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(target);
    return () => observer.disconnect();
  }, [stage, document]);

  /** Puts the top of a page at the top of the viewer, now and after the next layout. */
  function hold(number: number) {
    const target = stage.current;
    const place = layout.places.find((place) => place.number === number);
    const room = target?.clientWidth ?? 0;
    // The lines of a page that is too wide start at the left.
    const inside = !place || place.width <= room;
    anchor.current = { page: number, x: inside ? 0.5 : 0, y: 0, left: inside ? room / 2 : gap, top: gap };
    if (target && place)
      scroll(target, place.top - gap, inside ? target.scrollLeft : (layout.width - place.width) / 2 - gap);
    asked.current = { page: number, top: target?.scrollTop ?? 0 };
  }
  // A document starts at its page.
  const start = useRef(hold);
  useLayoutEffect(() => {
    start.current = hold;
  });
  useLayoutEffect(() => {
    if (document) start.current(latest.current.page);
  }, [document]);

  // Another size or rotation moves everything. The anchor goes back to its place on the screen.
  useLayoutEffect(() => {
    const target = stage.current;
    const at = anchor.current;
    if (!target) return;
    const place = at && layout.places.find(({ number }) => number === at.page);
    if (at && place) {
      scroll(
        target,
        place.top + at.y * place.height - at.top,
        (layout.width - place.width) / 2 + at.x * place.width - at.left,
      );
      if (asked.current) asked.current.top = target.scrollTop;
    }
    follow();
  }, [stage, layout, follow]);

  function show(number: number) {
    const next = clamp(Math.trunc(number) || 1, 1, Math.max(1, total));
    hold(next);
    turnTo(next);
    follow();
  }
  function zoomBy(step: number, at?: { left: number; top: number }) {
    const target = stage.current;
    if (!target) return;
    anchor.current = anchorAt(at?.left ?? target.clientWidth / 2, at?.top ?? target.clientHeight / 2);
    const next = clamp(Math.round((layout.scale + step * zooms.step) * 100) / 100, zooms.min, zooms.max);
    if (next !== layout.scale) latest.current.onZoom(next);
  }
  // React listens to the wheel without a way to stop the zoom of the browser.
  const wheel = useRef<(event: WheelEvent) => void>(undefined);
  useLayoutEffect(() => {
    wheel.current = (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const { left, top } = stage.current!.getBoundingClientRect();
      zoomBy(event.deltaY < 0 ? 1 : -1, { left: event.clientX - left, top: event.clientY - top });
    };
  });
  useEffect(() => {
    const target = stage.current;
    const listen = (event: WheelEvent) => wheel.current?.(event);
    target?.addEventListener('wheel', listen, { passive: false });
    return () => target?.removeEventListener('wheel', listen);
  }, [stage, document]);

  const measured = useCallback(
    (number: number, size: PageSize) =>
      setKnown((old) => {
        const sizes = old.document === document ? old.sizes : new Map<number, PageSize>();
        const before = sizes.get(number) ?? pdf?.first;
        if (before && before[0] === size[0] && before[1] === size[1]) return old;
        return { document, sizes: new Map(sizes).set(number, size) };
      }),
    [document, pdf],
  );
  return {
    ...layout,
    ready: box[0] > 0,
    visible: mode === 'page' ? layout.places : layout.places.slice(range[0], range[1] + 1),
    show,
    hold,
    /** Part of the page is in the viewer. */
    isVisible(number: number) {
      const target = stage.current;
      const place = layout.places.find((place) => place.number === number);
      if (!target || !place) return false;
      return (
        place.top < target.scrollTop + target.clientHeight && place.top + place.height > target.scrollTop
      );
    },
    zoomBy,
    canZoom: [layout.scale > zooms.min, layout.scale < zooms.max] as const,
    measured,
    /** For the scroll event. */
    onScroll() {
      const target = stage.current;
      if (!target) return;
      follow();
      if (!asked.current) anchor.current = anchorAt(target.clientWidth / 2, target.clientHeight / 2);
    },
    /** Before a change of zoom or rotation: the middle of the viewer stays. */
    keepMiddle() {
      const target = stage.current;
      if (target) anchor.current = anchorAt(target.clientWidth / 2, target.clientHeight / 2);
    },
  };
}
