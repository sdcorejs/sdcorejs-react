// Adapted from SDCoreJS Angular v19 at 085d4788d (components/kanban/src/kanban.component.html), MIT.
import { useEffect, useRef, type ReactNode } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { glyph } from '../../icon/src/glyph.js';
import {
  GlyphChevronDown,
  GlyphChevronRight,
  GlyphCircleAlert,
  GlyphLoading,
} from '../../icon/src/lucide.js';
import type { KanbanLane } from './kanban-session.js';
import type { SdKanbanCard, SdKanbanColumn, SdKanbanColumnContext } from './kanban.model.js';

/** A column with its cards, ready to draw. */
export interface KanbanColumnView<T> {
  readonly column: SdKanbanColumn;
  readonly cards: readonly { readonly card: SdKanbanCard<T>; readonly index: number }[];
  readonly total: number | null;
  /** "5", "2/5" with a search, "20+" with more pages, and "–" while nobody knows. */
  readonly count: string;
  readonly summary: string | null;
  /** `null` with `items`. */
  readonly lane: KanbanLane<T> | null;
  /** The search leaves nothing. */
  readonly filtered: boolean;
}

interface KanbanColumnProps<T> {
  view: KanbanColumnView<T>;
  id: string;
  autoId: string | undefined;
  headingLevel: number;
  collapsed: boolean;
  collapsible: boolean;
  disabled: boolean;
  /** A dragged card is over it and can stay, or can not. */
  drop: 'target' | 'blocked' | null;
  pageSize: number;
  /** The next page comes by itself. */
  auto: boolean;
  onToggle: () => void;
  onMore: () => void;
  render: ((context: SdKanbanColumnContext) => ReactNode) | undefined;
  renderActions: ((context: SdKanbanColumnContext) => ReactNode) | undefined;
  /** The cards. */
  children: ReactNode;
}

function LoadMore({
  auto,
  count,
  busy,
  onMore,
}: {
  auto: boolean;
  count: number;
  /** The first page is on its way again. */
  busy: boolean;
  onMore: () => void;
}) {
  const { t } = useSdI18n();
  const button = useRef<HTMLButtonElement>(null);
  const load = useRef(onMore);
  useEffect(() => {
    load.current = onMore;
  });
  useEffect(() => {
    if (!auto || busy || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(({ isIntersecting }) => isIntersecting)) load.current();
      },
      { rootMargin: '200px' },
    );
    observer.observe(button.current!);
    return () => observer.disconnect();
  }, [auto, busy]);
  return (
    <button type="button" className="sd-kanban__more" ref={button} onClick={onMore}>
      {t('core.component.kanban.load-more', { count })}
    </button>
  );
}

export function KanbanColumn<T>(props: KanbanColumnProps<T>) {
  const { view, id, collapsed, disabled, render, renderActions, onMore } = props;
  const { column, cards, total, summary, lane } = view;
  const { t } = useSdI18n();
  const context = { column, total, visibleCount: cards.length, summary, collapsed };
  const label = column.label;

  const failed = (first: boolean) => (
    <div className="sd-kanban__failed" data-first={first || undefined}>
      {first && <GlyphCircleAlert />}
      <span>{t('core.component.kanban.load-error')}</span>
      <button type="button" className="sd-kanban__retry" onClick={onMore}>
        {t('core.common.retry')}
      </button>
    </div>
  );

  const content = () => {
    if (lane && !lane.loaded)
      return lane.status === 'error'
        ? failed(true)
        : [0, 1, 2].map((key) => <div className="sd-kanban__skeleton" key={key} aria-hidden="true" />);
    return (
      <>
        {props.children}
        {!cards.length && (
          <div className="sd-kanban__empty">
            {t(view.filtered ? 'core.component.kanban.no-results' : 'core.component.kanban.empty-column')}
          </div>
        )}
        {lane?.status === 'loading-more' && (
          <div className="sd-kanban__loading">
            <GlyphLoading />
            <span>{t('core.component.kanban.loading')}</span>
          </div>
        )}
        {lane?.status === 'error' && failed(false)}
        {lane && lane.nextCursor !== null && (lane.status === 'idle' || lane.status === 'loading') && (
          <LoadMore
            auto={props.auto}
            busy={lane.status === 'loading'}
            count={Math.max(
              1,
              Math.min(props.pageSize, total === null ? props.pageSize : total - lane.items.length),
            )}
            onMore={onMore}
          />
        )}
      </>
    );
  };

  return (
    <section
      className="sd-kanban__column"
      aria-labelledby={id + 'heading'}
      data-column-id={encodeURIComponent(column.id)}
      data-autoid={props.autoId}
      data-color={column.color ?? 'secondary'}
      data-collapsed={collapsed || undefined}
      data-drop={props.drop ?? undefined}
      data-status={lane?.status}
    >
      <div className="sd-kanban__header">
        {column.prefixIcon ? (
          <span className="sd-kanban__icon" aria-hidden="true">
            {glyph(column.prefixIcon)}
          </span>
        ) : (
          <span className="sd-kanban__dot" aria-hidden="true" />
        )}
        <div className="sd-kanban__heading">
          <div
            className="sd-kanban__label"
            role="heading"
            aria-level={props.headingLevel}
            id={id + 'heading'}
          >
            {render ? render(context) : label}
          </div>
          {summary && (
            <div className="sd-kanban__summary" title={summary}>
              <bdi>{summary}</bdi>
            </div>
          )}
        </div>
        <span className="sd-kanban__count">
          <span aria-hidden={total === null ? undefined : true}>{view.count}</span>
          {total !== null && (
            <span className="sd-kanban__hidden">{t('core.component.kanban.count', { count: total })}</span>
          )}
        </span>
        {!collapsed && renderActions?.(context)}
        {props.collapsible && (
          <button
            type="button"
            className="sd-kanban__toggle"
            disabled={disabled}
            aria-expanded={!collapsed}
            aria-controls={id + 'cards'}
            aria-label={t(collapsed ? 'core.component.kanban.expand' : 'core.component.kanban.collapse', {
              column: label,
            })}
            onClick={props.onToggle}
          >
            {collapsed ? <GlyphChevronRight /> : <GlyphChevronDown />}
          </button>
        )}
      </div>
      <div
        className="sd-kanban__cards"
        id={id + 'cards'}
        hidden={collapsed}
        aria-busy={lane?.status === 'loading' || undefined}
      >
        {!collapsed && content()}
      </div>
    </section>
  );
}
