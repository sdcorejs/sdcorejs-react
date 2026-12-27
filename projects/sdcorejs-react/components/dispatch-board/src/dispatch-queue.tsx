// Adapted from SDCoreJS Angular v19 at 085d4788d (components/dispatch-board/src/dispatch-board.component.html), MIT.
import { Fragment, type KeyboardEvent, type ReactNode } from 'react';
import type { PageState } from '../../../core/page-loader.js';
import { useSdI18n } from '../../../core/index.js';
import { SdSearchField } from '../../../forms/search-field/index.js';
import { SdBadge } from '../../badge/index.js';
import { SdButtonItem } from '../../button/index.js';
import { CardMenu } from '../../button/src/card-menu.js';
import { SdDataState } from '../../data-state/index.js';
import { GlyphLock } from '../../icon/src/lucide.js';
import type { SdDispatchJob, SdDispatchJobContext, SdDispatchSuggestion } from './dispatch-board.model.js';
import type { DispatchMenu } from './dispatch-session.js';

/** One line of the menu of a job. */
export interface DispatchChoice {
  readonly suggestion: SdDispatchSuggestion;
  readonly label: string;
  readonly refused: boolean;
}

interface JobProps<J> {
  job: SdDispatchJob<J>;
  id: string;
  autoId: ((kind: string) => string | undefined) | undefined;
  placing: boolean;
  compact: boolean;
  /** Tab goes to it. */
  active: boolean;
  disabled: boolean;
  /** Nothing can be placed now. */
  blocked: boolean;
  /** `null` without suggestions. */
  menu: { status: DispatchMenu['status'] | null; choices: readonly DispatchChoice[] } | null;
  render: ((context: SdDispatchJobContext<J>) => ReactNode) | undefined;
  onFocus: () => void;
  onPick: () => void;
  onOpen: () => void;
  onClose: (focus: boolean) => void;
  onChoose: (suggestion: SdDispatchSuggestion) => void;
}

/** The menu key, also where a keyboard has none. */
const MENU_KEYS = ['Shift', 'F10'].join('+');

function Lock() {
  const { t } = useSdI18n();
  return (
    <span className="sd-dispatch-board__job-lock">
      <GlyphLock />
      {t('core.component.dispatch-board.locked')}
    </span>
  );
}

function Job<J>(props: JobProps<J>) {
  const { job, id, autoId, placing, compact, menu, render } = props;
  const { t } = useSdI18n();
  const token = encodeURIComponent(job.id);
  const locked = !!job.locked;
  const inactive = locked || props.blocked;
  const { description, badges = [] } = job;
  const notes: Record<DispatchMenu['status'], string> = {
    loading: t('core.component.dispatch-board.suggest.loading'),
    ready: t('core.component.dispatch-board.suggest.empty'),
    error: t('core.component.dispatch-board.suggest.error'),
  };
  return (
    <li>
      <article
        className="sd-dispatch-board__job"
        aria-label={job.title}
        data-job-id={token}
        data-autoid={autoId?.('job-' + token)}
        data-placing={placing || undefined}
        data-locked={locked || undefined}
      >
        <button
          type="button"
          className="sd-dispatch-board__job-main"
          data-dispatch-job-main={token}
          disabled={props.disabled}
          tabIndex={props.active ? 0 : -1}
          aria-pressed={placing}
          aria-disabled={inactive || undefined}
          aria-keyshortcuts={menu && !locked ? MENU_KEYS : undefined}
          onFocus={props.onFocus}
          onClick={props.onPick}
          onKeyDown={(event) => {
            if (event.key !== 'ContextMenu' && !(event.key === 'F10' && event.shiftKey)) return;
            event.preventDefault();
            props.onOpen();
          }}
          onContextMenu={(event) => {
            if (!menu || inactive) return;
            event.preventDefault();
            props.onOpen();
          }}
        >
          {render ? (
            <>
              {render({ job, placing, compact })}
              {locked && <Lock />}
            </>
          ) : (
            <>
              <span className="sd-dispatch-board__job-line">
                <span className="sd-dispatch-board__job-title" id={id} title={job.title}>
                  {job.title}
                </span>
                {badges.slice(0, 2).map(({ label, color = 'secondary' }, index) => (
                  <Fragment key={index}>
                    {' '}
                    <SdBadge type="tag" size="sm" color={color} title={label} />
                  </Fragment>
                ))}
              </span>{' '}
              {(description || locked) && (
                <span className="sd-dispatch-board__job-meta">
                  {locked && <Lock />}{' '}
                  {description && (
                    <span className="sd-dispatch-board__job-description" title={description}>
                      {description}
                    </span>
                  )}
                </span>
              )}
            </>
          )}
        </button>
        {menu && (
          <CardMenu
            label={t('core.component.dispatch-board.assign-to')}
            describedBy={render ? undefined : id}
            autoId={autoId?.('job-menu-' + token)}
            disabled={inactive}
            open={menu.status !== null}
            onOpen={props.onOpen}
            onClose={props.onClose}
          >
            {menu.choices.map(({ suggestion, label, refused }, index) => (
              <SdButtonItem
                key={index}
                disabled={refused || props.blocked}
                autoId={autoId?.(`job-${token}-suggestion-${index}`)}
                onClick={() => props.onChoose(suggestion)}
              >
                {label}
              </SdButtonItem>
            ))}
            {!menu.choices.length && <SdButtonItem disabled>{notes[menu.status ?? 'loading']}</SdButtonItem>}
          </CardMenu>
        )}
      </article>
    </li>
  );
}

interface QueueProps<J> {
  id: string;
  hidden: boolean;
  jobs: readonly SdDispatchJob<J>[];
  headingLevel: number;
  /** What the badge says. */
  count: string;
  /** Without a data source there is no page. */
  page: PageState<SdDispatchJob<J>, unknown> | null;
  pageSize: number;
  /** The text leaves jobs out. */
  filtered: boolean;
  keyword: string;
  disabled: boolean;
  autoId: ((kind: string) => string | undefined) | undefined;
  onKeyword: (text: string) => void;
  onMore: () => void;
  onMoveTo: (job: SdDispatchJob<J>) => void;
  children: (job: SdDispatchJob<J>, id: string) => Omit<JobProps<J>, 'job' | 'id' | 'autoId' | 'disabled'>;
}

/** The jobs that wait for a place. */
export function DispatchQueue<J>(props: QueueProps<J>) {
  const { id, jobs, page, disabled, autoId } = props;
  const { t } = useSdI18n();
  const headingId = id + 'heading';
  const loadingFirst = !!page && !page.loaded;

  const move = (event: KeyboardEvent<HTMLElement>) => {
    const token = (event.target as HTMLElement).getAttribute('data-dispatch-job-main');
    const at = jobs.findIndex((job) => encodeURIComponent(job.id) === token);
    if (token === null || at < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: jobs.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const next = jobs[Math.min(Math.max(to, 0), jobs.length - 1)];
    if (next) props.onMoveTo(next);
  };

  const list = () => {
    if (loadingFirst)
      return page.status === 'error' ? (
        <SdDataState
          state="error"
          compact
          retryable
          message={t('core.component.dispatch-board.queue.error')}
          retryLabel={t('core.component.dispatch-board.retry')}
          onRetry={props.onMore}
        />
      ) : (
        <SdDataState state="loading" compact />
      );
    if (!jobs.length)
      return props.filtered ? (
        <div className="sd-dispatch-board__note">{t('core.component.dispatch-board.no-results')}</div>
      ) : (
        <SdDataState
          state="empty"
          compact
          title={t('core.component.dispatch-board.empty.title')}
          message={t('core.component.dispatch-board.empty.message')}
        />
      );
    return (
      <>
        <ul
          className="sd-dispatch-board__jobs"
          aria-labelledby={headingId}
          aria-busy={page?.status === 'loading' || page?.status === 'loading-more' || undefined}
          onKeyDown={move}
        >
          {jobs.map((job, index) => (
            <Job
              key={job.id}
              job={job}
              id={`${id}job-${index}`}
              autoId={autoId}
              disabled={disabled}
              {...props.children(job, id)}
            />
          ))}
        </ul>
        {page && more(page)}
      </>
    );
  };

  const more = ({ status, nextCursor, total, items }: NonNullable<QueueProps<J>['page']>) => {
    if (status === 'loading-more') return <SdDataState state="loading" compact />;
    if (status === 'error')
      return (
        <div className="sd-dispatch-board__more-error">
          <span>{t('core.component.dispatch-board.queue.error')}</span>
          <button type="button" className="sd-dispatch-board__text-button" onClick={props.onMore}>
            {t('core.component.dispatch-board.retry')}
          </button>
        </div>
      );
    if (nextCursor === null) return null;
    const left = total === null ? props.pageSize : total - items.length;
    const count = Math.max(1, Math.min(props.pageSize, left));
    return (
      <button
        type="button"
        className="sd-dispatch-board__more"
        data-autoid={autoId?.('queue-more')}
        disabled={disabled}
        onClick={props.onMore}
      >
        {t('core.component.dispatch-board.queue.more', { count })}
      </button>
    );
  };

  return (
    <div className="sd-dispatch-board__queue" id={id} hidden={props.hidden}>
      <div className="sd-dispatch-board__queue-head">
        <div
          className="sd-dispatch-board__queue-title"
          role="heading"
          aria-level={props.headingLevel}
          id={headingId}
        >
          {t('core.component.dispatch-board.queue.title')}
        </div>
        <SdBadge type="round" color="secondary" size="sm" title={props.count} />
      </div>
      <div className="sd-dispatch-board__search">
        <SdSearchField
          ariaLabel={t('core.component.dispatch-board.queue.search')}
          placeholder={t('core.component.dispatch-board.queue.search')}
          size="sm"
          clearable
          model={props.keyword}
          disabled={disabled}
          autoId={autoId?.('search')}
          onModelChange={props.onKeyword}
          onCleared={() => props.onKeyword('')}
        />
      </div>
      <div className="sd-dispatch-board__queue-body">{list()}</div>
    </div>
  );
}
