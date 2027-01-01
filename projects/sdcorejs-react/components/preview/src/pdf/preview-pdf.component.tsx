// Adapted from SDCoreJS Angular v19 at f10b97102 (components/preview/src/preview-pdf), MIT.
import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { useSdI18n } from '../../../../core/index.js';
import type { I18nKey } from '../../../../i18n/index.js';
import { SdUtilities, sdIsSafeResourceUrl, sdOpenExternal } from '../../../../utilities/extensions/index.js';
import {
  GlyphArrowLeftRight,
  GlyphChevronLeft,
  GlyphChevronRight,
  GlyphChevronsLeft,
  GlyphChevronsRight,
  GlyphCircleAlert,
  GlyphDownload,
  GlyphExternalLink,
  GlyphFile,
  GlyphFileText,
  GlyphList,
  GlyphLoading,
  GlyphMaximize2,
  GlyphMenu,
  GlyphMinimize2,
  GlyphPrinter,
  GlyphRefreshCw,
  GlyphRotateCw,
  GlyphScan,
  GlyphSearch,
  GlyphWifiOff,
  GlyphZoomIn,
  GlyphZoomOut,
} from '../../../icon/src/lucide.js';
import { useFullscreen } from '../media.js';
import { isLoader, printPdf } from './pdf-engine.js';
import { PdfFind } from './pdf-find.js';
import { PdfPage } from './pdf-page.js';
import { PdfHits, PdfOutline, PdfThumbs } from './pdf-panel.js';
import { steadySelection, type PdfMatch } from './pdf-text.js';
import { PdfButton, PdfMenu, type PdfAction } from './pdf-toolbar.js';
import { renewals, usePdfDocument } from './use-pdf-document.js';
import { usePdfLayout } from './use-pdf-layout.js';
import { usePdfSearch, type PdfSearch } from './use-pdf-search.js';
import type {
  PdfScrollMode,
  PdfSearchOptions,
  PdfSidebarMode,
  PdfSource,
  SdPreviewPdfProps,
} from './preview-pdf.types.js';

/** A value the user changes. Another value of the property replaces it. */
function useSeeded<T>(seed: T) {
  const [state, setState] = useState({ seed, value: seed });
  if (state.seed !== seed) setState({ seed, value: seed });
  return [state.seed === seed ? state.value : seed, (value: T) => setState({ seed, value })] as const;
}
/** The address of a source that a browser can open by itself. */
function plainUrl(source: PdfSource | undefined): string | undefined {
  if (typeof source === 'string') return source;
  if (!source || typeof source !== 'object' || !('url' in source)) return undefined;
  return source.httpHeaders || source.withCredentials ? undefined : source.url;
}
/** The bytes that were given, for a file that PDF.js cannot read. */
function bytesOf(source: PdfSource | undefined) {
  if (!source || typeof source === 'string' || 'url' in source) return undefined;
  return ('data' in source ? source.data : source) as Blob | ArrayBuffer | Uint8Array<ArrayBuffer>;
}
const urlOf = (source: PdfSource | undefined) =>
  typeof source === 'string' ? source : source && 'url' in source ? source.url : '';
function nameInUrl(url: string) {
  if (/^(data|blob):/i.test(url)) return '';
  const path = url.split(/[?#]/)[0]!;
  const last = path.slice(path.lastIndexOf('/') + 1);
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}
const isPdfName = (name: string | undefined): name is string => !!name && /\.pdf$/i.test(name);
const none: readonly (PdfMatch & { active: boolean })[] = [];
const tabs = ['thumbnails', 'outline', 'search'] as const;
/** As in the style sheet. */
const panelWidth = 232;
/** Height of the find bar with the space around it. */
const findBar = 64;
const wide = 960;
const narrow = 560;

/** Shows a PDF document. It fills its place, so the place needs a height. */
export function SdPreviewPdf({
  ref,
  autoId,
  source,
  title,
  startPage = 1,
  initialZoom = 'page-width',
  sidebar = 'thumbnails',
  sidebarOpen = true,
  scrollMode = 'continuous',
  showToolbar = true,
  downloadable = true,
  password,
  httpHeaders,
  theme = 'dark',
  autoFocus = false,
  onLoaded,
  onPageChange,
  onZoomChange,
  onDownload,
  onLoadError,
  onSearchChange,
}: SdPreviewPdfProps) {
  const { t } = useSdI18n();
  const text = (name: string, params?: Record<string, string | number>) =>
    t(('core.component.preview-pdf.' + name) as I18nKey, params);
  const uid = useId();
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const { state, documentKey, outline, resolved, retry, onPageError } = usePdfDocument({
    source,
    password,
    httpHeaders,
    onLoaded,
    onLoadError,
  });
  const pdf = state.stage === 'ready' ? state.pdf : undefined;
  const total = pdf?.document.numPages ?? 0;

  // Page and rotation belong to one document. Another try keeps them.
  const [place, setPlace] = useState({ key: documentKey, page: startPage, rotation: 0 });
  const here = place.key === documentKey ? place : { key: documentKey, page: startPage, rotation: 0 };
  if (place !== here) setPlace(here);
  const page = total ? Math.min(total, Math.max(1, Math.trunc(here.page) || 1)) : 1;
  const { rotation } = here;
  const [zoom, setZoomMode] = useSeeded(initialZoom);
  const [mode, setMode] = useSeeded<PdfScrollMode>(scrollMode);
  const [panel, setPanel] = useSeeded<PdfSidebarMode>(sidebar);
  /** Undefined until the user decides. */
  const [opened, setOpened] = useState<boolean>();
  const [width, setWidth] = useState(0);
  const size = width >= wide ? 'wide' : width >= narrow ? 'medium' : 'narrow';
  const panelOpen = !!pdf && panel !== 'none' && (opened ?? (sidebarOpen && size === 'wide'));
  const [finding, setFinding] = useState(false);
  const [busy, setBusy] = useState(false);
  const fullscreen = useFullscreen(host);
  const id = autoId ? 'components-preview-pdf-' + autoId : undefined;
  const part = (name: string) => id && id + '-' + name;

  const { search, texts, find, go, clear } = usePdfSearch(pdf?.document);
  const layout = usePdfLayout({
    stage,
    pdf,
    page,
    zoom,
    rotation,
    mode,
    // While there are matches the first page starts below the find bar. Only then a match at its top can show.
    lead: finding && search.hits.length && size !== 'narrow' ? findBar : 0,
    onPage: (page) => {
      setPlace({ ...here, page });
      onPageChange?.(page);
    },
    onZoom: setZoomMode,
  });

  useEffect(() => {
    const target = host.current;
    if (!target) return;
    const observer = new ResizeObserver(() => setWidth(target.clientWidth));
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (autoFocus) stage.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only at the start
  }, []);
  useEffect(() => (stage.current ? steadySelection(stage.current) : undefined), []);
  const zoomed = useRef(onZoomChange);
  useLayoutEffect(() => {
    zoomed.current = onZoomChange;
  });
  const scale = pdf && layout.ready ? layout.scale : 0;
  useEffect(() => {
    if (scale) zoomed.current?.(scale);
  }, [scale]);

  // A result shows in the middle of the viewer, as soon as its page is there.
  const wanted = useRef(false);
  const reveal = useCallback((layer: HTMLElement) => {
    const mark = wanted.current && layer.querySelector('[data-active]');
    const target = stage.current;
    if (!mark || !target) return;
    wanted.current = false;
    const box = mark.getBoundingClientRect();
    const room = target.getBoundingClientRect();
    // The find bar lies over the top of the viewer, except in a narrow one.
    const bar = host.current?.querySelector('.sd-preview-pdf__find')?.getBoundingClientRect();
    if (box.top < Math.max(room.top, bar?.bottom ?? 0) || box.bottom > room.bottom)
      target.scrollTop += box.top - room.top - (room.height - box.height) / 2;
    if (box.left < room.left || box.right > room.right)
      target.scrollLeft += box.left - room.left - (room.width - box.width) / 2;
  }, []);
  function showHit(next: PdfSearch) {
    const hit = next.hits[next.active];
    onSearchChange?.({
      term: next.term,
      total: next.hits.length,
      current: next.active + 1,
      truncated: next.truncated,
    });
    if (!hit) return;
    wanted.current = true;
    if (!layout.isVisible(hit.page)) layout.show(hit.page);
  }
  const typing = useRef(0);
  async function runSearch(term: string, options: PdfSearchOptions = {}): Promise<number> {
    window.clearTimeout(typing.current);
    const { caseSensitive = search.caseSensitive, wholeWord = search.wholeWord } = options;
    const result = await find(term, { caseSensitive, wholeWord }, page);
    if (result) showHit(result);
    return result?.hits.length ?? 0;
  }
  const [term, setTerm] = useState('');
  useEffect(() => () => window.clearTimeout(typing.current), []);
  function onType(value: string, composing: boolean) {
    setTerm(value);
    window.clearTimeout(typing.current);
    if (!composing) typing.current = window.setTimeout(() => void runSearch(value), 200);
  }
  function focusField() {
    field.current?.focus();
    field.current?.select();
  }
  // At once, so the letters typed right after Ctrl+F reach the field.
  useLayoutEffect(() => {
    if (finding) focusField();
  }, [finding]);
  function openSearch() {
    if (!pdf) return;
    setFinding(true);
    focusField();
  }
  function clearSearch() {
    window.clearTimeout(typing.current);
    const had = !!search.term;
    setTerm('');
    clear();
    if (had) onSearchChange?.({ term: '', total: 0, current: 0, truncated: false });
  }
  function closeSearch() {
    setFinding(false);
    clearSearch();
    stage.current?.focus({ preventScroll: true });
  }
  function step(by: 1 | -1) {
    if (search.hits.length) showHit(go(search.active + by));
  }
  const matches = useMemo(() => {
    const pages = new Map<number, (PdfMatch & { active: boolean })[]>();
    search.hits.forEach(({ page, match }, index) => {
      const list = pages.get(page) ?? [];
      list.push({ ...match, active: index === search.active });
      pages.set(page, list);
    });
    return pages;
  }, [search]);

  const given = isLoader(source) ? resolved : (source ?? undefined);
  const raw = bytesOf(given);
  const file = given instanceof File ? given.name : nameInUrl(urlOf(given));
  const name = title || pdf?.served || file || pdf?.meta.title || text('title');
  function fileName() {
    const own = [pdf?.served, file].find(isPdfName);
    if (own) return own;
    const base = (title || pdf?.meta.title || 'document').replace(/[\\/:*?"<>|]+/g, '-').trim();
    return isPdfName(base) ? base : base + '.pdf';
  }
  const bytes = async () => new Uint8Array(await pdf!.document.getData());
  const asBlob = async () => new Blob([await bytes()], { type: 'application/pdf' });
  async function download(): Promise<boolean> {
    if (!downloadable) return false;
    const url = plainUrl(given);
    const saved = fileName();
    try {
      if (pdf) SdUtilities.download(new File([await asBlob()], saved, { type: 'application/pdf' }), saved);
      else if (raw) SdUtilities.download(new File([raw], saved), saved);
      else if (url && sdIsSafeResourceUrl(url)) SdUtilities.download(url, saved);
      else return false;
    } catch (error) {
      console.error('[SdPreviewPdf] The file could not be saved.', error);
      return false;
    }
    onDownload?.({ fileName: saved });
    return true;
  }
  function openInNewTab(): boolean {
    if (!downloadable || !pdf) return false;
    const url = plainUrl(given);
    if (url && /^https?:/i.test(new URL(url, document.baseURI).protocol))
      return (sdOpenExternal(new URL(url, document.baseURI).href), true);
    // The browser opens a tab only during the click. The file follows.
    const tab = window.open('', '_blank');
    if (!tab) return false;
    tab.opener = null;
    void asBlob().then(
      (blob) => {
        const address = URL.createObjectURL(blob);
        tab.location.replace(address);
        window.setTimeout(() => URL.revokeObjectURL(address), 60_000);
      },
      () => tab.close(),
    );
    return true;
  }
  async function print(): Promise<boolean> {
    if (!pdf || busy) return false;
    setBusy(true);
    try {
      return await printPdf(await bytes(), name);
    } catch {
      return false;
    } finally {
      setBusy(false);
    }
  }

  function rotate(direction: 'left' | 'right') {
    layout.keepMiddle();
    setPlace({ ...here, page, rotation: (rotation + (direction === 'right' ? 90 : 270)) % 360 });
  }
  function changeZoom(next: typeof zoom) {
    layout.keepMiddle();
    setZoomMode(next);
  }
  function changeMode(next: PdfScrollMode) {
    layout.hold(page);
    setMode(next);
  }
  function openPanel(next: PdfSidebarMode) {
    setPanel(next);
    setOpened(next !== 'none');
    if (next === 'search') openSearch();
  }
  const togglePanel = () =>
    panelOpen ? setOpened(false) : (setPanel(panel === 'none' ? 'thumbnails' : panel), setOpened(true));
  /** On a narrow viewer the panel covers the document. */
  function fromPanel(act: () => void) {
    act();
    if (size === 'narrow') setOpened(false);
  }

  useImperativeHandle(ref, () => ({
    page,
    totalPages: total,
    zoom: layout.scale,
    goToPage: layout.show,
    nextPage: () => layout.show(page + 1),
    prevPage: () => layout.show(page - 1),
    zoomIn: () => layout.zoomBy(1),
    zoomOut: () => layout.zoomBy(-1),
    setZoom: changeZoom,
    rotate,
    setScrollMode: changeMode,
    setSidebar: openPanel,
    search: (term, options) => {
      setTerm(term);
      setFinding(true);
      return runSearch(term, options);
    },
    searchNext: () => step(1),
    searchPrev: () => step(-1),
    clearSearch,
    download,
    openInNewTab,
    print,
    toggleFullscreen: () => fullscreen.toggle?.(),
    retry,
    focus: () => stage.current?.focus(),
  }));

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    const { key } = event;
    const run = (act: () => unknown) => {
      event.preventDefault();
      act();
    };
    const control = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey;
    if (control && key.toLowerCase() === 'f' && pdf) return run(openSearch);
    if (control && key.toLowerCase() === 'p' && pdf) return run(print);
    if (event.ctrlKey || event.metaKey || event.altKey || !pdf) return;
    if (key === 'Escape' && finding) {
      // A dialog around the viewer stays open.
      event.stopPropagation();
      return run(closeSearch);
    }
    if (key === 'F3') return run(() => step(event.shiftKey ? -1 : 1));
    if ((event.target as Element).matches('input, textarea, select, [contenteditable]')) return;
    const keys: Record<string, () => void> = {
      ArrowLeft: () => layout.show(page - 1),
      PageUp: () => layout.show(page - 1),
      ArrowRight: () => layout.show(page + 1),
      PageDown: () => layout.show(page + 1),
      Home: () => layout.show(1),
      End: () => layout.show(total),
      '+': () => layout.zoomBy(1),
      '=': () => layout.zoomBy(1),
      '-': () => layout.zoomBy(-1),
      '0': () => changeZoom('page-fit'),
      r: () => rotate('right'),
      R: () => rotate('left'),
      ...(fullscreen.toggle && { f: fullscreen.toggle }),
    };
    if (keys[key]) run(keys[key]);
  }

  const paged = mode === 'page';
  const zoomActions: PdfAction[] = [
    {
      id: 'zoom-out',
      icon: <GlyphZoomOut />,
      label: text('zoom-out'),
      shortcut: '-',
      disabled: !layout.canZoom[0],
      run: () => layout.zoomBy(-1),
    },
    {
      id: 'zoom-in',
      icon: <GlyphZoomIn />,
      label: text('zoom-in'),
      shortcut: '+',
      disabled: !layout.canZoom[1],
      run: () => layout.zoomBy(1),
    },
  ];
  const viewActions: PdfAction[] = [
    zoom === 'page-width'
      ? {
          id: 'fit-page',
          icon: <GlyphScan />,
          label: text('fit-page'),
          shortcut: '0',
          run: () => changeZoom('page-fit'),
        }
      : {
          id: 'fit-width',
          icon: <GlyphArrowLeftRight />,
          label: text('fit-width'),
          run: () => changeZoom('page-width'),
        },
    {
      id: 'rotate',
      icon: <GlyphRotateCw />,
      label: text('rotate'),
      shortcut: 'R',
      run: () => rotate('right'),
    },
  ];
  const pageActions: PdfAction[] = [
    {
      id: 'prev',
      icon: <GlyphChevronLeft />,
      label: text('prev-page'),
      shortcut: '←',
      disabled: page <= 1,
      run: () => layout.show(page - 1),
    },
    {
      id: 'next',
      icon: <GlyphChevronRight />,
      label: text('next-page'),
      shortcut: '→',
      disabled: page >= total,
      run: () => layout.show(page + 1),
    },
  ];
  const printAction: PdfAction = {
    id: 'print',
    icon: busy ? <GlyphLoading /> : <GlyphPrinter />,
    label: text('print'),
    shortcut: 'Ctrl+P',
    disabled: busy,
    run: () => void print(),
  };
  const saveActions: PdfAction[] = downloadable
    ? [
        { id: 'open-new-tab', icon: <GlyphExternalLink />, label: text('open-new-tab'), run: openInNewTab },
        { id: 'download', icon: <GlyphDownload />, label: text('download'), run: () => void download() },
      ]
    : [];
  const fullscreenActions: PdfAction[] = fullscreen.toggle
    ? [
        {
          id: 'fullscreen',
          icon: fullscreen.active ? <GlyphMinimize2 /> : <GlyphMaximize2 />,
          label: text('fullscreen'),
          shortcut: 'F',
          pressed: fullscreen.active,
          run: fullscreen.toggle,
        },
      ]
    : [];
  const orderActions: PdfAction[] = [
    {
      id: 'scroll-mode',
      icon: paged ? <GlyphList /> : <GlyphFile />,
      label: text(paged ? 'scroll-continuous' : 'scroll-page'),
      run: () => changeMode(paged ? 'continuous' : 'page'),
    },
    {
      id: 'first',
      icon: <GlyphChevronsLeft />,
      label: text('first-page'),
      shortcut: 'Home',
      disabled: page <= 1,
      run: () => layout.show(1),
    },
    {
      id: 'last',
      icon: <GlyphChevronsRight />,
      label: text('last-page'),
      shortcut: 'End',
      disabled: page >= total,
      run: () => layout.show(total),
    },
  ];
  // What does not fit in the bar goes into the menu.
  const inBar = {
    view: showToolbar && size === 'wide' ? viewActions : [],
    file:
      size === 'wide'
        ? [printAction, ...saveActions, ...fullscreenActions]
        : size === 'narrow' && showToolbar
          ? []
          : saveActions,
  };
  const inMenu = [
    ...(showToolbar && size === 'narrow' ? zoomActions : []),
    ...(showToolbar && size !== 'wide' ? viewActions : []),
    ...(showToolbar ? orderActions : []),
    ...(size === 'narrow' && showToolbar ? saveActions : []),
    ...(size !== 'wide' ? [printAction, ...fullscreenActions] : []),
  ];
  const put = (action: PdfAction) => <PdfButton key={action.id} action={action} autoId={part(action.id)} />;

  function onTabKey(event: KeyboardEvent<HTMLElement>) {
    const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!by) return;
    event.preventDefault();
    const at = (tabs.findIndex((mode) => mode === panel) + by + tabs.length) % tabs.length;
    setPanel(tabs[at]!);
    (event.currentTarget.children[at] as HTMLElement).focus();
  }
  const status = (icon: ReactNode, heading: string, hint?: string, more?: ReactNode) => (
    <div className="sd-preview-pdf__status" role={state.stage === 'error' ? 'alert' : 'status'}>
      {icon}
      <strong>{heading}</strong>
      {hint}
      {more}
    </div>
  );
  const error = state.stage === 'error' ? state : undefined;
  const tired = error?.renewed;
  return (
    // The keys of the viewer work wherever the focus is inside of it.
    <div
      ref={host}
      className="sd-preview-pdf"
      role="region"
      aria-label={name}
      data-theme={theme}
      data-size={size}
      data-stage={state.stage}
      data-fullscreen={fullscreen.active || undefined}
      data-autoid={id}
      onKeyDown={onKeyDown}
    >
      {pdf && (
        <div className="sd-preview-pdf__bar" role="toolbar" aria-label={text('title')}>
          <div className="sd-preview-pdf__start">
            <button
              type="button"
              className="sd-preview-pdf__button"
              aria-expanded={panelOpen}
              aria-controls={panelOpen ? uid + 'panel' : undefined}
              aria-label={text('toggle-sidebar')}
              title={text('toggle-sidebar')}
              data-autoid={part('sidebar-toggle')}
              onClick={togglePanel}
            >
              <GlyphMenu />
            </button>
            {size !== 'narrow' && (
              <strong className="sd-preview-pdf__name" title={name}>
                {name}
              </strong>
            )}
          </div>
          {showToolbar && (
            <div className="sd-preview-pdf__center">
              {paged && put(pageActions[0]!)}
              <PageField
                page={page}
                total={total}
                label={text('page-of', { current: page, total })}
                autoId={part('page-input')}
                onGo={layout.show}
              />
              {paged && put(pageActions[1]!)}
              {size !== 'narrow' && (
                <>
                  <span className="sd-preview-pdf__divider" />
                  {put(zoomActions[0]!)}
                  <span className="sd-preview-pdf__zoom" data-autoid={part('zoom-readout')}>
                    {Math.round(layout.scale * 100)}%
                  </span>
                  {put(zoomActions[1]!)}
                </>
              )}
              {inBar.view.map(put)}
            </div>
          )}
          <div className="sd-preview-pdf__end">
            <button
              type="button"
              className="sd-preview-pdf__button"
              aria-expanded={finding}
              aria-controls={finding ? uid + 'find' : undefined}
              aria-label={text('search')}
              title={text('search') + ' (Ctrl+F)'}
              data-autoid={part('search')}
              onClick={finding ? closeSearch : openSearch}
            >
              <GlyphSearch />
            </button>
            {inBar.file.map(put)}
            <PdfMenu actions={inMenu} part={part} />
          </div>
        </div>
      )}
      <div className="sd-preview-pdf__body">
        {pdf && finding && (
          <PdfFind
            id={uid + 'find'}
            field={field}
            term={term}
            search={search}
            options={width - (panelOpen && size !== 'narrow' ? panelWidth : 0) >= 440}
            part={part}
            onType={onType}
            onSearch={(options) => void runSearch(term, options)}
            onStep={step}
            onClose={closeSearch}
          />
        )}
        {panelOpen && (
          <div
            id={uid + 'panel'}
            className="sd-preview-pdf__panel"
            role="group"
            aria-label={text('tab.' + panel)}
          >
            <div className="sd-preview-pdf__tabs" role="tablist" onKeyDown={onTabKey}>
              {tabs.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  role="tab"
                  id={uid + 'tab-' + mode}
                  aria-selected={mode === panel}
                  aria-controls={mode === panel ? uid + 'tabpanel' : undefined}
                  tabIndex={mode === panel ? 0 : -1}
                  data-autoid={part('tab-' + mode)}
                  onClick={() => openPanel(mode)}
                >
                  {text('tab.' + mode)}
                </button>
              ))}
            </div>
            <div
              id={uid + 'tabpanel'}
              className="sd-preview-pdf__tabpanel"
              role="tabpanel"
              aria-labelledby={uid + 'tab-' + panel}
            >
              {panel === 'thumbnails' ? (
                <PdfThumbs
                  pdf={pdf}
                  page={page}
                  rotation={rotation}
                  part={part}
                  onGo={(to) => fromPanel(() => layout.show(to))}
                />
              ) : panel === 'outline' ? (
                outline?.length ? (
                  <PdfOutline items={outline} page={page} onGo={(to) => fromPanel(() => layout.show(to))} />
                ) : (
                  outline && <div className="sd-preview-pdf__none">{text('outline-empty')}</div>
                )
              ) : (
                <PdfHits search={search} part={part} onGo={(index) => fromPanel(() => showHit(go(index)))} />
              )}
            </div>
          </div>
        )}
        <div className="sd-preview-pdf__view">
          <div
            ref={stage}
            className="sd-preview-pdf__stage"
            tabIndex={0}
            aria-label={text('title')}
            role="group"
            onScroll={layout.onScroll}
          >
            {state.stage === 'empty' &&
              status(
                <GlyphFileText className="sd-preview-pdf__mark" />,
                text('empty.title'),
                text('empty.subtitle'),
              )}
            {state.stage === 'loading' &&
              status(
                <GlyphLoading className="sd-preview-pdf__mark" />,
                state.renewal
                  ? text('retrying', { current: state.renewal, total: renewals })
                  : text('loading'),
                undefined,
                state.progress !== undefined && (
                  <progress max={1} value={state.progress} aria-label={text('loading')} />
                ),
              )}
            {error &&
              status(
                error.error.reason === 'network' ? (
                  <GlyphWifiOff className="sd-preview-pdf__mark" />
                ) : (
                  <GlyphCircleAlert className="sd-preview-pdf__mark" />
                ),
                text(tired ? 'renewal.title' : `error.${error.error.reason}.title`),
                tired ? text('renewal.body', { total: renewals }) : text(`error.${error.error.reason}.body`),
                <div className="sd-preview-pdf__actions">
                  <button type="button" data-autoid={part('retry')} onClick={retry}>
                    <GlyphRefreshCw /> {text('error.retry')}
                  </button>
                  {downloadable && error.error.reason !== 'network' && (!!raw || !!plainUrl(given)) && (
                    <button type="button" data-autoid={part('download')} onClick={() => void download()}>
                      <GlyphDownload /> {text('error.download-raw')}
                    </button>
                  )}
                </div>,
              )}
            {pdf && texts && layout.ready && (
              <div className="sd-preview-pdf__pages" style={{ width: layout.width, height: layout.height }}>
                {layout.visible.map(({ number, top, width, height }) => (
                  <PdfPage
                    key={number}
                    pdfjs={pdf.pdfjs}
                    document={pdf.document}
                    number={number}
                    scale={layout.scale}
                    rotation={rotation}
                    matches={matches.get(number) ?? none}
                    textOf={texts}
                    label={text('page-of', { current: number, total })}
                    failure={text('error.unknown.title')}
                    style={{ top, width, height, left: (layout.width - width) / 2 }}
                    onSize={layout.measured}
                    onMarks={reveal}
                    onError={onPageError}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** The number of the page. Leaving the field without Enter brings the current page back. */
function PageField({
  page,
  total,
  label,
  autoId,
  onGo,
}: {
  page: number;
  total: number;
  label: string;
  autoId?: string;
  onGo: (page: number) => void;
}) {
  // What someone types belongs to one page. Another page shows its own number.
  const [draft, setDraft] = useState<{ page: number; value: string }>();
  const value = draft?.page === page ? draft.value : String(page);
  return (
    <span className="sd-preview-pdf__page-field">
      <input
        type="text"
        inputMode="numeric"
        value={value}
        aria-label={label}
        data-autoid={autoId}
        style={{ width: Math.max(2, String(total).length) + 2 + 'ch' }}
        onFocus={(event) => event.target.select()}
        onChange={(event) => setDraft({ page, value: event.target.value })}
        onBlur={() => setDraft(undefined)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          const to = Number(value);
          setDraft(undefined);
          if (Number.isInteger(to) && to >= 1 && to <= total) onGo(to);
        }}
      />
      <span>/ {total}</span>
    </span>
  );
}
