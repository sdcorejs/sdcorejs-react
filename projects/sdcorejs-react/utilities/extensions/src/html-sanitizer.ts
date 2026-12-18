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

/** Attributes Angular keeps in `[innerHTML]`. A style can cover the page, and an id can replace a variable. */
const pageAttributes = words(
  'abbr accesskey align alt autoplay axis bgcolor border cellpadding cellspacing class clear color cols colspan ' +
    'compact controls coords datetime default dir download face headers height hidden hreflang hspace ismap ' +
    'itemscope itemprop kind label lang language loop media muted nohref nowrap open preload rel rev role rows ' +
    'rowspan rules scope scrolling shape size sizes span srclang start summary tabindex target title translate ' +
    'type usemap valign value vspace width',
);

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

/** The answer for an attribute with a URL. Undefined for any other attribute. */
function isSafeUrlAttribute(name: string, value: string): boolean | undefined {
  if (name === 'href' || name === 'cite') return isSafeLink(value);
  if (name === 'src' || name === 'poster') return isSafeImage(value);
  if (name !== 'srcset') return undefined;
  const urls = srcsetUrls(value);
  return urls.length > 0 && urls.every(isSafeImage);
}

function isEditorAttribute(tag: string, name: string, value: string) {
  if (name.startsWith('data-') || name.startsWith('aria-')) return true;
  const safe = isSafeUrlAttribute(name, value);
  if (safe !== undefined) return safe;
  if (name === 'type') return tag === 'ol';
  // A mention of the small editor cannot be edited inside.
  if (name === 'contenteditable') return value.trim().toLowerCase() === 'false';
  return attributes.has(name);
}

interface Rules {
  readonly tags: ReadonlySet<string>;
  readonly dropped: ReadonlySet<string>;
  readonly allows: (tag: string, name: string, value: string) => boolean;
}
const editorRules: Rules = { tags, dropped, allows: isEditorAttribute };

/** The tags Angular keeps in `[innerHTML]`. The text of a form control stays without the control. */
const pageRules: Rules = {
  tags: new Set([
    ...tags,
    ...words(
      'acronym address area article aside audio bdi bdo big center details dfn dialog dir font footer header hgroup ' +
        'label main map menu nav picture rp rt ruby samp section source summary time track tt var video wbr',
    ),
  ]),
  dropped: new Set(
    [...dropped].filter(
      (tag) => !words('button datalist form optgroup option output select textarea title').has(tag),
    ),
  ),
  allows: (_, name, value) =>
    name.startsWith('aria-') || (isSafeUrlAttribute(name, value) ?? pageAttributes.has(name)),
};

/** Clean the children in place. Returns true when something was removed. */
function clean(parent: Node, rules: Rules): boolean {
  let removed = false;
  // The controls of a form replace its properties, such as localName, by name. Handle forms first, and
  // only through the parent and a range.
  for (;;) {
    const form = Array.from(parent.childNodes).find((node) => node instanceof HTMLFormElement);
    if (!form) break;
    const range = document.createRange();
    range.selectNodeContents(form);
    const content = range.extractContents();
    if (rules.dropped.has('form')) parent.removeChild(form);
    else parent.replaceChild(content, form);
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
    if (rules.dropped.has(tag)) {
      element.remove();
      removed = true;
      continue;
    }
    removed = clean(element, rules) || removed;
    // SVG and MathML are always unwrapped, so the result never changes namespace.
    if (element.namespaceURI !== xhtml || !rules.tags.has(tag)) {
      element.replaceWith(...element.childNodes);
      removed = true;
      continue;
    }
    for (const item of Array.from(element.attributes)) {
      if (rules.allows(tag, item.name.toLowerCase(), item.value)) continue;
      element.removeAttributeNode(item);
      removed = true;
    }
  }
  return removed;
}

/** Keep the allowed tags, attributes and URLs. */
function sanitize(html: string | null | undefined, rules: Rules): string {
  if (typeof html !== 'string' || !html) return '';
  if (typeof document === 'undefined') return escapeHtml(html);
  // A document without a window is inert: no script runs and no image loads. The text is parsed as the
  // content of a div, like the place it goes to. A template would keep a stray table cell and lose the
  // text after a stray col.
  const host = document.implementation.createHTMLDocument('').createElement('div');
  const parse = (text: string) => {
    host.innerHTML = text;
    return host;
  };
  const removed = clean(parse(html), rules);
  let output = host.innerHTML;
  if (!removed && output === html) return html;
  // Unwrapping can leave a tree that the parser would never build. Parse again until it is stable.
  for (let round = 0; round < 3; round++) {
    parse(output);
    if (host.innerHTML === output) break;
    output = host.innerHTML;
  }
  return output;
}

/**
 * Clean the HTML of an editor before it is stored or shown. Scripts, event handlers, frames, form
 * controls and unsafe URLs are removed. Clean input is returned unchanged.
 * Without a document, for example on the server, the whole text is escaped.
 */
export function sdSanitizeEditorHtml(html: string | null | undefined): string {
  return sanitize(html, editorRules);
}

/** Clean HTML from data before the page shows it. Styles, ids and `data-*` are removed as well. */
export function sanitizePageHtml(html: string): string {
  return sanitize(html, pageRules);
}
