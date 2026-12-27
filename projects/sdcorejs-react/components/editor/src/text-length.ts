import { useMemo, useSyncExternalStore } from 'react';

/** The letters of the text itself. Pictures and what belongs to them do not count. */
export function countTextLength(html: string): number {
  if (!html) return 0;
  const { body } = new DOMParser().parseFromString(html, 'text/html');
  for (const element of body.querySelectorAll('img, figure')) element.remove();
  return body.textContent.length;
}

const never = () => () => undefined;
/** `null` on a server, which can not read HTML. */
export function useTextLength(html: string): number | null {
  const isBrowser = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  return useMemo(() => (isBrowser ? countTextLength(html) : null), [html, isBrowser]);
}
