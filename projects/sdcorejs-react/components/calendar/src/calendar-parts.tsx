// Adapted from SDCoreJS Angular v19 at 085d4788d (components/calendar/src/calendar.component.html), MIT.
import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { useObserved } from '../../../services/use-observed.js';
import {
  GlyphChevronLeft,
  GlyphChevronRight,
  GlyphCircleAlert,
  GlyphRefreshCw,
  GlyphRepeat,
} from '../../icon/src/lucide.js';
import type { CalendarFailure, CalendarScopeQuestion } from './calendar-pipeline.js';
import type { CalendarItem } from './calendar-view.js';
import type { SdCalendarView } from './calendar.model.js';
import type { ScheduleSession, ScheduleState } from './schedule-session.js';

/** Custom properties for the styles. */
export const calendarStyle = (style: Record<string, string | number | null | undefined>) =>
  style as CSSProperties;

/** A line with what went wrong and one button. */
function Band({
  kind,
  children,
  action,
  autoId,
  onAction,
}: {
  kind: 'load-error' | 'move-error';
  children: ReactNode;
  action: string;
  autoId: string | undefined;
  onAction: () => void;
}) {
  return (
    <div className="sd-calendar__band" data-band={kind}>
      <GlyphCircleAlert />
      <span className="sd-calendar__band-text">{children}</span>
      <button
        type="button"
        className="sd-calendar__band-button"
        data-action={kind === 'load-error' ? 'retry' : 'dismiss'}
        data-autoid={autoId}
        onClick={onAction}
      >
        {action}
      </button>
    </div>
  );
}

/** What both components have around their views. */
type FrameSession<V> = Pick<
  ScheduleSession<never, V, never, ScheduleState>,
  'today' | 'shift' | 'pickView' | 'reload' | 'dismiss' | 'question'
>;

/** Today, the days before and after, the title and the switch of the views. */
export function CalendarToolbar<V extends SdCalendarView>({
  session,
  title,
  views,
  view,
  canShift,
  count,
  autoId,
}: {
  session: FrameSession<V>;
  title: string;
  views: readonly V[];
  view: V;
  canShift: (direction: 1 | -1) => boolean;
  /** Days that the buttons of the agenda go. */
  count?: number;
  autoId: string | undefined;
}) {
  const { t } = useSdI18n();
  const child = (name: string) => autoId && `${autoId}-${name}`;
  const shift = (direction: 1 | -1) => {
    const name = direction < 0 ? 'prev' : 'next';
    return (
      <button
        type="button"
        className="sd-calendar__icon-button"
        data-action={name}
        data-autoid={child(name)}
        aria-label={t(`core.component.calendar.${name}-${view}`, count === undefined ? undefined : { count })}
        disabled={!canShift(direction)}
        onClick={() => session.shift(direction)}
      >
        {direction < 0 ? <GlyphChevronLeft /> : <GlyphChevronRight />}
      </button>
    );
  };
  return (
    <div className="sd-calendar__toolbar">
      <div className="sd-calendar__nav">
        <button
          type="button"
          className="sd-calendar__today"
          data-action="today"
          data-autoid={child('today')}
          onClick={() => session.today()}
        >
          {t('core.component.calendar.today')}
        </button>
        {shift(-1)}
        {shift(1)}
      </div>
      <div className="sd-calendar__title">{title}</div>
      <div className="sd-calendar__views" role="group" aria-label={t('core.component.calendar.views')}>
        {views.map((name) => (
          <button
            key={name}
            type="button"
            className="sd-calendar__view"
            data-view-option={name}
            data-autoid={child('view-' + name)}
            aria-pressed={name === view}
            onClick={() => session.pickView(name)}
          >
            {t(`core.component.calendar.view-${name as SdCalendarView}`)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Below the bar: a line while a load runs, what went wrong, the live region and the question for a series. */
export function CalendarMessages({
  session,
  busy,
  failed,
  failure,
  announcement,
  label,
  autoId,
}: {
  session: FrameSession<never>;
  busy: boolean;
  /** The last load failed. */
  failed: boolean;
  failure: CalendarFailure | null;
  announcement: string;
  label: string;
  autoId: string | undefined;
}) {
  const { t } = useSdI18n();
  return (
    <>
      {busy && (
        <div className="sd-calendar__progress" role="progressbar" aria-label={label}>
          <span className="sd-calendar__progress-bar" />
        </div>
      )}
      {failed && (
        <Band
          kind="load-error"
          action={t('core.common.retry')}
          autoId={autoId && autoId + '-retry'}
          onAction={() => session.reload()}
        >
          {t('core.component.calendar.load-error')}
        </Band>
      )}
      {failure && (
        <Band
          kind="move-error"
          action={t('core.common.dismiss')}
          autoId={autoId && autoId + '-dismiss'}
          onAction={() => session.dismiss()}
        >
          {failure.message}
        </Band>
      )}
      <div className="sd-calendar__hidden" role="status" aria-atomic="true">
        {announcement}
      </div>
      <Scope question={session.question} autoId={autoId} />
    </>
  );
}

/** Asks which occurrences of a series a move is for. It lies over the bottom of the calendar. */
function Scope({ question, autoId }: { question: CalendarScopeQuestion; autoId: string | undefined }) {
  const { t } = useSdI18n();
  const asking = useObserved(question.asking);
  const message = useId();
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (asking) first.current?.focus();
  }, [asking]);
  if (!asking) return null;
  const button = (scope: 'this' | 'following' | 'all') => (
    <button
      ref={scope === 'this' ? first : undefined}
      type="button"
      className="sd-calendar__scope-button"
      data-scope={scope}
      data-autoid={autoId && `${autoId}-scope-${scope}`}
      onClick={() => question.answer(scope)}
    >
      {t(`core.component.calendar.scope-${scope}`)}
    </button>
  );
  return (
    <div
      className="sd-calendar__scope"
      role="alertdialog"
      aria-labelledby={message}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        question.answer(null);
      }}
    >
      <div className="sd-calendar__scope-message" id={message}>
        {t('core.component.calendar.scope-message', { title: asking.title })}
      </div>
      <div className="sd-calendar__scope-actions">
        {button('this')}
        {button('following')}
        {button('all')}
        <button
          type="button"
          className="sd-calendar__scope-button"
          data-scope="cancel"
          data-autoid={autoId && `${autoId}-scope-cancel`}
          onClick={() => question.answer(null)}
        >
          {t('core.common.cancel')}
        </button>
      </div>
    </div>
  );
}

/** The full name of an element for assistive technology. The short text that it shows is hidden from it. */
export const CalendarName = ({ children }: { children: string }) => (
  <span className="sd-calendar__hidden">{children}</span>
);
export const CalendarDot = () => <span className="sd-calendar__dot" aria-hidden="true" />;
export const CalendarRepeat = () => (
  <span className="sd-calendar__repeat">
    <GlyphRepeat />
  </span>
);
export const CalendarSync = () => (
  <span className="sd-calendar__sync">
    <GlyphRefreshCw />
  </span>
);
export const CalendarClip = ({ side }: { side: 'start' | 'end' }) => (
  <span className="sd-calendar__clip" data-side={side}>
    {side === 'start' ? <GlyphChevronLeft /> : <GlyphChevronRight />}
  </span>
);

type ItemData = Pick<
  CalendarItem<unknown>,
  'key' | 'autoId' | 'range' | 'placement' | 'color' | 'past' | 'pending'
>;
/** The attributes that the styles and tests read on every form of an event. */
export function calendarItemData(item: ItemData, selected: string | null, failed: string | null) {
  return {
    'data-event-id': item.key,
    'data-autoid': item.autoId,
    'data-start': item.range.start,
    'data-end': item.range.end,
    'data-all-day': item.placement.allDay,
    'data-color': item.color,
    'data-past': item.past || undefined,
    'data-pending': item.pending || undefined,
    'data-selected': item.key === selected || undefined,
    'data-failed': item.key === failed || undefined,
  };
}
