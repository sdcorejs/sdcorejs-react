/** The address when a link from an answer may go there: the web, this application or a place on the page. */
export function safeAiLink(value?: string): string | null {
  const link = value?.trim();
  if (!link || link.includes('\\')) return null;
  if ([...link].some((char) => char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127)) return null;
  return /^(https?:\/\/|#|\/(?!\/))/iu.test(link) ? link : null;
}

/** The page of a proposal when it is not the one at `url`. The query of the page only counts when the proposal has one. */
export function otherRoute(route: string | undefined, url: string): string | null {
  const target = safeAiLink(route);
  return target && target !== url && target !== url.split(/[?#]/u, 1)[0] ? target : null;
}
