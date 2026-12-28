import { useEffect, useRef } from 'react';

const shown = (element: Element) =>
  element.isConnected && !element.closest('[inert], [hidden]') && (element.checkVisibility?.() ?? true);

/** Moves the focus to the title of the open page. False when the page is not there yet. */
function focusTitle(root: HTMLElement) {
  const { activeElement, body } = root.ownerDocument;
  // The focus has a place already, for example in a drawer or back on the link in the list.
  if (activeElement && activeElement !== body && shown(activeElement)) return true;
  const title = [...root.querySelectorAll<HTMLElement>('.sd-page__title')].filter(shown).at(-1);
  if (!title) return false;
  title.tabIndex = -1;
  title.focus({ preventScroll: true });
  return true;
}

/**
 * Another page takes the element with the focus away: the link that opened it, or the button that saved. The title of the
 * new page gets the focus then, so that a screen reader and the Tab key go on from there.
 */
export function useTitleFocus(root: HTMLElement | null, path: string) {
  const last = useRef(path);
  useEffect(() => {
    // The first page of a visit takes nothing away.
    if (!root || last.current === path) return;
    last.current = path;
    const observer = new MutationObserver(() => {
      if (focusTitle(root)) observer.disconnect();
    });
    const frame = requestAnimationFrame(() => {
      if (!focusTitle(root)) observer.observe(root, { childList: true, subtree: true });
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [root, path]);
}
