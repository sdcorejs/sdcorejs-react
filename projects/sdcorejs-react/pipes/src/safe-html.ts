import { sanitizeHtml } from '../../utilities/extensions/src/html-sanitizer.js';

// A style can cover the page, and an id can replace a global variable.
const without: ReadonlySet<string> = new Set(['id', 'style']);

/**
 * Prepare HTML for `dangerouslySetInnerHTML`. Scripts, event handlers, styles and unsafe URLs are
 * removed. Pass `trusted` only for markup written in the application, never for data.
 */
export function sdSafeHtml(
  html: string | number | null | undefined,
  trusted = false,
): { __html: string } | undefined {
  if (html === null || html === undefined || html === '') return undefined;
  const text = String(html);
  return { __html: trusted ? text : sanitizeHtml(text, without) };
}
