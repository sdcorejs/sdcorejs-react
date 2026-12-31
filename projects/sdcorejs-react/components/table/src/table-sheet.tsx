// Adapted from SDCoreJS Angular v19 at f10b97102 (components/table/src/components/mobile-sheet), MIT.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { SdModal } from '../../modal/index.js';

interface Visit {
  href: string;
  leaving?: boolean;
}
interface Next {
  run?: () => void;
  late?: boolean;
}
export interface Sheet {
  open: boolean;
  show: () => void;
  /**
   * `then` runs when the sheet is gone from the history, so an address it writes stays. With `late` it also waits for
   * the sheet to slide away, for a dialog that takes the focus.
   */
  hide: (then?: () => void, late?: boolean) => void;
  /** The sheet slid away. */
  closed: () => void;
}

/**
 * A sheet that Back closes: it has an entry of its own in the browser history while it is open. `goBack` takes a step
 * back inside the sheet and answers whether there was one. A table inside a dialog leaves the history alone, because
 * Back closes that dialog.
 */
export function useSheet(owner: RefObject<HTMLElement | null>, goBack?: () => boolean): Sheet {
  const [open, setOpen] = useState(false);
  const visit = useRef<Visit>(undefined);
  const next = useRef<Next>(undefined);
  const step = useRef(goBack);
  useLayoutEffect(() => {
    step.current = goBack;
  }, [goBack]);
  function runNext() {
    const run = next.current?.run;
    next.current = undefined;
    run?.();
  }
  function finish() {
    visit.current = undefined;
    setOpen(false);
    const waiting = next.current;
    if (!waiting?.late) runNext();
    // Nobody tells the end of an animation that never ran, for example with reduced motion.
    else
      setTimeout(() => {
        if (next.current === waiting) runNext();
      }, 500);
  }
  const latest = useRef(finish);
  useLayoutEffect(() => {
    latest.current = finish;
  });
  useEffect(() => {
    if (!open) return;
    const onBack = () => {
      const current = visit.current;
      if (!current) return;
      if (!current.leaving && step.current?.()) window.history.pushState(window.history.state, '');
      else latest.current();
    };
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, [open]);
  useEffect(
    () => () => {
      // The table went away with the sheet open, for example because the phone was turned.
      const current = visit.current;
      visit.current = undefined;
      if (current && !current.leaving && window.location.href === current.href) window.history.back();
    },
    [],
  );
  return {
    open,
    show() {
      if (open) return;
      if (!owner.current?.closest('.ant-modal-root, .ant-drawer')) {
        visit.current = { href: window.location.href };
        window.history.pushState(window.history.state, '');
      }
      setOpen(true);
    },
    hide(run, late) {
      const current = visit.current;
      if (!open || current?.leaving) return;
      next.current = { run, late };
      // Without an entry, or with another address on top of it, there is nothing to go back from.
      if (!current || window.location.href !== current.href) {
        finish();
        return;
      }
      current.leaving = true;
      window.history.back();
      // A router can keep the event to itself.
      setTimeout(() => {
        if (visit.current === current) latest.current();
      }, 300);
    },
    closed: runNext,
  };
}

const far = 80;
/** Drag the head down to close the sheet. */
function useSwipe(close: () => void) {
  const start = useRef<number>(undefined);
  const move = (event: PointerEvent<HTMLElement>, distance: number) => {
    const panel = event.currentTarget.closest<HTMLElement>('.ant-drawer-content-wrapper');
    if (panel) panel.style.translate = distance ? `0 ${distance}px` : '';
  };
  const distance = (event: PointerEvent) => Math.max(0, event.clientY - (start.current ?? event.clientY));
  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.button !== 0 || (event.target as Element).closest('button, a, input')) return;
      start.current = event.clientY;
      event.currentTarget.setPointerCapture?.(event.pointerId);
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      if (start.current !== undefined) move(event, distance(event));
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const dismissed = distance(event) > far;
      start.current = undefined;
      if (dismissed) close();
      else move(event, 0);
    },
    onPointerCancel(event: PointerEvent<HTMLElement>) {
      start.current = undefined;
      move(event, 0);
    },
  };
}

export interface TableSheetProps {
  sheet: Sheet;
  title: string;
  /** It takes the focus when the sheet opens. */
  titleRef?: RefObject<HTMLHeadingElement | null>;
  /** Beside the title. */
  note?: ReactNode;
  /** Escape goes back to the first level. */
  onBack?: () => void;
  /** At the end of the title row. */
  action?: ReactNode;
  footer?: ReactNode;
  autoId?: string;
  children: ReactNode;
}
/** A bottom sheet as high as its content: a handle, a title that stays in view, and the content. */
export function TableSheet({
  sheet,
  title,
  titleRef,
  note,
  onBack,
  action,
  footer,
  autoId,
  children,
}: TableSheetProps) {
  const own = useRef<HTMLHeadingElement>(null);
  const heading = titleRef ?? own;
  const swipe = useSwipe(() => sheet.hide());
  const onKeyDown = onBack
    ? (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        onBack();
      }
    : undefined;
  return (
    <SdModal
      view="bottom-sheet"
      height="fit-content"
      open={sheet.open}
      onOpenChange={(open) => {
        if (!open) sheet.hide();
      }}
      ariaLabel={title}
      hideClose
      disableBackdropClose={false}
      closeOnNavigation={false}
      onClosed={sheet.closed}
      modalClass="sd-table-sheet"
      initialFocusRef={heading}
      autoId={autoId}
      footer={
        footer && (
          <div className="sd-table-sheet__footer" onKeyDown={onKeyDown}>
            {footer}
          </div>
        )
      }
    >
      <div onKeyDown={onKeyDown}>
        <div className="sd-table-sheet__head" {...swipe}>
          <span className="sd-table-sheet__handle" aria-hidden="true" />
          <div className="sd-table-sheet__row">
            <h2 className="sd-table-sheet__title" ref={heading} tabIndex={-1}>
              {title}
            </h2>
            {note && <span className="sd-table-sheet__note">{note}</span>}
            {action && <span className="sd-table-sheet__action">{action}</span>}
          </div>
        </div>
        {children}
      </div>
    </SdModal>
  );
}
