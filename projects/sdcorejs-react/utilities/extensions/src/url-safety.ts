// Adapted from SDCoreJS Angular v19 at 4aa403a1, MIT. See package LICENSE.
// Every check parses the URL. A value that cannot be parsed is refused.

/** Stands in for the page origin on the server, so relative URLs compare the same way everywhere. */
export const SD_NON_BROWSER_ORIGIN = 'http://sdcorejs.invalid';

/** The origin for relative URLs: the given one, then the page, then `SD_NON_BROWSER_ORIGIN`. */
export function sdResolveBaseOrigin(explicit?: string): string {
  if (explicit) return explicit;
  const origin = globalThis.location?.origin;
  return origin && origin !== 'null' ? origin : SD_NON_BROWSER_ORIGIN;
}

/** Parse a URL, or return undefined. A relative value needs a base. */
export function sdParseUrl(value: string | null | undefined, base?: string): URL | undefined {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) return undefined;
  try {
    return new URL(text, base || undefined);
  } catch {
    return undefined;
  }
}

const web = (url: URL) => url.protocol === 'http:' || url.protocol === 'https:';
// In https://bank.example@evil.example the real host is the second one.
const plain = (url: URL) => !url.username && !url.password;

/** True for an absolute http or https URL without embedded credentials. */
export function sdIsExternalHttpUrl(value: string | null | undefined): boolean {
  const url = sdParseUrl(value);
  return !!url && web(url) && plain(url);
}

/** Open an external http or https URL in a new tab. The new page cannot reach this one. */
export function sdOpenExternal(value: string | null | undefined, target = '_blank'): Window | null {
  if (!value || !sdIsExternalHttpUrl(value) || typeof window === 'undefined') return null;
  return window.open(value, target, 'noopener,noreferrer');
}

/** True for the page origin, a relative URL, or one of the allowed origins. */
export function sdIsAllowedOrigin(
  url: string | null | undefined,
  allowedOrigins: readonly string[],
  baseOrigin?: string,
): boolean {
  const base = sdResolveBaseOrigin(baseOrigin);
  const parsed = sdParseUrl(url, base);
  if (!parsed) return false;
  return (
    parsed.origin === base || allowedOrigins.some((item) => sdParseUrl(item, base)?.origin === parsed.origin)
  );
}

/** `/api/v1` covers itself and `/api/v1/users`, not `/api/v1beta`. `/` covers all. Empty covers nothing. */
export function sdIsPathPrefix(prefix: string, pathname: string): boolean {
  if (!prefix) return false;
  const path = prefix.replace(/\/$/, '');
  return !path || pathname === path || pathname.startsWith(path + '/');
}

/**
 * Decide whether a request may carry credentials. A route is a path on this origin or an absolute URL,
 * which matches that exact origin. Paths match whole segments.
 */
export function sdMatchesSecureRoute(
  url: string | null | undefined,
  routes: readonly string[] | undefined,
  baseOrigin?: string,
): boolean {
  const base = sdResolveBaseOrigin(baseOrigin);
  const parsed = sdParseUrl(url, base);
  // The list often comes from a configuration file. Anything but a list covers nothing.
  if (!parsed || !Array.isArray(routes)) return false;
  return routes.some((item: string) => {
    const route = sdParseUrl(item, base);
    return !!route && route.origin === parsed.origin && sdIsPathPrefix(route.pathname, parsed.pathname);
  });
}

/** True for a link the user may follow: http, https, mailto, tel, relative, or a fragment. */
export function isSafeLink(value: string): boolean {
  if (!value.trim()) return true;
  const url = sdParseUrl(value, SD_NON_BROWSER_ORIGIN);
  return !!url && (web(url) || url.protocol === 'mailto:' || url.protocol === 'tel:');
}

const dataResource = /^(?:image\/[a-z0-9.+-]+|application\/pdf)\s*[;,]/i;
/**
 * True for a URL to download or to show as media: http, https, relative, `blob:`, `data:image/*` or
 * `data:application/pdf`. Embedded credentials and every other scheme are refused.
 */
export function sdIsSafeResourceUrl(value: string | null | undefined, baseOrigin?: string): boolean {
  const url = sdParseUrl(value, sdResolveBaseOrigin(baseOrigin));
  if (!url) return false;
  if (web(url)) return plain(url);
  return url.protocol === 'blob:' || (url.protocol === 'data:' && dataResource.test(url.pathname));
}
