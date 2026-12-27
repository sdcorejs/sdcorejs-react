/**
 * What the text of some HTML holds, tag by tag. `DOMParser` drops the parts that have no place in a document, and says
 * nothing about it. These rules are the tokenizer of the HTML standard, without what only matters for a document.
 */
export type HtmlToken =
  { type: 'start' | 'end'; name: string; attributes: boolean } | { type: 'comment' | 'doctype' };

/** Elements whose content is text. */
const TEXT_ELEMENTS = new Set([
  'script',
  'title',
  'textarea',
  'style',
  'xmp',
  'iframe',
  'noembed',
  'noframes',
  'noscript',
]);

export function htmlTokens(source: string): HtmlToken[] {
  const tokens: HtmlToken[] = [];
  let at = 0;
  /** Reads up to the end of the tag. An unfinished one is no tag. */
  function readTag(type: 'start' | 'end'): string | undefined {
    const name = take(/[^\s/>]*/y);
    let attributes = false;
    for (;;) {
      take(/[\s/]*/y);
      if (at >= source.length) return undefined;
      if (source[at] === '>') break;
      attributes = true;
      // A name can start with an equals sign.
      take(/=?[^\s/>=]*/y);
      take(/\s*/y);
      if (source[at] !== '=') continue;
      at++;
      take(/\s*/y);
      const quote = source[at];
      if (quote === '"' || quote === "'") {
        const end = source.indexOf(quote, at + 1);
        if (end === -1) at = source.length;
        else at = end + 1;
      } else take(/[^\s>]*/y);
    }
    at++;
    tokens.push({ type, name: name.toLowerCase(), attributes });
    return name.toLowerCase();
  }
  function take(pattern: RegExp): string {
    pattern.lastIndex = at;
    const [text] = pattern.exec(source)!;
    at += text.length;
    return text;
  }
  /** Skips to the end tag of an element with text. */
  function skipText(name: string) {
    const end = new RegExp(`</${name}(?=[\\s/>])`, 'gi');
    end.lastIndex = at;
    if (name === 'script') at = scriptEnd(source, at);
    else at = end.exec(source)?.index ?? source.length;
  }

  while (at < source.length) {
    const next = source.indexOf('<', at);
    if (next === -1) break;
    at = next + 1;
    const rest = source.slice(at, at + 9);
    if (/^[a-z]/i.test(rest)) {
      const name = readTag('start');
      if (name === 'plaintext') break;
      if (name && TEXT_ELEMENTS.has(name)) skipText(name);
    } else if (/^\/[a-z]/i.test(rest)) {
      at++;
      readTag('end');
    } else if (rest.startsWith('/>')) at += 2;
    else if (rest.startsWith('!--')) {
      tokens.push({ type: 'comment' });
      at += 3;
      const end = /^-?>|--!?>/.exec(source.slice(at));
      at = end ? at + end.index + end[0].length : source.length;
    } else if (/^[!?/]/.test(rest) && at < source.length - (rest === '/' ? 1 : 0)) {
      tokens.push({ type: /^!doctype/i.test(rest) ? 'doctype' : 'comment' });
      const end = source.indexOf('>', at);
      at = end === -1 ? source.length : end + 1;
    }
  }
  return tokens;
}

/** A script inside a comment inside a script does not end the outer one. */
function scriptEnd(source: string, from: number): number {
  const parts = /<!--|-->|<\/?script(?=[\s/>])/gi;
  parts.lastIndex = from;
  let comment = false;
  let nested = false;
  for (let part = parts.exec(source); part; part = parts.exec(source)) {
    const [text] = part;
    if (text === '<!--') {
      comment = true;
      // `<!-->` and `<!--->` are closed at once.
      parts.lastIndex = part.index + 2;
    } else if (text === '-->') comment = nested = false;
    else if (text[1] !== '/') nested ||= comment;
    else if (nested) nested = false;
    else return part.index;
  }
  return source.length;
}
