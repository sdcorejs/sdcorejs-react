// Adapted from SDCoreJS Angular v19 at 085d4788d (components/preview/src/preview-pdf), MIT.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useSdI18n } from '../../../../core/index.js';
import { GlyphChevronDown, GlyphChevronRight, GlyphExternalLink } from '../../../icon/src/lucide.js';
import { drawPage } from './pdf-page.js';
import type { PdfOutlineItem } from './preview-pdf.types.js';
import type { OpenPdf } from './use-pdf-document.js';
import type { PdfSearch } from './use-pdf-search.js';

const row = 176;
/** Pictures that are kept, and the number that is drawn at the same time. */
const pictures = { kept: 96, atOnce: 2 };

/** Draws small pages, a few at a time. The next one starts when the panel still wants it. */
function createPictures({ document, first }: OpenPdf, rotation: number) {
  const done = new Map<number, HTMLCanvasElement>();
  const waiting: (() => Promise<void>)[] = [];
  let running = 0;
  function next() {
    while (running < pictures.atOnce && waiting.length) {
      running++;
      // The page that was asked for last is the one on screen.
      void waiting.pop()!().finally(() => {
        running--;
        next();
      });
    }
  }
  return (number: number, signal: AbortSignal, show: (picture: HTMLCanvasElement) => void) => {
    const known = done.get(number);
    if (known) return show(known);
    waiting.push(async () => {
      if (signal.aborted) return;
      try {
        const page = await document.getPage(number);
        const scale = 120 / Math.max(...first);
        const canvas = await drawPage(
          page,
          { scale, rotation, density: Math.min(2, devicePixelRatio || 1) },
          signal,
        );
        done.set(number, canvas);
        if (done.size > pictures.kept) done.delete(done.keys().next().value!);
        show(canvas);
      } catch {
        // The number of the page stays without its picture.
      }
    });
    next();
  };
}
function Picture({ number, draw }: { number: number; draw: ReturnType<typeof createPictures> }) {
  const place = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const drawing = new AbortController();
    draw(number, drawing.signal, (picture) => place.current?.replaceChildren(picture));
    return () => drawing.abort();
  }, [number, draw]);
  return <span ref={place} className="sd-preview-pdf__thumb-picture" aria-hidden="true" />;
}

export function PdfThumbs({
  pdf,
  page,
  rotation,
  onGo,
  part,
}: {
  pdf: OpenPdf;
  page: number;
  rotation: number;
  onGo: (page: number) => void;
  part: (name: string) => string | undefined;
}) {
  const { t } = useSdI18n();
  const total = pdf.document.numPages;
  const list = useRef<HTMLDivElement>(null);
  const draw = useMemo(() => createPictures(pdf, rotation), [pdf, rotation]);
  const [range, setRange] = useState([Math.max(1, page - 4), Math.min(total, page + 12)] as const);
  const follow = () => {
    const { scrollTop, clientHeight } = list.current!;
    const from = Math.max(1, Math.floor(scrollTop / row) - 1);
    const to = Math.min(total, Math.ceil((scrollTop + (clientHeight || 800)) / row) + 2);
    setRange((old) => (old[0] === from && old[1] === to ? old : [from, to]));
  };
  /** The arrow keys take the focus along. */
  const focus = useRef(false);
  useEffect(() => {
    const target = list.current;
    if (!target) return;
    const top = (page - 1) * row;
    if (top < target.scrollTop) target.scrollTop = top;
    else if (top + row > target.scrollTop + target.clientHeight)
      target.scrollTop = top + row - target.clientHeight;
  }, [page]);
  useEffect(() => {
    if (!focus.current) return;
    const thumb = list.current?.querySelector<HTMLElement>(`[data-thumb="${page}"]`);
    if (!thumb) return;
    focus.current = false;
    thumb.focus({ preventScroll: true });
  }, [page, range]);
  function onKeyDown(event: KeyboardEvent) {
    const to = event.key === 'ArrowDown' ? page + 1 : event.key === 'ArrowUp' ? page - 1 : 0;
    if (to < 1 || to > total) return;
    event.preventDefault();
    focus.current = true;
    onGo(to);
  }
  const numbers = Array.from(
    { length: Math.max(0, range[1] - range[0] + 1) },
    (_, index) => range[0] + index,
  );
  const stop = numbers.includes(page) ? page : numbers[0];
  return (
    <div ref={list} className="sd-preview-pdf__thumbs" onScroll={follow} onKeyDown={onKeyDown}>
      <div style={{ height: total * row }}>
        {numbers.map((number) => (
          <button
            key={number}
            type="button"
            className="sd-preview-pdf__thumb"
            style={{ top: (number - 1) * row, height: row }}
            tabIndex={number === stop ? 0 : -1}
            aria-current={number === page ? 'page' : undefined}
            aria-label={t('core.component.preview-pdf.page-of', { current: number, total })}
            data-thumb={number}
            data-autoid={part('thumb-' + (number - 1))}
            onClick={() => onGo(number)}
          >
            <Picture number={number} draw={draw} />
            <span>{number}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

interface OutlineRow {
  item: PdfOutlineItem;
  level: number;
  above?: string;
}
export function PdfOutline({
  items,
  page,
  onGo,
}: {
  items: readonly PdfOutlineItem[];
  page: number;
  onGo: (page: number) => void;
}) {
  const { t } = useSdI18n();
  const tree = useRef<HTMLDivElement>(null);
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const rows: OutlineRow[] = [];
  const add = (list: readonly PdfOutlineItem[], level: number, above?: string) => {
    for (const item of list) {
      rows.push({ item, level, above });
      if (!closed.has(item.id)) add(item.children, level + 1, item.id);
    }
  };
  add(items, 1);
  // The chapter that the current page is in.
  const current = rows.filter(({ item }) => item.page !== null && item.page <= page).at(-1)?.item.id;
  const [last, setLast] = useState<string>();
  const stop = rows.some(({ item }) => item.id === last) ? last : (current ?? rows[0]?.item.id);
  const toggle = (id: string) =>
    setClosed((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const focus = (id: string | undefined) => {
    if (id === undefined) return;
    setLast(id);
    tree.current?.querySelector<HTMLElement>(`[data-outline="${id}"]`)?.focus();
  };
  function onKeyDown(event: KeyboardEvent, index: number) {
    const { item, above } = rows[index]!;
    const open = !closed.has(item.id);
    const keys: Record<string, () => void> = {
      ArrowDown: () => focus(rows[index + 1]?.item.id),
      ArrowUp: () => focus(rows[index - 1]?.item.id),
      Home: () => focus(rows[0]?.item.id),
      End: () => focus(rows.at(-1)?.item.id),
      ArrowRight: () =>
        item.children.length && !open ? toggle(item.id) : focus(open ? item.children[0]?.id : undefined),
      ArrowLeft: () => (item.children.length && open ? toggle(item.id) : focus(above)),
    };
    const run = keys[event.key];
    if (!run) return;
    event.preventDefault();
    run();
  }
  return (
    <div
      ref={tree}
      className="sd-preview-pdf__outline"
      role="tree"
      aria-label={t('core.component.preview-pdf.tab.outline')}
    >
      {rows.map(({ item, level }, index) => {
        const open = !closed.has(item.id);
        const Entry = item.url ? 'a' : 'button';
        return (
          <Entry
            key={item.id}
            {...(item.url
              ? { href: item.url, target: '_blank', rel: 'noopener noreferrer' }
              : { type: 'button' as const, 'aria-disabled': item.page === null || undefined })}
            className="sd-preview-pdf__entry"
            role="treeitem"
            aria-level={level}
            aria-expanded={item.children.length ? open : undefined}
            aria-selected={item.id === current}
            tabIndex={item.id === stop ? 0 : -1}
            data-outline={item.id}
            style={{ paddingInlineStart: 8 + (level - 1) * 14 }}
            onKeyDown={(event) => onKeyDown(event, index)}
            onClick={(event) => {
              setLast(item.id);
              // The arrow opens and closes. The rest of the row goes to the page.
              if ((event.target as Element).closest('[data-arrow]')) {
                event.preventDefault();
                toggle(item.id);
              } else if (item.page !== null) onGo(item.page);
            }}
          >
            <span className="sd-preview-pdf__arrow" data-arrow={item.children.length ? '' : undefined}>
              {item.children.length > 0 && (open ? <GlyphChevronDown /> : <GlyphChevronRight />)}
            </span>
            <span className="sd-preview-pdf__entry-title">{item.title}</span>
            {item.url ? <GlyphExternalLink /> : item.page !== null && <span>{item.page}</span>}
          </Entry>
        );
      })}
    </div>
  );
}

export function PdfHits({
  search,
  onGo,
  part,
}: {
  search: PdfSearch;
  onGo: (index: number) => void;
  part: (name: string) => string | undefined;
}) {
  const { t } = useSdI18n();
  const list = useRef<HTMLDivElement>(null);
  const { active, hits } = search;
  useEffect(() => {
    const target = list.current;
    const hit = target?.querySelector<HTMLElement>('[aria-current]');
    if (!target || !hit) return;
    const { offsetTop, offsetHeight } = hit;
    if (offsetTop < target.scrollTop || offsetTop + offsetHeight > target.scrollTop + target.clientHeight)
      target.scrollTop = offsetTop - target.clientHeight / 2;
  }, [active, hits]);
  return (
    <div ref={list} className="sd-preview-pdf__hits">
      {!hits.length && (
        <div className="sd-preview-pdf__none">
          {!search.term
            ? t('core.component.preview-pdf.search-placeholder')
            : search.busy
              ? t('core.component.preview-pdf.searching')
              : t('core.component.preview-pdf.search-no-results')}
        </div>
      )}
      {search.truncated && (
        <div className="sd-preview-pdf__none">
          {t('core.component.preview-pdf.search-truncated', { count: hits.length })}
        </div>
      )}
      {hits.map((hit, index) => (
        <button
          key={index}
          type="button"
          className="sd-preview-pdf__hit"
          aria-current={index === active ? 'true' : undefined}
          data-autoid={part('result-' + index)}
          onClick={() => onGo(index)}
        >
          <span className="sd-preview-pdf__hit-text">
            {hit.before}
            <mark>{hit.term}</mark>
            {hit.after}
          </span>
          <span className="sd-preview-pdf__hit-page">{hit.page}</span>
        </button>
      ))}
    </div>
  );
}
