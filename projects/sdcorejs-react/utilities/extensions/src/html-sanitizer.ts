// Adapted from SDCoreJS Angular v19 at 4aa403a1, MIT. See package LICENSE.
import { isSafeLink, SD_NON_BROWSER_ORIGIN, sdParseUrl } from './url-safety.js';

const words = (text: string): ReadonlySet<string> => new Set(text.split(' '));

/** Tags that stay: what the editors write. */
const tags = words(
  'a abbr b blockquote br caption cite code col colgroup dd del div dl dt em figcaption figure h1 h2 h3 h4 h5 h6 ' +
    'hr i img ins kbd li mark ol p pre q s small span strike strong sub sup table tbody td tfoot th thead time tr u ul',
);
/**
 * Tags removed with their content. Any other unknown tag is unwrapped and its text stays. The raw text
 * tags are not escaped on output, so their text could turn into markup the next time it is parsed.
 */
const dropped = words(
  'animate animatecolor animatemotion animatetransform applet base button datalist embed foreignobject form frame ' +
    'frameset iframe input keygen link meta noembed noframes noscript object optgroup option output plaintext script ' +
    'select set style template textarea title use xmp',
);
/** Attributes without a URL. `data-*` and `aria-*` stay as well. */
const attributes = words(
  'align alt class colspan datetime dir headers height id lang loading rel reversed rowspan scope sizes start style ' +
    'target title width',
);
const none: ReadonlySet<string> = new Set();

const xhtml = 'http://www.w3.org/1999/xhtml';
const elementNode = 1;
const textNode = 3;

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char] ?? '&#39;',
  );

/** http, https, relative, `blob:` for an image that waits for its upload, or an inline image. */
function isSafeImage(value: string) {
  const url = sdParseUrl(value, SD_NON_BROWSER_ORIGIN);
  if (!url) return false;
  if (url.protocol === 'data:') return /^image\/[a-z0-9.+-]+\s*[;,]/i.test(url.pathname);
  return ['http:', 'https:', 'blob:'].includes(url.protocol);
}

/** The URL of each candidate. A URL has no spaces but may contain commas, as `data:` does. */
function srcsetUrls(value: string) {
  const urls: string[] = [];
  let rest = value;
  for (;;) {
    rest = rest.replace(/^[ \t\n\f\r,]+/, '');
    const url = /^[^ \t\n\f\r]+/.exec(rest)?.[0];
    if (!url) return urls;
    urls.push(url.replace(/,+$/, ''));
    rest = rest.slice(url.length);
    // The description ends at a comma outside parentheses.
    if (!url.endsWith(',')) rest = rest.replace(/^(?:\([^)]*\)|[^,(])*/, '');
  }
}

function isAllowed(tag: string, name: string, value: string) {
  if (name.startsWith('data-') || name.startsWith('aria-')) return true;
  if (name === 'href' || name === 'cite') return isSafeLink(value);
  if (name === 'src') return isSafeImage(value);
  if (name === 'srcset') {
    const urls = srcsetUrls(value);
    return urls.length > 0 && urls.every(isSafeImage);
  }
  if (name === 'type') return tag === 'ol';
  // A mention of the small editor cannot be edited inside.
  if (name === 'contenteditable') return value.trim().toLowerCase() === 'false';
  return attributes.has(name);
}

/** Clean the children in place. Returns true when something was removed. */
function clean(parent: Node, without: ReadonlySet<string>): boolean {
  let removed = false;
  // The controls of a form replace its properties, such as localName, by name. Remove forms first.
  for (const form of Array.from(parent.childNodes).filter((node) => node instanceof HTMLFormElement)) {
    parent.removeChild(form);
    removed = true;
  }
  for (const node of Array.from(parent.childNodes)) {
    if (node.nodeType === textNode) continue;
    if (node.nodeType !== elementNode) {
      parent.removeChild(node);
      removed = true;
      continue;
    }
    const element = node as Element;
    const tag = element.localName.toLowerCase();
    if (dropped.has(tag)) {
      element.remove();
      removed = true;
      continue;
    }
    removed = clean(element, without) || removed;
    // SVG and MathML are always unwrapped, so the result never changes namespace.
    if (element.namespaceURI !== xhtml || !tags.has(tag)) {
      element.replaceWith(...element.childNodes);
      removed = true;
      continue;
    }
    for (const item of Array.from(element.attributes)) {
      const name = item.name.toLowerCase();
      if (!without.has(name) && isAllowed(tag, name, item.value)) continue;
      element.removeAttributeNode(item);
      removed = true;
    }
  }
  return removed;
}

/** Keep the allowed tags, attributes and URLs. `without` removes more attributes. */
export function sanitizeHtml(html: string | null | undefined, without = none): string {
  if (typeof html !== 'string' || !html) return '';
  if (typeof document === 'undefined') return escapeHtml(html);
  // The content of a template is inert: no script runs and no image loads. Unlike a document, it also
  // has no named properties that an element in the text could replace.
  const template = document.createElement('template');
  const parse = (text: string) => {
    template.innerHTML = text;
    return template.content;
  };
  const removed = clean(parse(html), without);
  let output = template.innerHTML;
  if (!removed && output === html) return html;
  // Unwrapping can leave a tree that the parser would never build. Parse again until it is stable.
  for (let round = 0; round < 3; round++) {
    parse(output);
    if (template.innerHTML === output) break;
    output = template.innerHTML;
  }
  return output;
}

/**
 * Clean the HTML of an editor before it is stored or shown. Scripts, event handlers, frames, form
 * controls and unsafe URLs are removed. Clean input is returned unchanged.
 * Without a document, for example on the server, the whole text is escaped.
 */
export function sdSanitizeEditorHtml(html: string | null | undefined): string {
  return sanitizeHtml(html);
}
