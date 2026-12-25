// Adapted from SDCoreJS Angular v19 at 085d4788d (components/scheduler/src/scheduler.component.html), MIT.
import { memo, type ReactNode } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { SdAvatar } from '../../avatar/index.js';
import {
  calendarItemData,
  calendarStyle,
  CalendarDot,
  CalendarName,
  CalendarRepeat,
  CalendarSync,
} from '../../calendar/src/calendar-parts.js';
import { sdCalendarClockText } from '../../calendar/src/calendar.utils.js';
import { glyph } from '../../icon/src/glyph.js';
import { GlyphChevronDown, GlyphChevronRight } from '../../icon/src/lucide.js';
import type {
  SchedulerCursor,
  SchedulerGhost,
  SchedulerProposal,
  SchedulerSession,
  SchedulerSessionState,
} from './scheduler-session.js';
import {
  schedulerBox,
  schedulerCursorLabel,
  schedulerFill,
  schedulerFlips,
  schedulerTargetSpan,
  schedulerTargetText,
  type SchedulerBlock,
  type SchedulerGroupRow,
  type SchedulerResourceRow,
  type SchedulerScene,
  type SchedulerTarget,
} from './scheduler-view.js';
import type {
  SdSchedulerCellContext,
  SdSchedulerEventContext,
  SdSchedulerResourceContext,
} from './scheduler.model.js';

/** Where the first load draws gray blocks on the first three rows: the start and the size. */
const SKELETON = [
  [0.08, 0.22],
  [0.3, 0.16],
  [0.14, 0.3],
] as const;
export const SCHEDULER_SKELETON_ROWS = SKELETON.length;

/** The heading of a group, which opens and closes it. */
export function SchedulerGroup<T, R>({
  session,
  row,
  cursor,
}: {
  session: SchedulerSession<T, R>;
  row: SchedulerGroupRow;
  cursor: SchedulerCursor | null;
}) {
  return (
    <div
      className="sd-scheduler__group"
      role="row"
      data-row={row.key}
      data-group={row.name}
      data-collapsed={row.collapsed || undefined}
    >
      <div
        className="sd-scheduler__group-cell"
        role="rowheader"
        id={row.headerId}
        data-cursor={cursor ? '' : undefined}
      >
        <button
          type="button"
          className="sd-scheduler__group-button"
          tabIndex={-1}
          aria-expanded={!row.collapsed}
          aria-label={row.label}
          title={row.hint}
          onClick={() => session.toggleGroup(row.name)}
        >
          {row.collapsed ? <GlyphChevronRight /> : <GlyphChevronDown />}
          <span>{row.name}</span> <span className="sd-scheduler__count">· {row.count}</span>
        </button>
      </div>
    </div>
  );
}

function Label({
  children,
  flip,
  resize,
}: {
  children: string;
  flip: boolean;
  resize?: Record<string, string>;
}) {
  return (
    <span
      className="sd-scheduler__label"
      data-flip={flip || undefined}
      data-resize={resize ? '' : undefined}
      aria-hidden="true"
      style={resize}
    >
      <bdi>{children}</bdi>
    </span>
  );
}

interface ResourceRowProps<T, R> {
  scene: SchedulerScene<T, R>;
  session: SchedulerSession<T, R>;
  row: SchedulerResourceRow<T, R>;
  /** Which gray block is drawn, or -1 for none. */
  skeleton: number;
  // The rest is only given to the row that it is on, so that the others draw nothing again.
  cursor: SchedulerCursor | null;
  ghost: SchedulerGhost | null;
  proposal: SchedulerProposal | null;
  resize: SchedulerSessionState<T>['resize'];
  dragging: string | null;
  selected: string | null;
  failed: string | null;
  disabled: boolean;
  canCreate: boolean;
  step: number;
  /** The id of the help text for an event. */
  eventHelp: string;
  renderEvent: ((context: SdSchedulerEventContext<T, R>) => ReactNode) | undefined;
  renderResource: ((context: SdSchedulerResourceContext<R>) => ReactNode) | undefined;
  renderCell: ((context: SdSchedulerCellContext<T, R>) => ReactNode) | undefined;
}

function ResourceRow<T, R>({
  scene,
  session,
  row,
  skeleton,
  cursor,
  ghost,
  proposal,
  resize,
  dragging,
  selected,
  failed,
  disabled,
  canCreate,
  step,
  eventHelp,
  renderEvent,
  renderResource,
  renderCell,
}: ResourceRowProps<T, R>) {
  const { t } = useSdI18n();
  const { resource, cells } = row;
  const { view, columns, formats, track } = scene;
  const byDay = view === 'day';
  const gray = SKELETON[skeleton];
  const boxOf = (target: SchedulerTarget) => schedulerBox(scene, schedulerTargetSpan(scene, target));

  const block = (item: SchedulerBlock<T, R>) => {
    const { event, tier, top } = item;
    const target = resize?.id === item.key ? resize.target : null;
    return (
      <div
        key={item.key}
        role="button"
        tabIndex={disabled ? -1 : 0}
        {...calendarItemData(item, selected, failed)}
        className="sd-scheduler__event"
        aria-describedby={eventHelp}
        title={item.label}
        data-resource-id={resource.id}
        data-tier={tier}
        data-movable={item.movable || undefined}
        data-dragging={dragging === item.key || undefined}
        data-clipped-start={item.clippedStart || undefined}
        data-clipped-end={item.clippedEnd || undefined}
        style={calendarStyle({
          '--sd-calendar-event-color': item.customColor,
          ...(target ? boxOf(target) : item.box),
          top,
        })}
        onPointerDown={(press) => session.pressItem(press, item)}
        onClick={() => session.select(event)}
        onKeyDown={(key) => session.itemKey(key, item)}
      >
        <CalendarName>{item.label}</CalendarName>
        <CalendarDot />
        {renderEvent ? (
          <div className="sd-scheduler__event-content" aria-hidden="true">
            {renderEvent(item.context)}
          </div>
        ) : (
          tier !== 'sm' && (
            <>
              {item.recurring && <CalendarRepeat />}
              <span className="sd-scheduler__event-title" aria-hidden="true">
                {item.leadTime && (
                  <>
                    <span className="sd-scheduler__lead-time">{item.leadTime}</span>{' '}
                  </>
                )}
                {event.title}
              </span>
              {tier === 'lg' && byDay && (
                <span className="sd-scheduler__event-time" aria-hidden="true">
                  {item.time}
                </span>
              )}
            </>
          )
        )}
        {item.saving && <CalendarSync />}
        {item.resizable && (
          <div
            className="sd-scheduler__resize"
            data-resize-handle=""
            aria-hidden="true"
            onPointerDown={(press) => {
              press.stopPropagation();
              session.pressEdge(press, item);
            }}
            // The end of a resize is not a click on the block.
            onClick={(click) => click.stopPropagation()}
          />
        )}
      </div>
    );
  };

  /** Beside the block, over the row: the block hides what is outside it. */
  const resizeLabel = () => {
    const item = resize && row.blocks.find(({ key }) => key === resize.id);
    if (!item) return null;
    const { target } = resize;
    const flip = schedulerFlips(scene, target, track);
    const { insetInlineStart, inlineSize } = boxOf(target);
    return (
      <Label
        flip={flip}
        resize={{
          top: `calc(${item.top}px + var(--sd-scheduler-lane) / 2)`,
          ...(flip
            ? { insetInlineEnd: `calc(100% - ${insetInlineStart} + 6px)` }
            : { insetInlineStart: `calc(${insetInlineStart} + ${inlineSize} + 6px)` }),
        }}
      >
        {schedulerTargetText(formats, target)}
      </Label>
    );
  };

  const heading = () => {
    if (renderResource) return renderResource(row.context);
    const { title, description, avatar, icon } = resource;
    return (
      <>
        {avatar ? (
          <SdAvatar src={avatar} name={title} size={scene.compact ? 24 : 28} />
        ) : (
          icon && (
            <span className="sd-scheduler__resource-icon" aria-hidden="true">
              {glyph(icon)}
            </span>
          )
        )}
        <span className="sd-scheduler__resource-text">
          <span className="sd-scheduler__resource-title" title={title}>
            {title}
          </span>{' '}
          {description && (
            <span className="sd-scheduler__resource-description" title={description}>
              {description}
            </span>
          )}
        </span>
      </>
    );
  };

  const cursorSpan = () => {
    if (byDay) return { start: cursor!.minutes, end: cursor!.minutes + step };
    const column = columns.indexOf(cursor!.day);
    return { start: column, end: column };
  };

  return (
    <div
      className="sd-scheduler__row"
      role="row"
      data-row={row.key}
      data-resource-id={resource.id}
      data-autoid={row.autoId}
      data-drop={proposal ? (proposal.blocked ? 'blocked' : 'ok') : undefined}
      style={{ height: row.height }}
    >
      <div className="sd-scheduler__resource" role="rowheader" id={row.headerId}>
        {heading()}
      </div>
      <div
        className="sd-scheduler__track"
        id={row.trackId}
        role={cells ? 'presentation' : 'gridcell'}
        aria-label={cursor && !cells ? schedulerCursorLabel(scene, row, cursor) : undefined}
        data-track=""
        data-resource-id={resource.id}
        data-create={canCreate || undefined}
        data-blocked={ghost?.blocked || undefined}
        onPointerDown={(press) => session.pressTrack(press, resource.id)}
      >
        {row.shades.map((span) => (
          <div
            key={span.start}
            className="sd-scheduler__off"
            aria-hidden="true"
            style={schedulerFill(scene, span)}
          />
        ))}
        {cells && (
          <div className="sd-scheduler__cells" role="presentation">
            {cells.map((cell) => (
              <div
                key={cell.day}
                className="sd-scheduler__cell"
                role="gridcell"
                id={cell.id}
                aria-label={cell.label}
                data-date={cell.day}
                data-off={cell.context.off || undefined}
                data-today={cell.context.today || undefined}
                data-cursor={cursor?.day === cell.day ? '' : undefined}
                onClick={() => session.activate(row, cell.day)}
              >
                {renderCell?.(cell.context)}
              </div>
            ))}
          </div>
        )}
        {cursor && !cells && (
          <div
            className="sd-scheduler__cursor"
            data-cursor=""
            aria-hidden="true"
            style={schedulerFill(scene, cursorSpan())}
          >
            {byDay && <bdi>{sdCalendarClockText(cursor.minutes)}</bdi>}
          </div>
        )}
        {gray && (
          <div
            className="sd-scheduler__skeleton"
            aria-hidden="true"
            style={{ insetInlineStart: `${gray[0] * 100}%`, inlineSize: `${gray[1] * 100}%` }}
          />
        )}
        {row.blocks.map(block)}
        {resizeLabel()}
        {proposal && (
          <div
            className="sd-scheduler__event sd-scheduler__proposal"
            aria-hidden="true"
            data-color={proposal.color}
            data-tier={proposal.tier}
            data-blocked={proposal.blocked || undefined}
            style={calendarStyle({
              '--sd-calendar-event-color': proposal.customColor,
              ...boxOf(proposal.target),
              top: row.height > 48 ? 6 : 10,
            })}
          >
            <CalendarDot />
            {proposal.tier !== 'sm' && <span className="sd-scheduler__event-title">{proposal.title}</span>}
            <Label flip={proposal.flip}>{proposal.label}</Label>
          </div>
        )}
        {ghost && (
          <div
            className="sd-scheduler__ghost"
            aria-hidden="true"
            data-pending={ghost.pending || undefined}
            data-blocked={ghost.blocked || undefined}
            style={schedulerBox(scene, ghost)}
          >
            <span className="sd-scheduler__event-title">{t('core.component.calendar.new-event')}</span>
            {byDay && (
              <span className="sd-scheduler__event-time">
                {sdCalendarClockText(ghost.start)}–{sdCalendarClockText(ghost.end)}
              </span>
            )}
            {ghost.pending && <CalendarSync />}
          </div>
        )}
      </div>
    </div>
  );
}

/** A row with its events. During a drag only the rows that it is on are drawn again. */
export const SchedulerResource = memo(ResourceRow) as typeof ResourceRow;
