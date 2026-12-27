import { useEffect, useState, type RefObject } from 'react';

const focusable =
  'a[href], button:not(:disabled), input:not(:disabled), select, textarea, [tabindex]:not([tabindex="-1"])';

/** The contents of a page stay in the document on a phone, but hidden. They do not help to reach the text. */
const reachable = (host: HTMLElement) =>
  Array.from(host.querySelectorAll(focusable)).some((item) => item.getClientRects().length > 0);

/**
 * Whether a scroll area needs a tab stop of its own. Without one, a long text with nothing to focus in it cannot be read
 * with the keyboard in every browser.
 */
export function useScrollStop(
  area: RefObject<HTMLElement | null>,
  content: RefObject<HTMLElement | null>,
): boolean {
  const [stop, setStop] = useState(false);
  useEffect(() => {
    const host = area.current;
    const body = content.current;
    if (!host || !body || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() =>
      setStop(host.scrollHeight > host.clientHeight + 1 && !reachable(host)),
    );
    observer.observe(host);
    // The body is as high as the area. Its parts say how long the page is.
    const follow = () => {
      for (const part of body.children) observer.observe(part);
    };
    follow();
    const parts = new MutationObserver(follow);
    parts.observe(body, { childList: true });
    return () => {
      observer.disconnect();
      parts.disconnect();
    };
  }, [area, content]);
  return stop;
}
