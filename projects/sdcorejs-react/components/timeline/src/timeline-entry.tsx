// Adapted from SDCoreJS Angular v19 at 085d4788d (components/timeline), MIT.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { useSdDateTime } from '../../../services/date-time/index.js';
import { SdAvatar } from '../../avatar/index.js';
import { SdBadge, type SdBadgeData } from '../../badge/index.js';
import { glyph } from '../../icon/src/glyph.js';
import { GlyphArrowRight } from '../../icon/src/lucide.js';
import type { SdTimelineChangeData, SdTimelineItem, SdTimelineValue } from './timeline.model.js';
import { sdTimelineChangeRows, sdTimelineTime } from './timeline.utils.js';

const ICONS = { comment: 'chat', change: 'edit', event: 'circle' } as const;

/** "GMT+7" for the zone at that instant. */
function zoneOf(iso: string, zone: string, locale: string): string {
  const format = new Intl.DateTimeFormat(locale, {
    timeZoneName: 'shortOffset',
    ...(zone === 'local' ? {} : { timeZone: zone }),
  });
  return format.formatToParts(new Date(iso)).find(({ type }) => type === 'timeZoneName')?.value ?? '';
}

function Badge({ data }: { data: SdBadgeData }) {
  return <SdBadge {...data} size="sm" type={data.type ?? 'round'} />;
}

/** Text with its line breaks. More than three lines fold behind a button. */
function LongText({ className, children }: { className: string; children: string }) {
  const { t } = useSdI18n();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  useLayoutEffect(() => {
    const node = box.current;
    if (open || !node) return;
    const measure = () => setCut(node.scrollHeight > node.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [children, open]);
  return (
    <>
      <div className={className}>
        <div ref={box} className="sd-timeline__text" data-open={open}>
          {children}
        </div>
      </div>
      {cut && (
        <button
          type="button"
          className="sd-timeline__link"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {t(open ? 'core.component.timeline.show-less' : 'core.component.timeline.show-more')}
        </button>
      )}
    </>
  );
}

function Value({ value, old }: { value: SdTimelineValue | undefined; old?: boolean }) {
  const { locale } = useSdI18n();
  if (value === null || value === undefined || value === '')
    return <span className="sd-timeline__none">—</span>;
  if (typeof value === 'object') return <Badge data={value.badge} />;
  const text =
    typeof value === 'number'
      ? new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }).format(value)
      : value;
  const Tag = old ? 'del' : 'span';
  return (
    <Tag className="sd-timeline__value" title={text}>
      {text}
    </Tag>
  );
}

/** One row for each field: its name, the old value and the new one. */
function Changes({ changes }: Pick<SdTimelineChangeData, 'changes'>) {
  const { t } = useSdI18n();
  const [open, setOpen] = useState(false);
  const { rows, hidden } = sdTimelineChangeRows(changes, open);
  return (
    <>
      <dl className="sd-timeline__changes">
        {rows.map(({ label, from, to }, index) => (
          <div key={index} className="sd-timeline__change">
            <dt title={label}>{label}</dt>
            <dd>
              <Value value={from} old />
              <GlyphArrowRight aria-hidden="true" />
              <Value value={to} />
            </dd>
          </div>
        ))}
      </dl>
      {hidden > 0 && (
        <button
          type="button"
          className="sd-timeline__link"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open
            ? t('core.component.timeline.show-less')
            : t('core.component.timeline.more-changes', { count: hidden })}
        </button>
      )}
    </>
  );
}

function Body({ content }: Pick<SdTimelineItem, 'content'>) {
  if (content.layout === 'comment')
    return <LongText className="sd-timeline__comment">{content.data.text}</LongText>;
  return (
    <>
      {content.layout === 'change' && content.data.changes.length > 0 && (
        <Changes changes={content.data.changes} />
      )}
      {content.data.note && <LongText className="sd-timeline__note">{content.data.note}</LongText>}
    </>
  );
}

export interface TimelineEntryProps<T> {
  item: SdTimelineItem<T>;
  groupBy: 'day' | 'none';
  size: 'md' | 'sm';
  /** What "3 min ago" counts from. */
  now: number;
  renderContent?: (item: SdTimelineItem<T>) => ReactNode;
  renderActions?: (item: SdTimelineItem<T>) => ReactNode;
}

/** The marker, the line that says who did what and when, and the body. */
export function TimelineEntry<T>({
  item,
  groupBy,
  size,
  now,
  renderContent,
  renderActions,
}: TimelineEntryProps<T>) {
  const { t, locale } = useSdI18n();
  const clock = useSdDateTime();
  const { actor, content } = item;
  const small = size === 'sm';
  const time = sdTimelineTime(item.at, groupBy, now, clock);
  const comment = content.layout === 'comment';
  const action = comment ? t('core.component.timeline.comment-action') : content.data.title;
  const badge = comment ? undefined : content.data.badge;
  const label = [
    ...(comment && actor
      ? [t('core.component.timeline.comment-aria', { name: actor.name })]
      : [actor?.name, action]),
    badge && [badge.label, badge.title].filter((part) => part ?? '').join(' '),
    time.full || '—',
  ];
  const when = {
    'just-now': () => t('core.component.timeline.just-now'),
    minutes: () => t('core.component.timeline.minutes-ago', { count: time.minutes }),
    clock: () => time.clock,
    full: () => time.full,
    invalid: () => '—',
  }[time.kind]();
  const moment = (
    <>
      <time
        className="sd-timeline__time"
        dateTime={time.iso || undefined}
        title={time.iso ? `${time.full} (${zoneOf(time.iso, clock.timeZone, locale)})` : undefined}
      >
        {when}
      </time>
      {comment && content.data.edited && <span>· {t('core.component.timeline.edited')}</span>}
      {item.source && !small && <span>· {item.source}</span>}
    </>
  );
  return (
    <li className="sd-timeline__item" data-item-id={item.id}>
      <article
        className="sd-timeline__entry"
        aria-label={label.filter((part) => part?.trim()).join(', ')}
        tabIndex={-1}
      >
        {actor ? (
          <span className="sd-timeline__marker" aria-hidden="true">
            <SdAvatar src={actor.avatar || actor.name} name={actor.name} size={small ? 24 : 32} />
          </span>
        ) : (
          <span className="sd-timeline__marker" data-color={item.color ?? 'neutral'} aria-hidden="true">
            {glyph(item.icon ?? ICONS[content.layout])}
          </span>
        )}
        <div className="sd-timeline__body">
          <div className="sd-timeline__head">
            {groupBy === 'none' ? (
              <span className="sd-timeline__title">{action}</span>
            ) : (
              <>
                {actor && <span className="sd-timeline__title">{actor.name}</span>}
                <span>{action}</span>
              </>
            )}
            {badge && <Badge data={badge} />}
            {groupBy === 'day' && moment}
            {renderActions && <span className="sd-timeline__actions">{renderActions(item)}</span>}
          </div>
          {groupBy === 'none' && (
            <div className="sd-timeline__meta">
              {actor && <span>{actor.name} ·</span>}
              {moment}
            </div>
          )}
          {renderContent ? renderContent(item) : <Body content={content} />}
        </div>
      </article>
    </li>
  );
}
