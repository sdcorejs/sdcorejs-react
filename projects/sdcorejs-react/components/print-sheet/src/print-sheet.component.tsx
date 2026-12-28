// Adapted from SDCoreJS Angular v19 at 085d4788d (components/print-sheet/src/print-sheet.component), MIT.
import {
  use,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import type { I18nKey } from '../../../i18n/index.js';
import { SdCoreProvider, useSdI18n } from '../../../core/index.js';
import { useOwn } from '../../../core/use-own.js';
import { SdInputNumber } from '../../../forms/input-number/index.js';
import { SdSelect } from '../../../forms/select/index.js';
import { SdButton } from '../../button/index.js';
import { SdDataState } from '../../data-state/index.js';
import { SdInform } from '../../inform/index.js';
import { SD_PRINT_SHEET_ADAPTER, sdWindowPrintSheetAdapter } from './print-sheet.adapter.js';
import {
  sdFormatPrintMargin,
  sdParsePrintMargin,
  sdPrintContentSize,
  sdPrintLabelLayout,
  sdPrintPageCss,
  sdPrintPageSize,
} from './print-sheet.layout.js';
import {
  SD_PAPERS,
  SD_PRINT_SHEET_DEFAULT_MARGIN,
  type SdPaper,
  type SdPaperGrid,
  type SdPaperId,
  type SdPrintSheetError,
  type SdPrintSheetOrientation,
  type SdPrintSheetPreview,
  type SdPrintSheetProgress,
} from './print-sheet.model.js';
import {
  NO_FAILURES,
  PrintRun,
  printable,
  type Failures,
  type SdPrintLabelContext,
} from './print-sheet.run.js';
import { PrintSession } from './print-sheet.session.js';

/** CSS pixels in one millimetre. */
const MM = 96 / 25.4;
/** In px: around the pages of the preview, and between two of them before they are scaled. */
const PADDING = 16;
const GAP = 16;

export interface SdPrintSheetRef {
  /**
   * Opens the print dialog. Waits while `ready` is `false`, and ends when the dialog has closed.
   * It rejects when another sheet is the active one, when the adapter throws, or when the sheet is removed first.
   */
  print(): Promise<void>;
}
export interface SdPrintSheetProps<T = unknown> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdPrintSheetRef>;
  /** Without it the sheet keeps the paper. An unknown id is A4. @defaultValue 'A4' */
  paper?: SdPaperId | SdPaper;
  onPaperChange?: (paper: SdPaperId | SdPaper) => void;
  /** To choose from. Without any there is no choice. */
  papers?: readonly (SdPaperId | SdPaper)[] | null;
  /** @defaultValue 'portrait' */
  orientation?: SdPrintSheetOrientation | null;
  /** 1 to 4 lengths in `mm`, like in CSS. @defaultValue that of the paper, or '10mm' */
  margin?: string | null;
  /** For labels. The labels render anew when an item is another one. */
  items?: readonly T[] | null;
  /** One label. With it the sheet prints labels, without it the children. */
  renderLabel?: (context: SdPrintLabelContext<T>) => ReactNode;
  /** Of each item. Without it the sheet keeps the number. @defaultValue 1 */
  copies?: number;
  onCopiesChange?: (copies: number) => void;
  /** Empty cells before the first label, on a paper with a grid that is partly used. @defaultValue 0 */
  startAt?: number;
  onStartAtChange?: (startAt: number) => void;
  /** `false` as long as the content is being prepared. @defaultValue true */
  ready?: boolean;
  /** Labels prepared so far, shown while `ready` is `false`. */
  progress?: SdPrintSheetProgress | null;
  /** @defaultValue 'fit' */
  preview?: SdPrintSheetPreview | null;
  hideToolbar?: boolean;
  /** Own controls, in front of the print button. */
  toolbar?: ReactNode;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string;
  /** A class on the outer element. */
  className?: string;
  /** Styles on the outer element. */
  style?: CSSProperties;
  /** The document. */
  children?: ReactNode;
  onBeforePrint?: () => void;
  onAfterPrint?: () => void;
  /** Once for each label that failed. */
  onError?: (error: SdPrintSheetError) => void;
}

function resolvePaper(value: SdPaperId | SdPaper | null | undefined): SdPaper | null {
  if (typeof value === 'string') return Object.hasOwn(SD_PAPERS, value) ? SD_PAPERS[value] : null;
  return value && value.width > 0 && value.height > 0 ? value : null;
}
const hasContent = (element: HTMLElement) =>
  [...element.childNodes].some(
    ({ nodeType, nodeValue }) => nodeType === 1 || (nodeType === 3 && !!nodeValue?.trim()),
  );
const cellsOf = ({ cols, rows }: SdPaperGrid) =>
  Math.max(1, Math.floor(cols)) * Math.max(1, Math.floor(rows));
const NO_ITEMS: never[] = [];
const sameItems = (a: readonly unknown[], b: readonly unknown[]) =>
  a === b || (a.length === b.length && a.every((item, index) => Object.is(item, b[index])));

/** The same list as long as it holds the same items, so that an inline list does not render all labels anew. */
function useItems<T>(next: readonly T[]) {
  const [items, setItems] = useState(next);
  if (sameItems(items, next)) return items;
  setItems(next);
  return next;
}
/** The labels on their pages. Without `labels` there are none. */
function useRun<T>(labels: boolean, items: readonly T[], copies: number, startAt: number, cells: number) {
  return useMemo(
    () => (labels ? new PrintRun(items, copies, startAt, cells) : null),
    [labels, items, copies, startAt, cells],
  );
}
/** The document can change without a new render of the sheet. */
function useContent(area: HTMLElement | null, start: boolean) {
  const [filled, setFilled] = useState(start);
  useLayoutEffect(() => {
    if (!area) return;
    const update = () => setFilled(hasContent(area));
    update();
    const observer = new MutationObserver(update);
    observer.observe(area, { childList: true, characterData: true, subtree: true });
    return () => observer.disconnect();
  }, [area]);
  return filled;
}
/** The width of the preview, and how many pages the document takes. */
function useSize(region: HTMLElement | null, area: HTMLElement | null) {
  const [width, setWidth] = useState(0);
  const [pages, setPages] = useState(1);
  useLayoutEffect(() => {
    if (!region) return;
    const measure = () => {
      setWidth(region.clientWidth);
      const page = area?.parentElement
        ?.querySelector('.sd-print-sheet__ruler')
        ?.getBoundingClientRect().height;
      if (area && page) setPages(Math.max(1, Math.ceil((area.getBoundingClientRect().height - 0.5) / page)));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(region);
    if (area) observer.observe(area);
    return () => observer.disconnect();
  }, [region, area]);
  return { width, pages };
}

/** A count from 1. An empty field keeps the last one, and shows it again when it is left. */
function Count(props: { label: string; value: number; max: number; onChange: (value: number) => void }) {
  const [empty, setEmpty] = useState(false);
  return (
    <SdInputNumber
      size="sm"
      type="positive"
      hideInlineError
      precision={0}
      min={1}
      max={props.max}
      label={props.label}
      model={empty ? null : props.value}
      onSdChange={(value) => {
        setEmpty(value == null);
        if (value != null) props.onChange(Math.max(1, Math.floor(value)));
      }}
      onSdBlur={() => setEmpty(false)}
    />
  );
}

/**
 * Pages of a paper size: they are previewed, and only they are printed, without `@media print` rules in the
 * application. The children are the document, or `renderLabel` makes one label for each item and copy.
 */
export function SdPrintSheet<T = unknown>(props: SdPrintSheetProps<T>) {
  const { ref, items: given, renderLabel, ready = true, progress, autoId, children } = props;
  const { t } = useSdI18n();
  const captionId = useId();
  const root = autoId ? 'components-print-sheet-' + autoId : undefined;
  const id = (name: string) => root && root + '-' + name;
  const labels = !!renderLabel;

  const [chosen, keepPaper] = useOwn(props.paper, 'A4' as SdPaperId | SdPaper);
  const [copies, keepCopies] = useOwn(props.copies, 1);
  const [startAt, keepStart] = useOwn(props.startAt, 0);
  const paper = resolvePaper(chosen) ?? SD_PAPERS.A4;
  const grid = paper.grid ?? null;
  const page = sdPrintPageSize(paper, props.orientation ?? 'portrait');
  const marginText = props.margin ?? paper.margin ?? SD_PRINT_SHEET_DEFAULT_MARGIN;
  const parsed = sdParsePrintMargin(marginText);
  const margin =
    parsed ?? sdParsePrintMargin(paper.margin) ?? sdParsePrintMargin(SD_PRINT_SHEET_DEFAULT_MARGIN)!;
  const area = sdPrintContentSize(page, margin);
  const css = sdPrintPageCss(page, sdFormatPrintMargin(margin));
  const isWrong = !parsed;
  useEffect(() => {
    if (isWrong)
      console.warn(
        `[SdPrintSheet] The margin "${marginText}" is not 1 to 4 lengths in mm. That of the paper is used.`,
      );
  }, [isWrong, marginText]);

  const items = useItems(given ?? NO_ITEMS);
  const cells = grid ? cellsOf(grid) : 0;
  const run = useRun(labels, items, copies, startAt, cells);
  const [failed, setFailed] = useState<{ run: PrintRun<T> | null; failures: Failures }>();
  const failures = failed && failed.run === run ? failed.failures : NO_FAILURES;
  const print = printable(run?.pages ?? [], failures);

  // The document.
  const host = useRef<HTMLDivElement>(null);
  const [region, setRegion] = useState<HTMLElement | null>(null);
  const [content, setContent] = useState<HTMLElement | null>(null);
  const filled = useContent(content, !!children);
  const size = useSize(region, content);
  const isFilled = labels ? print.labels > 0 : filled;

  // The page style and the printing.
  const adapter = use(SD_PRINT_SHEET_ADAPTER);
  const [session] = useState(() => new PrintSession());
  const state = useSyncExternalStore(session.subscribe, session.state, () => 'pending' as const);
  const [announcement, announce] = useState('');
  const { onBeforePrint, onAfterPrint, onError } = props;
  const latest = useRef({ onBeforePrint, onAfterPrint, onError, adapter, labels, count: print.labels, t });
  useLayoutEffect(() => {
    latest.current = { onBeforePrint, onAfterPrint, onError, adapter, labels, count: print.labels, t };
  });
  useLayoutEffect(() => session.setCss(css), [session, css]);
  useLayoutEffect(() => session.setReady(ready), [session, ready]);
  useLayoutEffect(() => session.attach(host.current!), [session]);
  useLayoutEffect(
    () =>
      run?.listen((all, news) => {
        setFailed({ run, failures: all });
        for (const error of news) latest.current.onError?.(error);
      }),
    [run],
  );
  async function send() {
    await session.print(
      () => latest.current.adapter ?? sdWindowPrintSheetAdapter(window),
      () => {
        announce('');
        latest.current.onBeforePrint?.();
      },
    );
    const { labels, count, t } = latest.current;
    latest.current.onAfterPrint?.();
    host.current?.querySelector<HTMLElement>('.sd-print-sheet__print button')?.focus();
    announce(
      labels
        ? t('core.component.print-sheet.sent', { count })
        : t('core.component.print-sheet.sent-document'),
    );
  }
  useImperativeHandle(ref, () => ({ print: send }));

  // The preview.
  const preview = props.preview ?? 'fit';
  const fit = Math.floor(((size.width - 2 * PADDING) / (page.width * MM)) * 1000) / 1000;
  const scale = preview === 'fit' && size.width > 0 ? Math.min(1, Math.max(0.05, fit)) : 1;
  const total = Math.max(1, run ? run.pages.length : size.pages);
  const [seen, setSeen] = useState(1);
  function readScroll(element: HTMLElement) {
    const step = (labels ? page.height * MM + GAP : area.height * MM) * scale;
    setSeen(Math.max(1, Math.floor((element.scrollTop + element.clientHeight / 3) / step) + 1));
  }
  const sizes = {
    '--sd-print-sheet-page-width': page.width + 'mm',
    '--sd-print-sheet-page-height': page.height + 'mm',
    '--sd-print-sheet-area-width': area.width + 'mm',
    '--sd-print-sheet-area-height': area.height + 'mm',
    '--sd-print-sheet-margin': `${margin.top}mm ${margin.right}mm ${margin.bottom}mm ${margin.left}mm`,
    '--sd-print-sheet-margin-top': margin.top + 'mm',
    '--sd-print-sheet-cols': Math.max(1, Math.floor(grid?.cols ?? 1)),
    '--sd-print-sheet-rows': Math.max(1, Math.floor(grid?.rows ?? 1)),
    '--sd-print-sheet-gap-x': (grid?.gapX ?? 0) + 'mm',
    '--sd-print-sheet-gap-y': (grid?.gapY ?? 0) + 'mm',
    zoom: scale,
  } as CSSProperties;

  const nameOf = (value: SdPaper) =>
    value.label ||
    (Object.values(SD_PAPERS).includes(value)
      ? t(('core.component.print-sheet.paper.' + value.id.toLowerCase()) as I18nKey)
      : value.id);
  const choices: { id: string; label: string; value: SdPaperId | SdPaper }[] = [];
  for (const value of props.papers ?? []) {
    const known = resolvePaper(value);
    if (known && !choices.some((choice) => choice.id === known.id))
      choices.push({ id: known.id, label: nameOf(known), value });
  }
  if (choices.length && !choices.some((choice) => choice.id === paper.id))
    choices.unshift({ id: paper.id, label: nameOf(paper), value: chosen });
  const nothing = t('core.component.print-sheet.empty');

  return (
    <div
      ref={host}
      className={['sd-print-sheet', props.className].filter(Boolean).join(' ')}
      style={props.style}
      data-autoid={root}
      data-mode={labels ? 'labels' : 'document'}
    >
      {!props.hideToolbar && (
        <div className="sd-print-sheet__toolbar" data-autoid={id('toolbar')}>
          {choices.length > 0 && (
            <div className="sd-print-sheet__paper" data-autoid={id('paper')}>
              <SdSelect
                size="sm"
                required
                hideInlineError
                label={t('core.component.print-sheet.paper')}
                items={choices}
                valueField="id"
                displayField="label"
                model={paper.id}
                onModelChange={(value) => {
                  const choice = choices.find((item) => item.id === value);
                  if (!choice || choice.id === paper.id) return;
                  keepPaper(choice.value);
                  props.onPaperChange?.(choice.value);
                }}
              />
            </div>
          )}
          {labels && (
            <>
              <div className="sd-print-sheet__number" data-autoid={id('copies')}>
                <Count
                  label={t('core.component.print-sheet.copies')}
                  value={copies}
                  max={999}
                  onChange={(value) => {
                    keepCopies(value);
                    props.onCopiesChange?.(value);
                  }}
                />
              </div>
              {grid && (
                <div className="sd-print-sheet__number" data-autoid={id('start-at')}>
                  <Count
                    label={t('core.component.print-sheet.start-at')}
                    value={sdPrintLabelLayout({ items: 1, copies: 1, startAt, grid }).startAt + 1}
                    max={cells}
                    onChange={(value) => {
                      const next = Math.min(cells, value) - 1;
                      keepStart(next);
                      props.onStartAtChange?.(next);
                    }}
                  />
                </div>
              )}
              <span className="sd-print-sheet__summary" data-autoid={id('summary')}>
                {t('core.component.print-sheet.summary', { labels: print.labels, pages: print.pages })}
              </span>
            </>
          )}
          {props.toolbar}
          <div className="sd-print-sheet__action">
            {!isFilled && (
              <span className="sd-print-sheet__hint" data-autoid={id('reason')}>
                {nothing}
              </span>
            )}
            <span className="sd-print-sheet__print" data-autoid={id('print')}>
              <SdButton
                type="fill"
                color="primary"
                size="sm"
                prefixIcon="print"
                title={
                  labels
                    ? t('core.component.print-sheet.print-labels', { count: print.labels })
                    : t('core.component.print-sheet.print')
                }
                disabled={!isFilled || state === 'inactive'}
                loading={!ready}
                onClick={() => {
                  send().catch((error) => console.warn('[SdPrintSheet] The print failed.', error));
                }}
              />
            </span>
          </div>
        </div>
      )}
      <div className="sd-print-sheet__status">
        {!ready && (
          <SdInform
            color="info"
            icon="hourglass_empty"
            autoId={id('preparing')}
            title={
              progress
                ? t('core.component.print-sheet.preparing', { done: progress.done, total: progress.total })
                : t('core.component.print-sheet.preparing-plain')
            }
          />
        )}
        {failures.size > 0 && (
          <SdInform
            color="warning"
            autoId={id('errors')}
            title={t('core.component.print-sheet.label-error', { count: failures.size })}
          />
        )}
        <div className="sd-print-sheet__live" role="status" aria-live="polite" data-autoid={id('live')}>
          {announcement}
        </div>
      </div>
      {labels && !items.length ? (
        <div className="sd-print-sheet__empty" data-autoid={id('empty')}>
          <SdDataState state="empty" compact icon="print" title={nothing} message="" />
        </div>
      ) : (
        <>
          <div id={captionId} className="sd-print-sheet__caption" data-preview={String(preview)}>
            {t('core.component.print-sheet.page', {
              page: Math.min(total, seen),
              total,
              scale: Math.round(scale * 100),
            })}
          </div>
          <div
            ref={setRegion}
            className="sd-print-sheet__preview"
            role="region"
            tabIndex={0}
            aria-label={t('core.component.print-sheet.preview')}
            aria-describedby={captionId}
            data-preview={String(preview)}
            data-autoid={id('preview')}
            onScroll={({ currentTarget }) => readScroll(currentTarget)}
          >
            {/* The paper stays light in the dark theme. Only the ground around it follows. */}
            <SdCoreProvider configuration={{ theme: 'light' }}>
              <div className="sd-print-sheet__pages" style={sizes}>
                {run ? (
                  run.pages.map((sheet) => (
                    <div
                      key={sheet.key}
                      className="sd-print-sheet__page"
                      data-page={sheet.number}
                      data-dropped={print.dropped.has(sheet.key) || undefined}
                      data-autoid={id('page-' + sheet.number)}
                    >
                      <div className={'sd-print-sheet__area' + (grid ? ' sd-print-sheet__area--grid' : '')}>
                        {sheet.cells.map(({ key, label, failKey }) => {
                          if (!label)
                            return (
                              <div
                                key={key}
                                className="sd-print-sheet__label sd-print-sheet__label--blank"
                                data-blank="true"
                              />
                            );
                          const message = failures.get(failKey);
                          return (
                            <div
                              key={key}
                              className="sd-print-sheet__label"
                              data-index={label.index}
                              data-copy={label.copy}
                              data-failed={message !== undefined || undefined}
                              data-autoid={id('label-' + label.index + (label.copy ? '-' + label.copy : ''))}
                            >
                              {renderLabel!(label)}
                              {message !== undefined && (
                                <span className="sd-print-sheet__label-error">
                                  {t('core.component.print-sheet.label-failed', {
                                    index: label.index + 1,
                                    message,
                                  })}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))
                ) : (
                  <div
                    className="sd-print-sheet__page sd-print-sheet__page--document"
                    data-page="1"
                    data-autoid={id('page-1')}
                  >
                    <span className="sd-print-sheet__ruler" />
                    {Array.from({ length: size.pages - 1 }, (_, index) => (
                      <span
                        key={index}
                        className="sd-print-sheet__break"
                        style={{
                          top: `calc(${(index + 1) * area.height}mm + var(--sd-print-sheet-margin-top))`,
                        }}
                      />
                    ))}
                    <div ref={setContent} className="sd-print-sheet__area sd-print-sheet__area--document">
                      {children}
                    </div>
                  </div>
                )}
              </div>
            </SdCoreProvider>
          </div>
        </>
      )}
    </div>
  );
}
