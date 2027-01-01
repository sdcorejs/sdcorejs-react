import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react';
import { Tooltip } from 'antd';

export type SdTooltipPosition = 'top' | 'bottom' | 'left' | 'right';

export interface SdTooltipProps {
  /** Text or nodes. Without content there is no tooltip. */
  content?: ReactNode;
  /** Defaults to bottom. The other side is used when there is no room. */
  position?: SdTooltipPosition;
  /** Milliseconds before a hovered element shows it. Defaults to 100. Focus shows it at once. */
  delay?: number;
  /** Background. The text is white, so use a dark color. */
  color?: string;
  /** One element. It may contain a control. */
  children?: ReactNode;
}

/** Panels that close with Escape. */
const layers = '[role="dialog"],[role="menu"],[role="listbox"],[popover]';
const leaveMs = 300;
const leaveBubbleMs = 200;
// The page shows one tooltip at a time.
let active: (() => void) | undefined;

interface AnchorProps {
  ref?: Ref<{ nativeElement: Element | null }>;
  children?: ReactNode;
  'aria-describedby'?: string;
  onEnter: () => void;
  onLeave: () => void;
  onFocusIn: () => void;
  onFocusOut: () => void;
}

/** Follows the pointer and the focus without a box of its own. The bubble points at the child. */
function Anchor({ ref, children, onEnter, onLeave, onFocusIn, onFocusOut, ...rest }: AnchorProps) {
  const host = useRef<HTMLSpanElement>(null);
  useImperativeHandle(ref, () => ({
    get nativeElement() {
      return host.current?.firstElementChild ?? host.current;
    },
  }));
  const id = rest['aria-describedby'];
  useEffect(() => {
    const child = host.current?.firstElementChild;
    const target =
      child && !child.matches('a[href],button,input,select,textarea,[tabindex]')
        ? (child.querySelector('a[href],button,input,select,textarea,[tabindex]') ?? child)
        : child;
    if (!id || !target) return;
    // The element keeps descriptions of its own.
    const others = () =>
      (target.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((item) => item && item !== id);
    target.setAttribute('aria-describedby', [...others(), id].join(' '));
    return () => {
      const left = others().join(' ');
      if (left) target.setAttribute('aria-describedby', left);
      else target.removeAttribute('aria-describedby');
    };
  }, [id]);
  return (
    <span
      ref={host}
      className="sd-tooltip-host"
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      onFocus={onFocusIn}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) onFocusOut();
      }}
    >
      {children}
    </span>
  );
}

/** Describe an element while it is hovered or focused. Escape closes the description first. */
export function SdTooltip({ content, position = 'bottom', delay = 100, color, children }: SdTooltipProps) {
  const filled = content !== null && content !== undefined && content !== '' && typeof content !== 'boolean';
  const [wanted, want] = useState(false);
  const [had, keep] = useState(filled);
  // Content that goes away closes the bubble. Content that arrives late opens it while it is wanted.
  if (had !== filled) {
    keep(filled);
    if (!filled) want(false);
  }
  const open = wanted && filled;
  const anchor = useRef<{ nativeElement: Element | null }>(null);
  const hovered = useRef(false);
  const focused = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [close] = useState(() => () => {
    clearTimeout(timer.current);
    want(false);
  });
  const later = (next: boolean, ms: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => want(next), ms);
  };
  const activate = () => {
    if (active !== close) active?.();
    active = close;
  };
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (active === close) active = undefined;
    },
    [close],
  );
  useEffect(() => {
    if (!open) return;
    const pressed = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      close();
      const layer = event.target instanceof Element && event.target.closest(layers);
      // A panel that the user works in closes with this press when the bubble belongs to something behind it.
      if (layer && anchor.current?.nativeElement && !layer.contains(anchor.current.nativeElement)) return;
      // The dialog behind the bubble closes with the next press.
      event.stopPropagation();
    };
    document.addEventListener('keydown', pressed, true);
    return () => document.removeEventListener('keydown', pressed, true);
  }, [open, close]);
  return (
    <Tooltip
      open={open}
      trigger={[]}
      placement={position}
      color={color}
      title={
        filled && (
          <div
            className="sd-tooltip"
            onMouseEnter={() => clearTimeout(timer.current)}
            onMouseLeave={() => {
              if (!focused.current) later(false, leaveBubbleMs);
            }}
          >
            {content}
          </div>
        )
      }
    >
      <Anchor
        ref={anchor}
        onEnter={() => {
          hovered.current = true;
          activate();
          later(true, delay);
        }}
        onLeave={() => {
          hovered.current = false;
          clearTimeout(timer.current);
          if (!focused.current) later(false, leaveMs);
        }}
        onFocusIn={() => {
          focused.current = true;
          activate();
          clearTimeout(timer.current);
          want(true);
        }}
        onFocusOut={() => {
          focused.current = false;
          if (!hovered.current) close();
        }}
      >
        {children}
      </Anchor>
    </Tooltip>
  );
}
