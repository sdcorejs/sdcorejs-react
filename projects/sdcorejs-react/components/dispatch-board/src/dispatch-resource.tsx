// Adapted from SDCoreJS Angular v19 at 085d4788d (components/dispatch-board/src/dispatch-board.component.html), MIT.
import { createContext, useContext, type ReactNode } from 'react';
import { useSdI18n } from '../../../core/index.js';
import type { I18nKey } from '../../../i18n/index.js';
import { SdAvatar } from '../../avatar/index.js';
import type { CalendarText } from '../../calendar/src/calendar-pipeline.js';
import { glyph } from '../../icon/src/glyph.js';
import { GlyphBan, GlyphRefreshCw } from '../../icon/src/lucide.js';
import type { SdSchedulerResourceContext } from '../../scheduler/index.js';
import { dispatchNumber, type DispatchLoad } from './dispatch-board.utils.js';

/** What the headings of the rows show. They read it themselves, so the scheduler draws nothing else again. */
export interface DispatchCells {
  readonly loads: ReadonlyMap<string, DispatchLoad>;
  /** Why a resource refuses the job that is being placed: `''` without a reason. */
  readonly refusals: ReadonlyMap<string, string>;
  /** An assignment to it waits. */
  readonly pending: string | null;
  readonly render: ((context: SdSchedulerResourceContext<never>) => ReactNode) | undefined;
}

export const DispatchCellsContext = createContext<DispatchCells | null>(null);

/** "3/8 t" */
export const dispatchLoadText = (t: CalendarText, locale: string, { used, max, unit }: DispatchLoad) =>
  t('core.component.dispatch-board.capacity.value', {
    ...{ used: dispatchNumber(used, locale), max: dispatchNumber(max, locale), unit },
  }).trim();

export const dispatchLevelText = (t: CalendarText, { level }: DispatchLoad) =>
  level === 'normal' ? '' : t(('core.component.dispatch-board.capacity.' + level) as I18nKey);

function Resource({ context }: { context: SdSchedulerResourceContext<unknown> }) {
  const { t, locale } = useSdI18n();
  const { loads, refusals, pending, render } = useContext(DispatchCellsContext)!;
  const { resource, compact } = context;
  const { id, title, description, avatar, icon } = resource;
  const refusal = refusals.get(id);
  const load = loads.get(id);
  const level = load && dispatchLevelText(t, load);
  const reason = refusal && t('core.component.dispatch-board.refused', { reason: refusal });
  return (
    <div
      className="sd-dispatch-board__resource"
      data-dispatch-resource={id}
      data-refused={refusal === undefined ? undefined : ''}
      data-pending={pending === id || undefined}
    >
      <div className="sd-dispatch-board__resource-head">
        {render ? (
          render(context as SdSchedulerResourceContext<never>)
        ) : (
          <>
            {avatar ? (
              <SdAvatar src={avatar} name={title} size={compact ? 20 : 24} />
            ) : (
              icon && (
                <span className="sd-dispatch-board__resource-icon" aria-hidden="true">
                  {glyph(icon)}
                </span>
              )
            )}
            <span className="sd-dispatch-board__resource-title" title={title}>
              {title}
            </span>{' '}
            {description && !compact && (
              <span className="sd-dispatch-board__resource-description" title={description}>
                {description}
              </span>
            )}
          </>
        )}
        {pending === id && (
          <span className="sd-dispatch-board__sync" aria-hidden="true">
            <GlyphRefreshCw />
          </span>
        )}
      </div>{' '}
      {refusal !== undefined ? (
        <span className="sd-dispatch-board__refused" title={reason || undefined}>
          <GlyphBan />
          {reason && <span className="sd-dispatch-board__refused-text">{reason}</span>}
        </span>
      ) : (
        load && (
          <span className="sd-dispatch-board__capacity" data-level={load.level}>
            <span className="sd-dispatch-board__capacity-track" aria-hidden="true">
              <span
                className="sd-dispatch-board__capacity-fill"
                style={{ inlineSize: `${load.fill * 100}%` }}
              />
            </span>
            <span className="sd-dispatch-board__capacity-text">
              <span className="sd-dispatch-board__capacity-amount">{dispatchLoadText(t, locale, load)}</span>
              {level && <span className="sd-dispatch-board__capacity-level"> · {level}</span>}
            </span>
          </span>
        )
      )}
    </div>
  );
}

/** Always the same function, so that the rows of the scheduler stay as they are. */
export const renderDispatchResource = (context: SdSchedulerResourceContext<never>) => (
  <Resource context={context} />
);
