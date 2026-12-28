import { useEffect, useRef } from 'react';

/** Reads a choice of the last visit. A browser can refuse the storage. */
export function remembered<T extends string>(key: string, values: readonly T[]): T | undefined {
  try {
    const found = localStorage.getItem('sdcorejs-docs.' + key);
    return values.find((value) => value === found);
  } catch {
    return undefined;
  }
}
export function remember(key: string, value: string) {
  try {
    localStorage.setItem('sdcorejs-docs.' + key, value);
  } catch {
    // The choice lasts until the page is closed.
  }
}

interface Place {
  docsTop?: number;
}
const place = () => history.state as Place | null;

/**
 * Where a reader is on a page belongs to its entry in the history: a link opens a page at its top, and Back returns to
 * the place that was left. The content loads on demand, so the page can still be too short at first.
 */
export function usePlace(page: string, section: string) {
  const first = useRef(true);
  useEffect(() => {
    history.scrollRestoration = 'manual';
    let timer: ReturnType<typeof setTimeout> | undefined;
    const keep = () => {
      clearTimeout(timer);
      timer = setTimeout(() => history.replaceState({ ...place(), docsTop: scrollY }, ''), 100);
    };
    addEventListener('scroll', keep, { passive: true });
    return () => {
      clearTimeout(timer);
      removeEventListener('scroll', keep);
    };
  }, []);
  useEffect(() => {
    const top = place()?.docsTop;
    // The way to the page may have begun in the menu or the search. Reading goes on in the page.
    if (!first.current) document.getElementById('content')?.focus({ preventScroll: true });
    first.current = false;
    document
      .querySelector('aside nav [aria-current="page"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (!top) {
      if (!section) scrollTo(0, 0);
      return;
    }
    scrollTo(0, top);
    if (scrollY >= top - 1) return;
    const observer = new ResizeObserver(() => {
      scrollTo(0, top);
      if (scrollY >= top - 1) stop();
    });
    const stop = () => {
      observer.disconnect();
      clearTimeout(limit);
      removeEventListener('wheel', stop);
      removeEventListener('pointerdown', stop);
      removeEventListener('keydown', stop);
    };
    // The reader goes on alone, or the page became shorter.
    const limit = setTimeout(stop, 5000);
    observer.observe(document.body);
    addEventListener('wheel', stop, { passive: true });
    addEventListener('pointerdown', stop);
    addEventListener('keydown', stop);
    return stop;
  }, [page, section]);
}
