import { sanitizePageHtml } from '../../utilities/extensions/src/html-sanitizer.js';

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
  return { __html: trusted ? text : sanitizePageHtml(text) };
}
