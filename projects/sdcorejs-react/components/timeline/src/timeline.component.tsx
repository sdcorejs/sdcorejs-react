// Adapted from SDCoreJS Angular v19 at 085d4788d (components/timeline), MIT.
import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type Ref,
} from 'react';
import { useSdI18n } from '../../../core/index.js';
import { useSdDateTime } from '../../../services/date-time/index.js';
import { SdButton } from '../../button/index.js';
import { GlyphCircleAlert, GlyphHistory, GlyphLoading } from '../../icon/src/lucide.js';
import { TimelineEntry } from './timeline-entry.js';
import type { SdTimelineItem, SdTimelineOption } from './timeline.model.js';
import { NO_SOURCE, TimelineSource } from './timeline.source.js';
import { sdTimelineDayLabel, sdTimelineGroupByDay, sdTimelineNextChange } from './timeline.utils.js';
import { ariaName } from '../../../core/aria-name.js';

export interface SdTimelineRef {
  /** Cancels a running load and reads the first page again. The entries stay until it is here. */
  reload(): void;
  /** Loads the next page. Does nothing while a load runs, or after the last page. */
  loadMore(): void;
}
export interface SdTimelineProps<T = unknown> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdTimelineRef>;
  /** Entries to show, in this order. Ignored together with `option`. */
  items?: readonly SdTimelineItem<T>[];
  /** Pages from a backend. Another object starts over, so keep it stable. */
  option?: SdTimelineOption<T>;
  /** `day` adds a heading at every change of the day. `none` shows the full date in each entry. @defaultValue 'day' */
  groupBy?: 'day' | 'none';
  /** `sm` is for side columns and drawers. @defaultValue 'md' */
  size?: 'md' | 'sm';
  /** @defaultValue "No activity yet." in the language of the user */
  emptyText?: string;
  /** Name of the region. @defaultValue "Activity" in the language of the user */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** Level of the day headings in the outline of the page. @defaultValue 3 */
  headingLevel?: 2 | 3 | 4;
  /** Takes the place of the body of every entry. The marker and the first line stay. */
  renderContent?: (item: SdTimelineItem<T>) => ReactNode;
  /** The end of the first line, for example a menu. It shows on hover and focus, and always on a touch screen. */
  renderActions?: (item: SdTimelineItem<T>) => ReactNode;
  /** Takes the place of the icon and the text of an empty timeline. */
  renderEmpty?: () => ReactNode;
  /** `onLoad` failed, for the first page or a later one. */
  onLoadError?: (error: unknown) => void;
}

const NOTHING: readonly never[] = [];
const SKELETON = [[70, 90], [55], [65]];
const currentTime = () => Date.now();

/** The activity of one record: comments, changes and events, from `items` or page by page from a backend. */
export function SdTimeline<T = unknown>({
  ref,
  items,
  option,
  groupBy = 'day',
  size = 'md',
  emptyText,
  autoId,
  headingLevel = 3,
  renderContent,
  renderActions,
  renderEmpty,
  onLoadError,
  ...names
}: SdTimelineProps<T>) {
  const { t } = useSdI18n();
  const clock = useSdDateTime();
  const region = useRef<HTMLElement>(null);

  const source = useMemo(() => (option ? new TimelineSource(option) : undefined), [option]);
  const { subscribe, snapshot } = source ?? NO_SOURCE;
  const loaded = useSyncExternalStore(subscribe, snapshot, snapshot);
  const report = useRef(onLoadError);
  useLayoutEffect(() => {
    report.current = onLoadError;
  });
  useEffect(() => source?.start((error) => report.current?.(error)), [source]);
  useImperativeHandle(
    ref,
    () => ({ reload: () => source?.reload(), loadMore: () => void source?.loadMore() }),
    [source],
  );
  const { phase } = loaded;
  const entries: readonly SdTimelineItem<T>[] = source ? loaded.items : (items ?? NOTHING);
  const hasMore = loaded.nextCursor !== null;
  const auto = option?.loadMore === 'auto';

  // The times are read again when the entries change, and when one of the texts does.
  const [read, setRead] = useState(() => ({ entries, now: currentTime() }));
  if (read.entries !== entries) setRead({ entries, now: currentTime() });
  const { now } = read;
  useEffect(() => {
    if (groupBy === 'none' || !entries.length) return;
    const timer = setTimeout(
      () => setRead({ entries, now: currentTime() }),
      sdTimelineNextChange(entries, now, clock),
    );
    return () => clearTimeout(timer);
  }, [groupBy, entries, now, clock]);

  /** The first entry of the page that the button asked for. */
  const awaited = useRef<number>(null);
  useLayoutEffect(() => {
    if (phase !== 'idle' || awaited.current === null) return;
    // The button is gone after the last page. Its focus goes on to what it loaded.
    if (!hasMore && document.activeElement === document.body)
      region.current?.querySelectorAll<HTMLElement>('.sd-timeline__entry')[awaited.current]?.focus();
    awaited.current = null;
  }, [phase, hasMore]);

  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Watching starts again after each page, since a short one can leave the end in sight.
    if (!auto || !hasMore || phase !== 'idle' || !end.current || typeof IntersectionObserver === 'undefined')
      return;
    const observer = new IntersectionObserver(
      (seen) => {
        if (seen.some(({ isIntersecting }) => isIntersecting)) source?.loadMore();
      },
      { rootMargin: '200px' },
    );
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [auto, hasMore, phase, source]);

  const groups = groupBy === 'day' ? sdTimelineGroupByDay(entries, clock) : [];
  const heading = (key: string | null) => {
    if (!key) return '—';
    const { kind, text } = sdTimelineDayLabel(key, now, clock);
    return kind === 'date' ? text : t(`core.component.timeline.${kind}`);
  };
  const entry = (item: SdTimelineItem<T>) => (
    <TimelineEntry
      key={item.id}
      item={item}
      groupBy={groupBy}
      size={size}
      now={now}
      renderContent={renderContent}
      renderActions={renderActions}
    />
  );
  const again = () => {
    // The button goes away with the message.
    region.current?.focus();
    source?.reload();
  };

  const state = entries.length ? 'list' : phase === 'loading' || phase === 'error' ? phase : 'empty';
  return (
    <section
      ref={region}
      className="sd-timeline"
      data-size={size}
      aria-label={ariaName(names) || t('core.component.timeline.label')}
      aria-busy={phase === 'loading' || undefined}
      data-autoid={autoId ? 'components-timeline-' + autoId : undefined}
      tabIndex={-1}
    >
      {state === 'loading' &&
        SKELETON.map((row, index) => (
          <div key={index} className="sd-timeline__skeleton" aria-hidden="true">
            <span className="sd-timeline__skeleton-marker" />
            <span className="sd-timeline__skeleton-lines">
              {row.map((width) => (
                <span key={width} className="sd-timeline__skeleton-bar" style={{ width: width + '%' }} />
              ))}
            </span>
          </div>
        ))}
      {state === 'error' && (
        <div className="sd-timeline__state" data-error="true" role="alert">
          <GlyphCircleAlert aria-hidden="true" />
          <div>{t('core.component.timeline.load-error')}</div>
          <SdButton type="outline" size="sm" title={t('core.component.timeline.retry')} onClick={again} />
        </div>
      )}
      {state === 'empty' && (
        <div className="sd-timeline__state">
          {renderEmpty ? (
            renderEmpty()
          ) : (
            <>
              <GlyphHistory aria-hidden="true" />
              <div>{emptyText || t('core.component.timeline.empty')}</div>
            </>
          )}
        </div>
      )}
      {state === 'list' && (
        <>
          {phase === 'loading' && (
            <div
              className="sd-timeline__progress"
              role="progressbar"
              aria-label={t('core.component.timeline.loading')}
            />
          )}
          {phase === 'error' && (
            <div className="sd-timeline__failed" role="alert">
              <GlyphCircleAlert aria-hidden="true" />
              <span>{t('core.component.timeline.load-error')}</span>
              <button type="button" className="sd-timeline__link" onClick={again}>
                {t('core.component.timeline.retry')}
              </button>
            </div>
          )}
          <ol className="sd-timeline__list" role="list">
            {groupBy === 'none'
              ? entries.map(entry)
              : groups.map((group, index) => (
                  // Entries without an order can bring the same day twice.
                  <li
                    key={
                      group.key + ' ' + groups.slice(0, index).filter(({ key }) => key === group.key).length
                    }
                  >
                    <div className="sd-timeline__day" role="heading" aria-level={headingLevel}>
                      {heading(group.key)}
                    </div>
                    <ol className="sd-timeline__list" role="list">
                      {group.items.map(entry)}
                    </ol>
                  </li>
                ))}
          </ol>
          {hasMore && (
            <div
              ref={end}
              className={phase === 'more-error' ? 'sd-timeline__failed' : 'sd-timeline__more'}
              role={phase === 'more-error' ? 'alert' : 'status'}
            >
              {phase === 'more-error' && (
                <>
                  <GlyphCircleAlert aria-hidden="true" />
                  <span>{t('core.component.timeline.load-more-error')}</span>
                </>
              )}
              {/* One button for all three states, so it keeps the focus. */}
              <button
                key="more"
                type="button"
                className="sd-timeline__link"
                aria-disabled={phase === 'more' || phase === 'loading' || undefined}
                onClick={() => {
                  if (source?.loadMore()) awaited.current = entries.length;
                }}
              >
                {phase === 'more' && <GlyphLoading aria-hidden="true" />}
                {phase === 'more'
                  ? t('core.component.timeline.loading')
                  : phase === 'more-error'
                    ? t('core.component.timeline.retry')
                    : t('core.component.timeline.load-more', { count: source?.pageSize ?? 0 })}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
