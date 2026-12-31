import { GlyphSquare, GlyphSquareCheck } from '../../icon/src/lucide.js';
import { Tooltip } from 'antd';
import {
  Children,
  Fragment,
  createContext,
  isValidElement,
  useContext,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { flushSync } from 'react-dom';
import { useAppLink } from '../../../directives/src/app-link.js';
import { flag, icon } from './button-adapter.js';
import type { SdButtonItemDividerProps, SdButtonItemProps } from './button.types.js';

const DismissMenu = createContext<(() => void) | null>(null);

/** Declare a command or a controlled toggle as a direct child of SdButton. */
export function SdButtonItem(props: SdButtonItemProps) {
  const dismiss = useContext(DismissMenu);
  const { checked, children, color, prefixIcon, suffixIcon, fontSet, tooltip, autoId, onClick } = props;
  const { link, queryParams, target } = props;
  const { href, open } = useAppLink(checked == null ? { link, queryParams, target } : {});
  if (!dismiss) return null;
  const disabled = flag(props.disabled);
  const shared = {
    className: 'sd-button__action',
    role: checked == null ? 'menuitem' : 'menuitemcheckbox',
    'aria-disabled': disabled,
    tabIndex: -1,
    'data-autoid': autoId,
    'data-color': color,
    onClick(event: MouseEvent<HTMLElement>) {
      event.stopPropagation();
      if (disabled) return;
      // A command may open a modal synchronously. Remove this surface before it runs.
      if (checked == null) flushSync(dismiss);
      else event.currentTarget.focus();
      onClick?.(event.nativeEvent);
      open(event);
    },
  } as const;
  const content = (
    <>
      {checked != null && (
        <span className="sd-button__check" aria-hidden="true">
          {checked ? <GlyphSquareCheck /> : <GlyphSquare />}
        </span>
      )}
      {icon(prefixIcon, fontSet)}
      <span className="sd-button__action-label">{children}</span>
      {icon(suffixIcon, fontSet)}
    </>
  );
  const item =
    href === undefined ? (
      <button {...shared} type="button" disabled={disabled} aria-checked={checked ?? undefined}>
        {content}
      </button>
    ) : (
      // Without its address nothing opens a disabled link, not even the middle mouse button.
      <a {...shared} href={disabled ? undefined : href} target={target ?? undefined}>
        {content}
      </a>
    );
  return tooltip ? (
    <Tooltip title={tooltip} placement="top" trigger={['hover', 'focus']}>
      {item}
    </Tooltip>
  ) : (
    item
  );
}

/** Separate groups of commands. A divider alone does not enable an action menu. */
export function SdButtonItemDivider({ title }: SdButtonItemDividerProps) {
  const dismiss = useContext(DismissMenu);
  if (!dismiss) return null;
  return (
    <>
      <div role="separator" className="sd-button__divider" />
      {title && <div className="sd-button__heading">{title}</div>}
    </>
  );
}

export function splitChildren(children: ReactNode): {
  label: ReactNode[];
  entries: ReactNode[];
  hasActions: boolean;
} {
  const label: ReactNode[] = [];
  const entries: ReactNode[] = [];
  let hasActions = false;
  for (const child of Children.toArray(children)) {
    if (isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment) {
      const nested = splitChildren(child.props.children);
      hasActions ||= nested.hasActions;
      if (nested.label.length) label.push(<Fragment key={child.key}>{nested.label}</Fragment>);
      if (nested.entries.length) entries.push(<Fragment key={child.key}>{nested.entries}</Fragment>);
    } else if (isValidElement(child) && (child.type === SdButtonItem || child.type === SdButtonItemDivider)) {
      hasActions ||= child.type === SdButtonItem;
      entries.push(child);
    } else if (typeof child !== 'string' || child.trim()) {
      label.push(child);
    }
  }
  return { label, entries, hasActions };
}

export function focusItem(panel: HTMLElement, index: number) {
  const items = enabledItems(panel);
  const item = items[(items.length + index) % items.length];
  (item ?? panel).focus();
}

function enabledItems(panel: HTMLElement) {
  return Array.from(panel.querySelectorAll<HTMLElement>('.sd-button__action:not([aria-disabled="true"])'));
}

function positionPanel(owner: HTMLElement, panel: HTMLElement) {
  const rect = owner.getBoundingClientRect();
  const { width, height } = panel.getBoundingClientRect();
  // Share the start edge of the button, also when its arrow opened the menu. Near the far viewport edge, share its end edge instead.
  const start = rect.left + width <= window.innerWidth - 8;
  const x = start ? rect.left : rect.right - width;
  const y = rect.bottom + 4;
  const top = y + height > window.innerHeight - 8 ? rect.top - height - 4 : y;
  panel.style.left = `${Math.max(8, Math.min(x, window.innerWidth - width - 8))}px`;
  panel.style.top = `${Math.max(8, Math.min(top, window.innerHeight - height - 8))}px`;
}

interface ActionPanelProps {
  id: string;
  labelledBy: string;
  /** The whole button. A press on either of its parts is not a press outside. */
  owner: RefObject<HTMLElement | null>;
  panel: RefObject<HTMLDivElement | null>;
  initialFocus: 'first' | 'last' | 'hover';
  dismiss: (restore?: boolean) => void;
  cancelClose: () => void;
  scheduleClose: () => void;
  retain: () => void;
  children: ReactNode;
}

export function ActionPanel({
  id,
  labelledBy,
  owner,
  panel,
  initialFocus,
  dismiss,
  cancelClose,
  scheduleClose,
  retain,
  children,
}: ActionPanelProps) {
  const focused = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const button = owner.current;
    const menu = panel.current;
    if (!menu || !button) return;
    // Top-layer placement preserves the owner's theme and avoids overflow clipping.
    menu.showPopover?.();
    const position = () => positionPanel(button, menu);
    const outside = (event: Event) => {
      if (event.target instanceof Node && !button.contains(event.target) && !menu.contains(event.target))
        dismiss();
    };
    position();
    if (initialFocus !== 'hover') focusItem(menu, initialFocus === 'last' ? -1 : 0);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(position) : null;
    observer?.observe(menu);
    observer?.observe(button);
    window.addEventListener('resize', position);
    document.addEventListener('scroll', position, true);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('click', outside, true);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', position);
      document.removeEventListener('scroll', position, true);
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('click', outside, true);
      menu.hidePopover?.();
    };
  }, [owner, panel, initialFocus, dismiss]);

  useLayoutEffect(() => {
    const previous = focused.current;
    const menu = panel.current;
    if (!menu || !previous) return;
    // The menu itself has the focus as long as nothing in it can be chosen.
    const waited = previous === menu && document.activeElement === menu;
    if (waited || !previous.isConnected || previous.matches('[aria-disabled="true"]')) focusItem(menu, 0);
  });

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const menu = event.currentTarget;
    const index = enabledItems(menu).findIndex((node) => node === event.target);
    switch (event.key) {
      case 'ArrowDown':
        focusItem(menu, index + 1);
        break;
      case 'ArrowUp':
        focusItem(menu, index < 0 ? -1 : index - 1);
        break;
      case 'Home':
        focusItem(menu, 0);
        break;
      case 'End':
        focusItem(menu, -1);
        break;
      case ' ':
        // Space activates every menu item. A button does that by itself, and for a link the browser scrolls the page.
        if (!(event.target instanceof HTMLAnchorElement)) return;
        event.target.click();
        break;
      case 'Escape':
      case 'Tab':
        dismiss(true);
        break;
      default:
        return;
    }
    if (event.key !== 'Tab') event.preventDefault();
    event.stopPropagation();
  }

  return (
    <div
      id={id}
      className="sd-button__menu"
      ref={panel}
      role="menu"
      aria-labelledby={labelledBy}
      popover={
        typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype ? 'manual' : undefined
      }
      tabIndex={-1}
      onKeyDown={navigate}
      onPointerEnter={cancelClose}
      onPointerLeave={scheduleClose}
      onFocus={(event) => {
        focused.current = event.target;
        retain();
      }}
    >
      <DismissMenu.Provider value={() => dismiss(true)}>{children}</DismissMenu.Provider>
    </div>
  );
}
