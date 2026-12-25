// Adapted from SDCoreJS Angular v19 at 085d4788d (components/kanban/src/kanban.component.html), MIT.
import { memo, useLayoutEffect, useRef, type ReactNode, type SyntheticEvent } from 'react';
import { useSdI18n } from '../../../core/index.js';
import type { ValueChannel } from '../../../services/subscription.js';
import { useObserved } from '../../../services/use-observed.js';
import type { Point } from '../../../core/pointer.js';
import { SdButtonItem } from '../../button/index.js';
import { CardMenu } from '../../button/src/card-menu.js';
import { GlyphCircleAlert, GlyphRefreshCw } from '../../icon/src/lucide.js';
import type { KanbanDrag, KanbanSession, KanbanTarget } from './kanban-session.js';
import type { SdKanbanCard, SdKanbanCardContext, SdKanbanColumn } from './kanban.model.js';

/** One line of the menu of a card. */
export interface KanbanDestination {
  readonly label: string;
  /** `null` when the card can not go there. */
  readonly to: KanbanTarget | null;
}

interface KanbanCardProps<T> {
  session: KanbanSession<T>;
  card: SdKanbanCard<T>;
  column: SdKanbanColumn;
  index: number;
  id: string;
  autoId: string | undefined;
  /** The id of the text about the keys. */
  help: string | undefined;
  disabled: boolean;
  /** The board has a menu for its cards. */
  hasMenu: boolean;
  /** It can go somewhere now. */
  movable: boolean;
  pending: boolean;
  selected: boolean;
  dragged: boolean;
  failure: string | null;
  /** `null` while the menu is closed. */
  menu: readonly KanbanDestination[] | null;
  render: ((context: SdKanbanCardContext<T>) => ReactNode) | undefined;
  renderActions: ((context: SdKanbanCardContext<T>) => ReactNode) | undefined;
}

const stay = (event: SyntheticEvent) => event.stopPropagation();

function Card<T>(props: KanbanCardProps<T>) {
  const { session, card, column, index, id, help, pending, selected, failure, menu, render, renderActions } =
    props;
  const { t } = useSdI18n();
  const context = { card, column, index, pending, selected };
  const token = encodeURIComponent(card.id);
  return (
    <article
      className="sd-kanban__card"
      aria-label={card.title}
      aria-current={selected || undefined}
      data-card-id={token}
      data-autoid={props.autoId}
      data-selected={selected || undefined}
      data-pending={pending || undefined}
      data-failed={failure ? '' : undefined}
      data-movable={props.movable || undefined}
      data-dragged={props.dragged || undefined}
      onPointerDown={(event) => {
        if (props.movable) session.press(event.nativeEvent, card.id, event.currentTarget);
      }}
      // An image or a link would start a drag of the browser.
      onDragStart={(event) => event.preventDefault()}
    >
      <div className="sd-kanban__card-body">
        <button
          type="button"
          className="sd-kanban__card-main"
          data-kanban-card-main=""
          disabled={props.disabled}
          aria-describedby={[help, failure && id + 'failure'].filter(Boolean).join(' ') || undefined}
          onClick={() => session.select(card)}
          onKeyDown={(event) => {
            if (!session.key(event, card.id)) return;
            event.preventDefault();
            event.stopPropagation();
          }}
        >
          {render ? render(context) : <span className="sd-kanban__card-title">{card.title}</span>}
        </button>
      </div>
      {props.hasMenu && (
        <div className="sd-kanban__card-tools" onPointerDown={stay}>
          <CardMenu
            label={t('core.component.kanban.move-menu', { title: card.title })}
            tabbable
            disabled={!props.movable}
            open={!!menu}
            onOpen={() => session.openMenu(card.id)}
            onClose={(focus) => session.closeMenu(focus)}
          >
            {menu?.map(({ label, to }) => (
              <SdButtonItem
                key={label}
                disabled={!to}
                onClick={() => to && void session.move(card.id, to, 'menu')}
              >
                {label}
              </SdButtonItem>
            ))}
          </CardMenu>
        </div>
      )}
      {renderActions && (
        <div className="sd-kanban__card-actions" onPointerDown={stay}>
          {renderActions(context)}
        </div>
      )}
      {pending && (
        <div className="sd-kanban__card-status">
          <GlyphRefreshCw />
          <span>{t('core.component.kanban.saving')}</span>
        </div>
      )}
      {failure && (
        <div className="sd-kanban__card-status" data-error="" onPointerDown={stay}>
          <GlyphCircleAlert />
          <span className="sd-kanban__card-status-text" id={id + 'failure'}>
            {failure}
          </span>
          <button type="button" className="sd-kanban__text-button" onClick={() => session.dismiss(true)}>
            {t('core.common.dismiss')}
          </button>
        </div>
      )}
    </article>
  );
}

/** Draws again only when something on it changed. There can be hundreds of cards on a board. */
export const KanbanCard = memo(Card) as typeof Card;

/** The card at the pointer. */
export function KanbanGhost<T>({
  drag: { width, height, grip },
  pointer,
  context,
  render,
}: {
  drag: KanbanDrag;
  pointer: ValueChannel<Point>;
  context: SdKanbanCardContext<T>;
  render: ((context: SdKanbanCardContext<T>) => ReactNode) | undefined;
}) {
  const host = useRef<HTMLDivElement>(null);
  const { x, y } = useObserved(pointer);
  // Above everything, and with the colors of the board.
  useLayoutEffect(() => host.current?.showPopover?.(), []);
  return (
    <div
      ref={host}
      className="sd-kanban__card sd-kanban__ghost"
      popover="manual"
      aria-hidden="true"
      inert
      style={{ width, minHeight: height, transform: `translate(${x - grip.x}px, ${y - grip.y}px)` }}
    >
      <div className="sd-kanban__card-body">
        {render ? render(context) : <span className="sd-kanban__card-title">{context.card.title}</span>}
      </div>
    </div>
  );
}
