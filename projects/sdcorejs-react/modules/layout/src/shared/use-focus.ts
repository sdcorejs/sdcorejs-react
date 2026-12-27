import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

/** The focus moves without the user. A part that opens on focus stays closed then, see `isQuiet`. */
function focusQuietly(part: HTMLElement | null | undefined) {
  if (!part) return;
  part.dataset.quiet = '';
  part.focus();
  delete part.dataset.quiet;
}
export const isQuiet = (part: HTMLElement) => part.dataset.quiet !== undefined;

/** Move the focus to a part that the next render draws, for example when the pressed button goes away. */
export function useFocusLater(host: RefObject<HTMLElement | null>): (selector: string) => void {
  const wanted = useRef<string | undefined>(undefined);
  useEffect(() => {
    const selector = wanted.current;
    if (!selector) return;
    wanted.current = undefined;
    focusQuietly(host.current?.querySelector<HTMLElement>(selector));
  });
  return (selector) => {
    wanted.current = selector;
  };
}

/** A panel can go away with the link that was chosen in it. The focus goes to `target` then. */
export function useFocusReturn(
  host: RefObject<HTMLElement | null>,
  target: () => HTMLElement | null | undefined,
) {
  const latest = useRef(target);
  useEffect(() => {
    latest.current = target;
  });
  useLayoutEffect(() => {
    const part = host.current;
    return () => {
      if (!part?.contains(document.activeElement)) return;
      queueMicrotask(() => {
        if (!part.isConnected) focusQuietly(latest.current());
      });
    };
  }, [host]);
}
