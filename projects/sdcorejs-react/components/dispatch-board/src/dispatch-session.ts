// Adapted from SDCoreJS Angular v19 at 085d4788d (components/dispatch-board/src/dispatch-board.component), MIT.
// What the board does: placing a job, waiting for the application, and the events that count for the load of a
// resource. It knows the page, and not React.
import type { RefObject } from 'react';
import { isNamed, PageLoader } from '../../../core/page-loader.js';
import { ValueChannel } from '../../../services/subscription.js';
import type { SdConfirmService } from '../../../services/confirm/index.js';
import type { SdCalendarFormats } from '../../calendar/src/calendar-format.js';
import { CalendarAnnouncer, type CalendarText } from '../../calendar/src/calendar-pipeline.js';
import { sdCalendarCssEscape } from '../../calendar/src/calendar.utils.js';
import type {
  SdSchedulerCreateArgs,
  SdSchedulerCreateContext,
  SdSchedulerEvent,
  SdSchedulerHandle,
  SdSchedulerLoadArgs,
  SdSchedulerMoveRequest,
  SdSchedulerResource,
} from '../../scheduler/index.js';
import type {
  SdDispatchAssignError,
  SdDispatchAssignResult,
  SdDispatchAssigned,
  SdDispatchJob,
  SdDispatchLoadError,
  SdDispatchOption,
  SdDispatchSelect,
  SdDispatchSlot,
  SdDispatchSuggestion,
  SdDispatchUnassignResult,
  SdDispatchUnassigned,
} from './dispatch-board.model.js';
import { dispatchEnd, dispatchTime, isDay } from './dispatch-board.utils.js';

/** What changed in the queue of the application, as long as it gives the same jobs. */
export interface DispatchOwnQueue<J> {
  /** The ids of the queue that these changes are for. */
  readonly key: string;
  readonly gone: readonly string[];
  readonly returned: readonly SdDispatchJob<J>[];
}

export interface DispatchMenu {
  readonly jobId: string;
  readonly status: 'loading' | 'ready' | 'error';
  readonly items: readonly SdDispatchSuggestion[];
}

export interface DispatchFailure<J> {
  readonly id: number;
  readonly message: string;
  /** An assignment can be tried again. */
  readonly again: { readonly job: SdDispatchJob<J>; readonly slot: SdDispatchSlot } | null;
}

export interface DispatchState<J, E> {
  readonly placing: SdDispatchJob<J> | null;
  /** One assignment or one return waits at a time. */
  readonly busy: boolean;
  /** The assignment that waits. */
  readonly pending: { readonly job: SdDispatchJob<J>; readonly slot: SdDispatchSlot } | null;
  readonly failure: DispatchFailure<J> | null;
  readonly menu: DispatchMenu | null;
  /** The events of the last load, with what changed since. */
  readonly events: readonly SdSchedulerEvent<E>[];
  readonly own: DispatchOwnQueue<J> | null;
  /** The card that Tab goes to. */
  readonly active: string | null;
  /** The queue is open, where it has no column of its own. */
  readonly open: boolean;
}

/** What the component shows now, and how it tells the application. */
export interface DispatchFacts<J, E, R> {
  readonly option: SdDispatchOption<J, E, R>;
  readonly byId: ReadonlyMap<string, SdSchedulerResource<R>>;
  /** The cards on screen. */
  readonly jobs: readonly SdDispatchJob<J>[];
  /** Also the ones that the text of the search leaves out. */
  readonly known: readonly SdDispatchJob<J>[];
  readonly queueKey: string;
  readonly keyword: string;
  /** Nothing can be placed or returned. */
  readonly locked: boolean;
  readonly compact: boolean;
  readonly t: CalendarText;
  readonly formats: SdCalendarFormats;
  readonly confirm: SdConfirmService['confirm'];
  readonly scheduler: RefObject<SdSchedulerHandle | null>;
  readonly onSelect: ((selected: SdDispatchSelect<J, E>) => void) | undefined;
  readonly onPlacementChange: ((job: SdDispatchJob<J> | null) => void) | undefined;
  readonly onAssigned: ((assigned: SdDispatchAssigned<J>) => void) | undefined;
  readonly onAssignError: ((error: SdDispatchAssignError<J>) => void) | undefined;
  readonly onUnassigned: ((unassigned: SdDispatchUnassigned<J, E>) => void) | undefined;
  readonly onLoadError: ((error: SdDispatchLoadError) => void) | undefined;
}

const warn = (message: string, error?: unknown) =>
  console.warn('[SdDispatchBoard] ' + message, ...(error === undefined ? [] : [error]));

/** `true`, or why the resource refuses the job: `''` without a reason. */
export function dispatchVerdict<J, E, R>(
  { assignable }: SdDispatchOption<J, E, R>,
  job: SdDispatchJob<J>,
  resource: SdSchedulerResource<R>,
): true | string {
  if (!assignable) return true;
  try {
    const answer = assignable(job, resource);
    return answer === true || (typeof answer === 'string' ? answer.trim() : '');
  } catch (error) {
    warn(`option.assignable failed for "${resource.id}", so it refuses the job.`, error);
    return '';
  }
}

const isEvent = <E>(answer: unknown): answer is SdSchedulerEvent<E> =>
  !!answer && typeof answer === 'object' && 'resourceId' in answer && 'id' in answer;

export class DispatchSession<J, E, R> {
  readonly pages = new PageLoader<SdDispatchJob<J>>({
    onError: (error) => {
      this.#say('queue.error');
      this.#facts.onLoadError?.({ source: 'queue', error });
    },
    warn,
  });
  readonly announcer = new CalendarAnnouncer();
  readonly state = new ValueChannel<DispatchState<J, E>>({
    ...{ placing: null, busy: false, pending: null, failure: null, menu: null },
    ...{ events: [], own: null, active: null, open: false },
  });
  #facts!: DispatchFacts<J, E, R>;
  #host: HTMLElement | null = null;
  #operation: AbortController | null = null;
  #suggest: AbortController | null = null;
  /** Blocks that the scheduler does not know yet. Its next load brings them in. */
  #extra: readonly SdSchedulerEvent<E>[] = [];
  /** The place in the queue that gets the focus after the next render. */
  #focusAt: number | null = null;
  #failures = 0;

  /** Another option, or the first one. */
  start(): () => void {
    this.loadQueue();
    return () => {
      this.abort();
      this.pages.abort();
    };
  }

  /** After each render, with what it shows. */
  connect(facts: DispatchFacts<J, E, R>, host: HTMLElement | null): void {
    this.#facts = facts;
    this.#host = host;
    const at = this.#focusAt;
    this.#focusAt = null;
    const next = at === null ? undefined : (facts.jobs[at] ?? facts.jobs.at(-1));
    if (next && this.#holdsFocus()) this.focusJob(next.id);
  }

  /** Ends a placement that the board cannot go on with. */
  check(): void {
    const { placing, menu } = this.state.value;
    const { known, locked } = this.#facts;
    if (menu && locked) this.closeMenu(false);
    if (placing && (locked || (!this.#operation && !known.some(({ id }) => id === placing.id))))
      this.#endPlacing();
  }

  #set(change: Partial<DispatchState<J, E>>): void {
    this.state.next({ ...this.state.value, ...change });
  }

  #say(name: string, params?: Record<string, string>): string {
    const message = this.#facts.t(
      ('core.component.dispatch-board.' + name) as Parameters<CalendarText>[0],
      params,
    );
    this.announcer.announce(message);
    return message;
  }

  // The queue.

  /** The first page, for another source or another text. */
  loadQueue(): void {
    const { option, keyword } = this.#facts;
    if (option.queue) this.pages.load(option.queue, keyword);
    else this.pages.reset();
  }

  reload(): void {
    if (this.#facts.option.queue) this.loadQueue();
    this.#facts.scheduler.current?.reload();
  }

  toggle(): void {
    this.#set({ open: !this.state.value.open });
  }

  activate(jobId: string): void {
    if (this.state.value.active !== jobId) this.#set({ active: jobId });
  }

  #changeQueue(gone: string | null, returned: SdDispatchJob<J> | null): void {
    const without = (jobs: readonly SdDispatchJob<J>[]) =>
      jobs.filter(({ id }) => id !== gone && id !== returned?.id);
    const top = returned ? [returned] : [];
    if (this.#facts.option.queue) {
      this.pages.change((jobs) => [...top, ...without(jobs)]);
      return;
    }
    const { queueKey: key } = this.#facts;
    const { own } = this.state.value;
    const before = own?.key === key ? own : { gone: [], returned: [] };
    this.#set({
      own: {
        key,
        gone: [...before.gone.filter((id) => id !== returned?.id), ...(gone === null ? [] : [gone])],
        returned: [...top, ...without(before.returned)],
      },
    });
  }

  // The focus.

  /** Nothing outside the board has it. */
  #holdsFocus(): boolean {
    const active = document.activeElement;
    return !active || active === document.body || !!this.#host?.contains(active);
  }

  focusJob(jobId: string): void {
    this.activate(jobId);
    const find = (selector: string) => this.#host?.querySelector<HTMLElement>(selector);
    const card = find(`[data-dispatch-job-main="${sdCalendarCssEscape(encodeURIComponent(jobId))}"]`);
    if (card && !card.closest('[hidden]')) card.focus();
    // The closed queue has no card on screen, but the button that opens it.
    else if (this.#facts.compact) find('[data-dispatch-queue-toggle]')?.focus();
  }

  // Placing.

  /** Whether the job can be picked, assigned or asked for. */
  #free(job: SdDispatchJob<J> | undefined): job is SdDispatchJob<J> {
    return !!job && !job.locked && !this.#facts.locked && !this.#operation;
  }

  #find(jobId: string): SdDispatchJob<J> | undefined {
    return this.#facts.known.find(({ id }) => id === jobId);
  }

  /** A second time puts it back. */
  pick(job: SdDispatchJob<J>): void {
    if (!this.#free(job)) return;
    if (this.state.value.placing?.id === job.id) this.cancelPlacing(false);
    else this.#startPlacing(job);
  }

  place(jobId: string | null): boolean {
    if (jobId === null) {
      const { placing } = this.state.value;
      this.cancelPlacing(false);
      return !!placing;
    }
    const job = this.#find(jobId);
    if (!this.#free(job)) return false;
    this.#startPlacing(job);
    return true;
  }

  #startPlacing(job: SdDispatchJob<J>): void {
    // Without a column of its own, the queue makes room for the scheduler.
    const { open } = this.state.value;
    this.#set({ failure: null, placing: job, active: job.id, open: open && !this.#facts.compact });
    this.#say('placing', { job: job.title });
    this.#facts.onSelect?.({ kind: 'job', item: job });
    this.#facts.onPlacementChange?.(job);
  }

  cancelPlacing(focus: boolean): void {
    const { placing } = this.state.value;
    if (!placing) return;
    this.#endPlacing();
    this.#say('placing-cancelled', { job: placing.title });
    if (focus) this.focusJob(placing.id);
  }

  /** Escape. Answers whether it did something. */
  escape(): boolean {
    if (!this.state.value.placing || this.#operation) return false;
    this.cancelPlacing(true);
    return true;
  }

  #endPlacing(): void {
    if (!this.state.value.placing) return;
    this.#set({ placing: null });
    this.#facts.onPlacementChange?.(null);
  }

  // The menu with the suggestions.

  openMenu(job: SdDispatchJob<J>): void {
    const { suggest } = this.#facts.option;
    if (suggest && this.#free(job)) void this.#loadSuggestions(job, suggest);
  }

  closeMenu(focus: boolean): void {
    const { menu } = this.state.value;
    this.#suggest?.abort();
    this.#suggest = null;
    if (!menu) return;
    this.#set({ menu: null });
    // The button of the menu is not one that Tab goes to.
    if (focus) this.focusJob(menu.jobId);
  }

  async #loadSuggestions(
    job: SdDispatchJob<J>,
    suggest: NonNullable<SdDispatchOption<J, E, R>['suggest']>,
  ): Promise<void> {
    this.#suggest?.abort();
    const controller = new AbortController();
    this.#suggest = controller;
    const show = (status: DispatchMenu['status'], items: DispatchMenu['items'] = []) =>
      this.#set({ menu: { jobId: job.id, status, items } });
    show('loading');
    try {
      const items = await suggest(job, controller.signal);
      if (controller.signal.aborted) return;
      if (!Array.isArray(items)) throw new TypeError('option.suggest has to answer a list.');
      show('ready', items);
    } catch (error) {
      if (controller.signal.aborted) return;
      warn('The suggestions could not be loaded.', error);
      show('error');
    }
  }

  choose(job: SdDispatchJob<J>, { resourceId, start, end }: SdDispatchSuggestion): void {
    void this.assign(job.id, { resourceId, start, end, allDay: isDay(start) });
  }

  // What waits for the application.

  /** Another option or other resources: a late answer counts no more. */
  abort(): void {
    this.closeMenu(false);
    if (!this.#operation) return;
    this.#operation.abort();
    this.#operation = null;
    this.#set({ busy: false, pending: null });
  }

  #begin(pending: DispatchState<J, E>['pending']): AbortController {
    const controller = new AbortController();
    this.#operation = controller;
    this.#set({ failure: null, busy: true, pending });
    return controller;
  }

  /** `false` when it was cancelled. */
  #finish(controller: AbortController): boolean {
    if (controller.signal.aborted) return false;
    this.#operation = null;
    this.#set({ busy: false, pending: null });
    return true;
  }

  #fail(name: string, job: string, again: DispatchFailure<J>['again']): void {
    const message = this.#say(name, { job });
    this.#set({ failure: { id: ++this.#failures, message, again } });
  }

  dismiss(): void {
    this.#set({ failure: null });
  }

  retry(): void {
    const again = this.state.value.failure?.again;
    if (again && !this.#facts.locked && !this.#operation) void this.#assignOutside(again.job, again.slot);
  }

  async assign(jobId: string, slot: SdDispatchSlot): Promise<boolean> {
    const job = this.#find(jobId);
    const resource = this.#facts.byId.get(slot.resourceId);
    if (!resource || !this.#free(job) || dispatchVerdict(this.#facts.option, job, resource) !== true)
      return false;
    return this.#assignOutside(job, { ...slot, allDay: !!slot.allDay });
  }

  /** Not with a click on the scheduler. */
  async #assignOutside(job: SdDispatchJob<J>, slot: SdDispatchSlot): Promise<boolean> {
    const { accepted, event } = await this.#assign(job, slot);
    if (accepted) this.#showBlock(event);
    return accepted;
  }

  /** The scheduler only takes in the blocks that were made on it. Others come with its next load. */
  #showBlock(event: SdSchedulerEvent<E> | null): void {
    if (event) this.#extra = [...this.#extra.filter(({ id }) => id !== event.id), event];
    this.#facts.scheduler.current?.reload();
  }

  async #assign(
    job: SdDispatchJob<J>,
    slot: SdDispatchSlot,
    linked?: AbortSignal,
  ): Promise<{ accepted: boolean; event: SdSchedulerEvent<E> | null }> {
    const refused = { accepted: false, event: null };
    const { option, byId, jobs, formats } = this.#facts;
    const resource = byId.get(slot.resourceId)?.title ?? slot.resourceId;
    const at = jobs.findIndex(({ id }) => id === job.id);
    const controller = this.#begin({ job, slot });
    linked?.addEventListener('abort', () => this.#operation === controller && this.abort(), { once: true });
    this.#say('pending', { job: job.title, resource });
    let answer: SdDispatchAssignResult<E>;
    try {
      answer = await option.onAssign(job, slot, controller.signal);
    } catch (error) {
      if (this.#finish(controller)) this.#refuse({ job, slot, reason: 'error', error });
      return refused;
    }
    if (!this.#finish(controller)) return refused;
    if (answer === 'cancel') {
      this.announcer.announce('');
      return refused;
    }
    if (answer === false) {
      this.#refuse({ job, slot, reason: 'rejected' });
      return refused;
    }
    const event = isEvent<E>(answer) ? answer : null;
    this.#changeQueue(job.id, null);
    if (this.state.value.placing?.id === job.id) this.#endPlacing();
    if (event) this.#changeEvents((events) => [...events.filter(({ id }) => id !== event.id), event]);
    this.#say('assigned', { job: job.title, resource, time: dispatchTime(formats, slot) });
    const { resourceId, start, end } = slot;
    this.#facts.onAssigned?.({ job, resourceId, start, end });
    if (at >= 0 && this.#holdsFocus()) this.#focusAt = at;
    return { accepted: true, event };
  }

  #refuse(error: SdDispatchAssignError<J>): void {
    const { job, slot } = error;
    this.#fail('assign-failed', job.title, { job, slot });
    if (this.state.value.placing?.id === job.id) this.#endPlacing();
    this.#facts.onAssignError?.(error);
  }

  unassign(eventId: string): Promise<boolean> {
    const event = this.state.value.events.find(({ id }) => id === eventId);
    return event ? this.#unassign(event) : Promise.resolve(false);
  }

  /** Delete on a block. Answers whether there was something to return. */
  returnBlock(eventId: string): boolean {
    if (!this.#facts.option.onUnassign || !this.state.value.events.some(({ id }) => id === eventId))
      return false;
    void this.unassign(eventId);
    return true;
  }

  async #unassign(event: SdSchedulerEvent<E>): Promise<boolean> {
    const { option, t, confirm } = this.#facts;
    const { onUnassign } = option;
    if (!onUnassign || this.#facts.locked || this.#operation) return false;
    try {
      await confirm(t('core.component.dispatch-board.unassign-confirm', { job: event.title }), {
        yesTitle: t('core.component.dispatch-board.unassign'),
      });
    } catch {
      return false;
    }
    // The question took a while.
    if (this.#facts.option !== option || this.#facts.locked || this.#operation) return false;
    const controller = this.#begin(null);
    let answer: SdDispatchUnassignResult<J>;
    try {
      answer = await onUnassign(event, controller.signal);
    } catch (error) {
      if (!this.#finish(controller)) return false;
      warn(`option.onUnassign failed for "${event.id}".`, error);
      this.#fail('unassign-failed', event.title, null);
      return false;
    }
    if (!this.#finish(controller) || answer === 'cancel') return false;
    if (answer === false) {
      this.#fail('unassign-failed', event.title, null);
      return false;
    }
    const job = isNamed(answer) ? (answer as SdDispatchJob<J>) : null;
    this.#changeEvents((events) => events.filter(({ id }) => id !== event.id));
    this.#extra = this.#extra.filter(({ id }) => id !== event.id);
    this.#facts.scheduler.current?.reload();
    if (job) this.#changeQueue(null, job);
    else if (option.queue) this.loadQueue();
    this.#say('unassigned', { job: job?.title ?? event.title });
    this.#facts.onUnassigned?.(job ? { event, job } : { event });
    // The block had the focus and is gone.
    if (job && this.#holdsFocus()) this.#focusAt = 0;
    return true;
  }

  // The scheduler.

  /** The option of the scheduler stays the same while a job is picked, so nothing loads again. */
  schedule({ dataSource, move }: SdDispatchOption<J, E, R>) {
    return {
      dataSource: { onLoad: (args: SdSchedulerLoadArgs) => this.#loadEvents(dataSource, args) },
      create: {
        creatable: ({ resource }: SdSchedulerCreateContext<R>) => {
          const { placing } = this.state.value;
          const { option } = this.#facts;
          return !!placing && this.#free(placing) && dispatchVerdict(option, placing, resource) === true;
        },
        onCreate: (args: SdSchedulerCreateArgs<R>) => this.#create(args),
      },
      ...(move && { move }),
    };
  }

  async #create(args: SdSchedulerCreateArgs<R>): Promise<SdSchedulerEvent<E> | void> {
    const { placing } = this.state.value;
    if (!placing) return;
    const { resourceId, start, allDay, signal } = args;
    const slot = { resourceId, start, end: dispatchEnd(args, placing.duration), allDay };
    const { accepted, event } = await this.#assign(placing, slot, signal);
    // The board says what went wrong. The scheduler hears nothing of it.
    if (event) return event;
    if (accepted) this.#showBlock(null);
  }

  async #loadEvents(
    source: SdDispatchOption<J, E, R>['dataSource'],
    args: SdSchedulerLoadArgs,
  ): Promise<readonly SdSchedulerEvent<E>[]> {
    const loaded = await source.onLoad(args);
    if (args.signal.aborted || !Array.isArray(loaded)) return loaded;
    const ids = new Set(loaded.map(({ id }: SdSchedulerEvent<E>) => id));
    const events = [...loaded, ...this.#extra.filter(({ id }) => !ids.has(id))];
    this.#extra = [];
    this.#set({ events });
    return events;
  }

  #changeEvents(edit: (events: readonly SdSchedulerEvent<E>[]) => readonly SdSchedulerEvent<E>[]): void {
    this.#set({ events: edit(this.state.value.events) });
  }

  /** The scheduler moved a block, which changes the load of its resources. */
  moved({ event, to }: SdSchedulerMoveRequest<E, R>): void {
    const { start, end, allDay, resourceId } = to;
    this.#changeEvents((events) =>
      events.map((other) => (other.id === event.id ? { ...event, start, end, allDay, resourceId } : other)),
    );
  }
}
