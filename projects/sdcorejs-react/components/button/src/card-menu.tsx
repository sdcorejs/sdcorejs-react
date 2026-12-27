import { useCallback, useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { SdTooltip } from '../../../directives/index.js';
import { GlyphEllipsis } from '../../icon/src/lucide.js';
import { ActionPanel } from './button-actions.js';

interface CardMenuProps {
  /** The name of the button. */
  label: string;
  /** The id of the text that says which card it is for. */
  describedBy?: string;
  autoId?: string;
  /** The tooltip. The name by default. */
  tooltip?: string;
  disabled: boolean;
  /** Tab stops at it. */
  tabbable?: boolean;
  open: boolean;
  /** Closing says whether the focus goes back to the card. */
  onOpen: () => void;
  onClose: (focus: boolean) => void;
  /** `SdButtonItem`s. When all of them were disabled, the first one that is not gets the focus. */
  children: ReactNode;
}

const nothing = () => undefined;

/**
 * The "⋯" of a card. In a list where the arrow keys go from card to card Tab leaves it out, and the card opens it with
 * the menu key.
 */
export function CardMenu({
  label,
  describedBy,
  autoId,
  tooltip = label,
  tabbable = false,
  disabled,
  open,
  onOpen,
  onClose,
  children,
}: CardMenuProps) {
  const id = useId();
  const owner = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useLayoutEffect(() => {
    close.current = onClose;
  });
  const dismiss = useCallback((restore = false) => close.current(restore), []);
  return (
    <span className="sd-card-menu" ref={owner}>
      <SdTooltip content={open ? null : tooltip}>
        <button
          type="button"
          className="sd-card-menu__button"
          id={id + 'button'}
          tabIndex={tabbable ? 0 : -1}
          disabled={disabled}
          aria-label={label}
          aria-describedby={describedBy}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? id + 'menu' : undefined}
          data-autoid={autoId}
          onClick={() => (open ? onClose(true) : onOpen())}
        >
          <GlyphEllipsis />
        </button>
      </SdTooltip>
      {open && (
        <ActionPanel
          id={id + 'menu'}
          labelledBy={id + 'button'}
          owner={owner}
          panel={panel}
          initialFocus="first"
          dismiss={dismiss}
          cancelClose={nothing}
          scheduleClose={nothing}
          retain={nothing}
        >
          {children}
        </ActionPanel>
      )}
    </span>
  );
}
