// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/rules/form-generic-url), MIT.
import {
  sdIsAllowedOrigin,
  sdIsExternalHttpUrl,
  sdIsSafeResourceUrl,
  sdParseUrl,
  sdResolveBaseOrigin,
} from '../../../../utilities/extensions/index.js';

// The ONE place where a URL typed by a form designer becomes an `href` or a `src`. The schema is stored by
// the portal and can be edited outside the builder, so every value is untrusted. The renderer, the builder
// canvas and the inspector warnings all call these two functions. Every decision reads the PARSED URL — the
// parser lower-cases the scheme and drops tab/newline characters, so `JavaScript:` or `java\tscript:` cannot
// slip through a string test. The value returned is the trimmed original (never `parsed.href`, which would
// write the stand-in origin into server-rendered HTML).

const LINK_SCHEMES: ReadonlySet<string> = new Set(['mailto:', 'tel:']);

const trimmed = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text ? text : null;
};

/**
 * A safe `href` of a link, or `null` for no link at all. Takes http(s) without credentials, `mailto:`, `tel:`
 * and relative paths that stay in the origin of the page (`//evil.tld` and `/\evil.tld` are refused).
 */
export function sdFormGenericLinkHref(value: unknown, baseOrigin?: string): string | null {
  const href = trimmed(value);
  if (!href) return null;
  // Parsed WITHOUT a base, a value only succeeds when it carries its own scheme.
  const absolute = sdParseUrl(href);
  if (absolute) {
    if (LINK_SCHEMES.has(absolute.protocol)) return href;
    return sdIsExternalHttpUrl(href) ? href : null;
  }
  return sdIsAllowedOrigin(href, [], baseOrigin) ? href : null;
}

/**
 * A safe `src` of an image, or `null` for no image at all. Takes http(s) without credentials, relative paths and
 * `data:image/*`. Refuses `blob:` and every other `data:`.
 */
export function sdFormGenericImageSrc(value: unknown, baseOrigin?: string): string | null {
  const src = trimmed(value);
  if (!src || !sdIsSafeResourceUrl(src, baseOrigin)) return null;
  const parsed = sdParseUrl(src, sdResolveBaseOrigin(baseOrigin));
  if (!parsed || parsed.protocol === 'blob:') return null;
  if (parsed.protocol === 'data:' && !parsed.pathname.toLowerCase().startsWith('image/')) return null;
  return src;
}
