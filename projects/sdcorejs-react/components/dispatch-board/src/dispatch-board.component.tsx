// Adapted from SDCoreJS Angular v19 at 085d4788d (components/dispatch-board/src/dispatch-board.component), MIT.
import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { useSdI18n } from '../../../core/index.js';
import { isNamed, pageSizeOf } from '../../../core/page-loader.js';
import { useOwn } from '../../../core/use-own.js';
import { useWidth } from '../../../core/use-width.js';
import { useSdConfirm } from '../../../services/confirm/index.js';
import { useObserved } from '../../../services/use-observed.js';
import { sdCalendarFormats } from '../../calendar/src/calendar-format.js';
import type { SdCalendarDateInput } from '../../calendar/src/calendar.model.js';
import { GlyphChevronDown, GlyphChevronUp } from '../../icon/src/lucide.js';
import { SdInform } from '../../inform/index.js';
import {
  SdScheduler,
  type SdSchedulerEvent,
  type SdSchedulerEventContext,
  type SdSchedulerHandle,
  type SdSchedulerResource,
  type SdSchedulerResourceContext,
  type SdSchedulerView,
} from '../../scheduler/index.js';
import type {
  SdDispatchAssignError,
  SdDispatchAssigned,
  SdDispatchJob,
  SdDispatchJobContext,
  SdDispatchLoadError,
  SdDispatchOption,
  SdDispatchSelect,
  SdDispatchSlot,
  SdDispatchUnassigned,
} from './dispatch-board.model.js';
import {
  dispatchFilter,
  dispatchLoad,
  dispatchTime,
  isDay,
  type DispatchLoad,
} from './dispatch-board.utils.js';
import { DispatchQueue, type DispatchChoice } from './dispatch-queue.js';
import {
  DispatchCellsContext,
  dispatchLevelText,
  dispatchLoadText,
  renderDispatchResource,
  type DispatchCells,
} from './dispatch-resource.js';
import { DispatchSession, dispatchVerdict, type DispatchFacts } from './dispatch-session.js';
import { ariaName } from '../../../core/aria-name.js';

const VIEWS: readonly SdSchedulerView[] = ['day', 'week'];
/** A narrower board has no column for the queue. */
const COMPACT = 900;
/** How long the text of the search rests before it goes to the data source. */
const SEARCH_DELAY = 300;

export interface SdDispatchBoardHandle {
  /** Asks the data sources of the queue and of the scheduler again. */
  reload(): void;
  /** Starts to place a job, or stops with `null`. Answers whether something changed. */
  place(jobId: string | null): boolean;
  /** Gives a job to a resource as a click does, so `onAssign` decides. The answer is `true` when it was accepted. */
  assign(jobId: string, slot: SdDispatchSlot): Promise<boolean>;
  /** Asks first, and then `onUnassign` decides. The answer is `true` when it was accepted. */
  unassign(eventId: string): Promise<boolean>;
}

export interface SdDispatchBoardProps<J = unknown, E = unknown, R = unknown> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdDispatchBoardHandle>;
  /** The rows of the scheduler, in this order. */
  resources: readonly SdSchedulerResource<R>[];
  /** Where jobs and events come from, and who decides. Another object loads again, so keep it stable. */
  option: SdDispatchOption<J, E, R>;
  /**
   * The jobs that wait, when `option.queue` does not load them. An accepted job leaves the list, and a returned one
   * comes back at the top, until this has other ids.
   */
  queue?: readonly SdDispatchJob<J>[];
  /** The text of the search. Without it the board keeps its own. */
  keyword?: string;
  onKeywordChange?: (keyword: string) => void;
  /** The day that is shown. `null` is today. Without it the board keeps its own, which starts today. */
  date?: SdCalendarDateInput | null;
  /** Gets `'yyyy/MM/dd'`. */
  onDateChange?: (day: string) => void;
  /** One of `views`. Without it the board keeps its own, which starts with the day. */
  view?: SdSchedulerView;
  onViewChange?: (view: SdSchedulerView) => void;
  views?: readonly SdSchedulerView[];
  /** The width of the queue in pixels, where the board has at least 900. */
  queueWidth?: number;
  /** Without the bars that `option.capacity` is for. */
  hideCapacity?: boolean;
  /** Nothing can be done with the queue, and nothing can be placed or returned. */
  disabled?: boolean;
  /** Nothing can be placed or returned. */
  readonly?: boolean;
  /** The name of the region. */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string;
  /** Level of the name of the queue, by default 3. */
  headingLevel?: 2 | 3 | 4;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string;
  /** A job was picked, or a block of the scheduler was chosen. */
  onSelect?: (selected: SdDispatchSelect<J, E>) => void;
  /** The job that is being placed. `null` when that ended. */
  onPlacementChange?: (job: SdDispatchJob<J> | null) => void;
  onAssigned?: (assigned: SdDispatchAssigned<J>) => void;
  /** `option.onAssign` refused or failed. */
  onAssignError?: (error: SdDispatchAssignError<J>) => void;
  onUnassigned?: (unassigned: SdDispatchUnassigned<J, E>) => void;
  /** The data could not be loaded. */
  onLoadError?: (error: SdDispatchLoadError) => void;
  /** The content of a card. It is inside a button. */
  renderJob?: (context: SdDispatchJobContext<J>) => ReactNode;
  /** The content of a block of the scheduler. */
  renderEvent?: (context: SdSchedulerEventContext<E, R>) => ReactNode;
  /** The name of a resource. What it refuses and how much it has to do stay below it. */
  renderResource?: (context: SdSchedulerResourceContext<R>) => ReactNode;
}

const keyOf = (items: readonly { readonly id: string }[]) => JSON.stringify(items.map(({ id }) => id));

/** A queue of jobs beside a scheduler. Pick a job and click where it goes. */
export function SdDispatchBoard<J = unknown, E = unknown, R = unknown>(props: SdDispatchBoardProps<J, E, R>) {
  const { ref, resources, option, queue, onKeywordChange, autoId, renderJob, renderResource } = props;
  const { queueWidth = 300, hideCapacity = false, disabled = false, readonly = false } = props;
  const { t, locale, language } = useSdI18n();
  const confirm = useSdConfirm();
  const id = useId();
  const host = useRef<HTMLElement>(null);
  const scheduler = useRef<SdSchedulerHandle>(null);
  const [session] = useState(() => new DispatchSession<J, E, R>());
  const state = useObserved(session.state);
  const page = useObserved(session.pages.state);
  const announcement = useObserved(session.announcer.text);
  const [keyword, setKeyword] = useOwn(props.keyword, '');
  const width = useWidth(host);
  const compact = !!width && width < COMPACT;
  const locked = disabled || readonly;
  const { placing, pending, failure, menu, busy, events } = state;

  const given = useMemo(() => (queue ?? []).filter(isNamed) as readonly SdDispatchJob<J>[], [queue]);
  const queueKey = useMemo(() => keyOf(given), [given]);
  const { own } = state;
  const waiting = useMemo(() => {
    if (own?.key !== queueKey) return given;
    const left = new Set([...own.gone, ...own.returned.map((job) => job.id)]);
    return [...own.returned, ...given.filter((job) => !left.has(job.id))];
  }, [given, queueKey, own]);
  const known = option.queue ? page.items : waiting;
  const jobs = useMemo(
    () => (option.queue ? page.items : dispatchFilter(waiting, keyword, locale)),
    [option, page.items, waiting, keyword, locale],
  );
  const formats = useMemo(() => sdCalendarFormats(locale, language), [locale, language]);
  const byId = useMemo(() => new Map(resources.map((resource) => [resource.id, resource])), [resources]);
  const resourceKey = useMemo(() => keyOf(resources), [resources]);
  const schedule = useMemo(() => session.schedule(option), [session, option]);

  const facts: DispatchFacts<J, E, R> = {
    ...{ option, byId, jobs, known, queueKey, keyword, locked, compact, t, formats, scheduler },
    confirm: confirm.confirm,
    onSelect: props.onSelect,
    onPlacementChange: props.onPlacementChange,
    onAssigned: props.onAssigned,
    onAssignError: props.onAssignError,
    onUnassigned: props.onUnassigned,
    onLoadError: props.onLoadError,
  };
  useLayoutEffect(() => session.connect(facts, host.current));
  useEffect(() => session.start(), [session, option]);
  // A late answer is for resources that are not there any more.
  useEffect(() => () => session.abort(), [session, resourceKey]);
  useEffect(() => session.check());
  useEffect(() => {
    if (!option.queue || session.pages.state.value.keyword === keyword) return;
    const timer = setTimeout(() => session.loadQueue(), SEARCH_DELAY);
    return () => clearTimeout(timer);
  }, [session, option, keyword]);
  const bothQueues = !!queue && !!option.queue;
  useEffect(() => {
    if (bothQueues)
      console.warn('[SdDispatchBoard] `queue` is left out, because `option.queue` loads the jobs.');
  }, [bothQueues]);
  // Without a focus the key does not come to the board.
  const isPlacing = !!placing;
  useEffect(() => {
    if (!isPlacing) return;
    const pressed = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.target !== document.body) return;
      if (session.escape()) event.preventDefault();
    };
    document.addEventListener('keydown', pressed);
    return () => document.removeEventListener('keydown', pressed);
  }, [session, isPlacing]);

  useImperativeHandle(
    ref,
    () => ({
      reload: () => session.reload(),
      place: (jobId) => session.place(jobId),
      assign: (jobId, slot) => session.assign(jobId, slot),
      unassign: (eventId) => session.unassign(eventId),
    }),
    [session],
  );

  const loads = useMemo(() => {
    const found = new Map<string, DispatchLoad>();
    const { capacity } = option;
    if (!capacity || hideCapacity) return found;
    const byResource = new Map<string, SdSchedulerEvent<E>[]>();
    for (const event of events) {
      const list = byResource.get(event.resourceId);
      if (list) list.push(event);
      else byResource.set(event.resourceId, [event]);
    }
    for (const resource of resources) {
      const load = loadOf(capacity, resource, byResource.get(resource.id) ?? []);
      if (load) found.set(resource.id, load);
    }
    return found;
  }, [option, hideCapacity, events, resources]);
  const refusals = useMemo(() => {
    const found = new Map<string, string>();
    if (!placing) return found;
    for (const resource of resources) {
      const verdict = dispatchVerdict(option, placing, resource);
      if (verdict !== true) found.set(resource.id, verdict);
    }
    return found;
  }, [option, placing, resources]);
  const pendingOn = pending?.slot.resourceId ?? null;
  const cells = useMemo<DispatchCells>(
    () => ({
      ...{ loads, refusals, pending: pendingOn },
      render: renderResource as DispatchCells['render'],
    }),
    [loads, refusals, pendingOn, renderResource],
  );

  const root = autoId ? 'components-dispatch-board-' + autoId : undefined;
  const autoIdOf = root ? (kind: string) => `${root}-${kind}` : undefined;

  const choices = (job: SdDispatchJob<J>): DispatchChoice[] =>
    (menu?.items ?? []).flatMap((suggestion) => {
      const resource = byId.get(suggestion?.resourceId);
      if (!resource) return [];
      const { start, end, note } = suggestion;
      const load = loads.get(resource.id);
      const level = load && dispatchLevelText(t, load);
      const verdict = dispatchVerdict(option, job, resource);
      const parts = [
        resource.title,
        load && dispatchLoadText(t, locale, load) + (level && ` (${level})`),
        dispatchTime(formats, { start, end, allDay: isDay(start) }),
        note,
        verdict !== true && verdict && t('core.component.dispatch-board.refused', { reason: verdict }),
      ];
      return [{ suggestion, label: parts.filter(Boolean).join(' · '), refused: verdict !== true }];
    });

  const count = () => {
    if (!option.queue)
      return jobs.length === waiting.length ? `${jobs.length}` : `${jobs.length}/${waiting.length}`;
    if (!page.loaded) return '–';
    return page.total === null ? page.items.length + (page.nextCursor === null ? '' : '+') : `${page.total}`;
  };
  const countText = count();
  const active = jobs.some((job) => job.id === state.active) ? state.active : (jobs[0]?.id ?? null);

  const pressed = (event: KeyboardEvent<HTMLElement>) => {
    if (event.defaultPrevented) return;
    if (event.key === 'Escape') {
      if (!session.escape()) return;
    } else if (event.key === 'Delete') {
      const block = (event.target as HTMLElement).closest('[data-event-id]');
      if (!block || !session.returnBlock(block.getAttribute('data-event-id')!)) return;
    } else return;
    event.preventDefault();
    // A dialog or a drawer around the board stays open.
    event.stopPropagation();
  };

  const banner = pending
    ? t('core.component.dispatch-board.pending', {
        job: pending.job.title,
        resource: byId.get(pending.slot.resourceId)?.title ?? pending.slot.resourceId,
      })
    : placing && t('core.component.dispatch-board.placing', { job: placing.title });

  return (
    <section
      className="sd-dispatch-board"
      ref={host}
      aria-label={ariaName(props) || t('core.component.dispatch-board.label')}
      data-autoid={root}
      data-placing={placing ? encodeURIComponent(placing.id) : undefined}
      data-busy={busy || undefined}
      data-compact={compact || undefined}
      data-queue-open={(compact && state.open) || undefined}
      style={
        {
          '--sd-dispatch-queue-width': `${queueWidth > 0 && Number.isFinite(queueWidth) ? queueWidth : 300}px`,
        } as CSSProperties
      }
      onKeyDown={pressed}
    >
      {banner && <SdInform color="info" live={false} description={banner} />}
      {failure && (
        <SdInform
          key={failure.id}
          color="error"
          closable
          live={false}
          description={failure.message}
          onClosed={() => session.dismiss()}
          action={
            failure.again && (
              <button
                type="button"
                className="sd-dispatch-board__text-button"
                data-autoid={autoIdOf?.('retry')}
                disabled={locked || busy}
                onClick={() => session.retry()}
              >
                {t('core.component.dispatch-board.retry')}
              </button>
            )
          }
        />
      )}
      <div className="sd-dispatch-board__main">
        {compact && (
          <button
            type="button"
            className="sd-dispatch-board__toggle"
            data-dispatch-queue-toggle=""
            data-autoid={autoIdOf?.('queue-toggle')}
            aria-expanded={state.open}
            aria-controls={id + 'queue'}
            onClick={() => session.toggle()}
          >
            {state.open ? <GlyphChevronUp /> : <GlyphChevronDown />}
            <span>{t('core.component.dispatch-board.queue.toggle', { count: countText })}</span>
          </button>
        )}
        <DispatchQueue
          id={id + 'queue'}
          hidden={compact && !state.open}
          jobs={jobs}
          count={countText}
          headingLevel={props.headingLevel ?? 3}
          page={option.queue ? page : null}
          pageSize={pageSizeOf(option.queue?.pageSize)}
          filtered={option.queue ? !!page.keyword.trim() : waiting.length > 0}
          keyword={keyword}
          disabled={disabled}
          autoId={autoIdOf}
          onKeyword={(text) => {
            setKeyword(text);
            onKeywordChange?.(text);
          }}
          onMore={() => session.pages.more()}
          onMoveTo={(job) => session.focusJob(job.id)}
        >
          {(job) => {
            const open = menu?.jobId === job.id;
            return {
              ...{ compact, placing: placing?.id === job.id, active: job.id === active },
              ...{ blocked: locked || busy, render: renderJob },
              menu: option.suggest
                ? { status: open ? menu.status : null, choices: open ? choices(job) : [] }
                : null,
              onFocus: () => session.activate(job.id),
              onPick: () => session.pick(job),
              onOpen: () => session.openMenu(job),
              onClose: (focus) => session.closeMenu(focus),
              onChoose: (suggestion) => session.choose(job, suggestion),
            };
          }}
        </DispatchQueue>
        <div className="sd-dispatch-board__schedule">
          <DispatchCellsContext value={cells}>
            <SdScheduler<E, R>
              ref={scheduler}
              option={schedule}
              resources={resources}
              date={props.date}
              onDateChange={props.onDateChange}
              view={props.view}
              onViewChange={props.onViewChange}
              views={props.views ?? VIEWS}
              disabled={disabled}
              readonly={readonly}
              autoId={autoId && autoId + '-schedule'}
              onSelect={(event) => props.onSelect?.({ kind: 'event', item: event })}
              onMove={(request) => session.moved(request)}
              onLoadError={(error) => props.onLoadError?.({ source: 'schedule', error })}
              renderEvent={props.renderEvent}
              renderResource={renderDispatchResource as (context: SdSchedulerResourceContext<R>) => ReactNode}
            />
          </DispatchCellsContext>
        </div>
      </div>
      <div className="sd-dispatch-board__status" role="status" aria-atomic="true">
        {announcement}
      </div>
    </section>
  );
}

function loadOf<J, E, R>(
  capacity: NonNullable<SdDispatchOption<J, E, R>['capacity']>,
  resource: SdSchedulerResource<R>,
  events: readonly SdSchedulerEvent<E>[],
): DispatchLoad | null {
  try {
    return dispatchLoad(capacity(resource, events));
  } catch (error) {
    console.warn(`[SdDispatchBoard] option.capacity failed for "${resource.id}", so it has no bar.`, error);
    return null;
  }
}
