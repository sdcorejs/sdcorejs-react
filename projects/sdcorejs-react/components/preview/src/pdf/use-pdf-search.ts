// Adapted from SDCoreJS Angular v19 at 085d4788d (components/preview/src/preview-pdf), MIT.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { findPdfMatches, mapPdfText, searchPattern, type PdfMatch, type PdfText } from './pdf-text.js';

const most = { results: 1000, pages: 128 };
/** Letters shown before and after a result. */
const context = 30;
/** The words around a result, without half words at the ends. */
function around(text: string, { start, end }: PdfMatch) {
  const before = text.slice(Math.max(0, start - context), start);
  const after = text.slice(end, end + context);
  return {
    before: start > context ? '…' + before.slice(before.indexOf(' ') + 1) : before,
    term: text.slice(start, end),
    after:
      end + context < text.length ? after.slice(0, after.lastIndexOf(' ') + 1 || undefined) + '…' : after,
  };
}

export interface PdfHit {
  page: number;
  match: PdfMatch;
  before: string;
  term: string;
  after: string;
}
export interface PdfSearch {
  term: string;
  caseSensitive: boolean;
  wholeWord: boolean;
  hits: readonly PdfHit[];
  /** Place of the hit on show. -1 when there is none. */
  active: number;
  truncated: boolean;
  /** Still reading pages. */
  busy: boolean;
}
export const noSearch: PdfSearch = {
  term: '',
  caseSensitive: false,
  wholeWord: false,
  hits: [],
  active: -1,
  truncated: false,
  busy: false,
};

/** The text of the pages. It keeps the last ones, since a page on screen is asked for again. */
export function createPageTexts(document: PDFDocumentProxy) {
  const texts = new Map<number, Promise<PdfText>>();
  return (page: number) => {
    const known = texts.get(page);
    texts.delete(page);
    const text =
      known ??
      document
        .getPage(page)
        .then((proxy) => proxy.getTextContent())
        .then(({ items }) => mapPdfText(items));
    texts.set(page, text);
    if (texts.size > most.pages) texts.delete(texts.keys().next().value!);
    // A page that failed is read again the next time.
    text.catch(() => texts.delete(page));
    return text;
  };
}

export function usePdfSearch(document: PDFDocumentProxy | undefined) {
  const texts = useMemo(() => document && createPageTexts(document), [document]);
  const [state, setState] = useState<{ document?: PDFDocumentProxy; search: PdfSearch }>({
    search: noSearch,
  });
  const search = state.document === document ? state.search : noSearch;
  const token = useRef(0);
  useEffect(
    () => () => {
      token.current++;
    },
    [document],
  );

  /** Looks for a term from this page on. Undefined when a later call took over. */
  async function find(
    term: string,
    { caseSensitive, wholeWord }: Pick<PdfSearch, 'caseSensitive' | 'wholeWord'>,
    page: number,
  ): Promise<PdfSearch | undefined> {
    const own = ++token.current;
    const show = (next: PdfSearch) => {
      setState({ document, search: next });
      return next;
    };
    const base = { ...noSearch, term, caseSensitive, wholeWord };
    const pattern = searchPattern(term, caseSensitive, wholeWord);
    if (!pattern || !document || !texts) return show(base);
    setState((old) => ({
      document,
      search: { ...base, hits: old.document === document ? old.search.hits : [], busy: true },
    }));
    const hits: PdfHit[] = [];
    let truncated = false;
    for (let number = 1; number <= document.numPages && !truncated; number++) {
      const { text } = await texts(number).catch(() => ({ text: '' }));
      if (own !== token.current) return undefined;
      const found = findPdfMatches(text, pattern, most.results - hits.length + 1);
      for (const match of found) {
        if (hits.length === most.results) {
          truncated = true;
          break;
        }
        hits.push({ page: number, match, ...around(text, match) });
      }
    }
    const next = hits.findIndex((hit) => hit.page >= page);
    return show({ ...base, hits, truncated, active: hits.length ? Math.max(0, next) : -1 });
  }
  /** Goes to a hit. Behind the last one comes the first. */
  function go(to: number): PdfSearch {
    const { hits } = search;
    if (!hits.length) return search;
    const next = { ...search, active: (to + hits.length) % hits.length };
    setState({ document, search: next });
    return next;
  }
  function clear() {
    token.current++;
    setState({ search: noSearch });
  }
  return { search, texts, find, go, clear };
}
