import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Button, Tooltip } from 'antd';
import { useSdI18n } from '../../../core/index.js';
import { useMedia } from '../../../core/media.js';
import { textOf } from '../../../core/text-of.js';
import { useAppLink } from '../../../directives/src/app-link.js';
import { GlyphChevronDown, GlyphLoading } from '../../icon/src/lucide.js';
import { ActionPanel, focusItem, splitChildren } from './button-actions.js';
import { colors, flag, icon, indicatorText, sizes, variants } from './button-adapter.js';
import type { SdButtonProps, SdButtonType } from './button.types.js';
import { ariaName } from '../../../core/aria-name.js';

interface MenuState {
  variant: SdButtonType;
  initialFocus: 'first' | 'last' | 'hover';
  /** Opened by the mouse. It closes when the mouse leaves. */
  hover: boolean;
  split: boolean;
}
/** Passing over a button, or pressing it at once, does not open the menu of its command. */
const openMs = 200;
/** Enough to cross the gap between the button and its menu. */
const closeMs = 150;

/**
 * An SD command with leading-only activation, optional status and declarative menu actions. With `link` it is a real link.
 * With actions and `onClick` or `link`, a separate arrow opens the menu.
 */
export function SdButton(props: SdButtonProps) {
  const { autoId, title, tooltip, prefixIcon, suffixIcon, fontSet, indicatorLabel } = props;
  const type = props.type || 'light';
  const color = props.color || 'secondary';
  const size = props.size || 'md';
  const disabled = flag(props.disabled);
  const loading = flag(props.loading);
  const block = flag(props.block);
  const { t } = useSdI18n();
  const { label, entries, hasActions } = splitChildren(props.children);
  const touch = useMedia(hasActions && '(hover: none)');
  const prefix = icon(prefixIcon, fontSet);
  const suffix = icon(suffixIcon, fontSet);
  const iconOnly = !!(prefix || suffix) && !title && !label.length;
  const square = iconOnly && !(prefix && suffix);
  const { link, queryParams, target } = props;
  const { href, open: follow } = useAppLink({ link, queryParams, target });
  const isLink = href !== undefined;
  const inert = disabled || loading;
  const menuOnly = hasActions && !props.onClick && !isLink;
  // Without a hovering pointer, the command would hide its menu.
  const split = hasActions && !menuOnly && (touch || !flag(props.openOnHover));
  const hover = hasActions && !split && flag(props.openOnHover);
  const opens = hasActions && !split;
  const name =
    ariaName(props) ||
    (menuOnly ? title || tooltip || undefined : iconOnly ? tooltip || undefined : undefined);
  const indicator = indicatorText(props.indicator, props.indicatorMax);
  const indicatorId = useId();
  const menuId = useId();
  const triggerId = useId();
  const hintId = useId();
  const described = indicator !== null && !!indicatorLabel;
  const description = [described && indicatorId, opens && hintId].filter(Boolean).join(' ') || undefined;
  const last = useRef(-Infinity);
  const host = useRef<HTMLSpanElement>(null);
  // Ant Design writes the attribute of a link itself and knows only `disabled`.
  useLayoutEffect(() => {
    if (isLink) host.current?.querySelector('a')?.setAttribute('aria-disabled', String(inert));
  }, [isLink, inert, disabled]);
  const opener = useRef<HTMLElement>(null);
  const inside = useRef(false);
  /** The command ran while the mouse was on it. The menu waits until the mouse comes back. */
  const paused = useRef(false);
  const panel = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const actionable = hasActions && !disabled && !loading;
  if (menu && (!actionable || menu.variant !== type || menu.split !== split || (menu.hover && !hover)))
    setMenu(null);

  const cancel = useCallback(() => clearTimeout(timer.current), []);
  useEffect(() => cancel, [menu, cancel]);
  const dismiss = useCallback(
    (restore = false) => {
      cancel();
      setMenu(null);
      if (restore) opener.current?.focus();
    },
    [cancel],
  );
  function scheduleClose() {
    cancel();
    if (menu?.hover) timer.current = setTimeout(dismiss, closeMs);
  }
  function retain() {
    cancel();
    if (menu?.hover) setMenu({ ...menu, hover: false });
  }
  function open(button: HTMLElement, initialFocus: MenuState['initialFocus']) {
    cancel();
    if (menu && panel.current) {
      retain();
      focusItem(panel.current, initialFocus === 'last' ? -1 : 0);
      return;
    }
    opener.current = button;
    setMenu({ variant: type, initialFocus, hover: initialFocus === 'hover', split });
  }
  function toggle(button: HTMLElement) {
    if (!actionable) return;
    // The first press on a menu that follows the mouse keeps it open.
    if (menu && !menu.hover) dismiss(true);
    else open(button, 'first');
  }
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (!actionable) return;
    if (menu && (event.key === 'Tab' || event.key === 'Escape')) {
      dismiss(true);
      if (event.key === 'Escape') event.preventDefault();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      open(event.currentTarget, event.key === 'ArrowUp' ? 'last' : 'first');
    } else return;
    event.stopPropagation();
  }
  const look = {
    variant: variants[type],
    color: colors[color],
    size: sizes[size],
    disabled,
    'data-type': type,
    'data-color': color,
    'data-size': size,
    'data-disabled': String(disabled),
    'data-loading': String(loading),
    'aria-disabled': inert || undefined,
  } as const;
  /**
   * A disabled or loading link has no address, so that nothing opens it, not even the middle mouse button. Ant Design
   * makes a link of every `href` but undefined.
   */
  const anchor = isLink && {
    href: inert ? (null as unknown as undefined) : href,
    target: target ?? undefined,
    role: inert ? 'link' : undefined,
  };
  const popup = {
    'aria-haspopup': 'menu',
    'aria-expanded': !!menu,
    'aria-controls': menu ? menuId : undefined,
  } as const;

  const button = (
    <Button
      {...look}
      {...(opens && popup)}
      {...anchor}
      id={hasActions ? triggerId : undefined}
      autoInsertSpace={false}
      icon={!iconOnly && !loading ? prefix : undefined}
      block={block}
      htmlType={menuOnly ? 'button' : props.htmlType || 'button'}
      className="sd-button__trigger"
      data-autoid={autoId ? `components-button-${autoId}` : undefined}
      data-square={String(square)}
      aria-label={name}
      aria-busy={loading || undefined}
      aria-describedby={description}
      onPointerEnter={(event) => {
        inside.current = true;
        if (!actionable || !hover || event.pointerType !== 'mouse' || paused.current) return;
        cancel();
        if (menu) return;
        const button = event.currentTarget;
        if (menuOnly) open(button, 'hover');
        else timer.current = setTimeout(() => open(button, 'hover'), openMs);
      }}
      onPointerLeave={() => {
        inside.current = false;
        paused.current = false;
        scheduleClose();
      }}
      onKeyDown={onKeyDown}
      onClick={(event) => {
        event.stopPropagation();
        if (menuOnly) {
          event.preventDefault();
          toggle(event.currentTarget);
          return;
        }
        paused.current = inside.current;
        if (hasActions) dismiss();
        const now = performance.now();
        if (now - last.current < 300) {
          // The second click of a double click does not open the screen a second time.
          if (isLink) event.preventDefault();
          return;
        }
        last.current = now;
        props.onClick?.(event.nativeEvent);
        follow(event);
      }}
    >
      <span className="sd-button__content">
        {loading ? <GlyphLoading className="sd-button__spinner" aria-hidden="true" /> : iconOnly && prefix}
        {(title || label.length > 0) && <span className="sd-button__label">{title || label}</span>}
        {!loading && suffix}
        {menuOnly && !iconOnly && !suffix && (
          <GlyphChevronDown className="sd-button__chevron" aria-hidden="true" />
        )}
      </span>
    </Button>
  );

  const caption = ariaName(props) || title || textOf(label).trim() || tooltip;
  return (
    <span
      ref={host}
      className={['sd-button', disabled && 'sd-disabled', loading && 'sd-loading', block && 'sd-block']
        .filter(Boolean)
        .join(' ')}
      data-size={size}
      data-split={split || undefined}
      style={{ width: block ? '100%' : props.width || undefined }}
      onClickCapture={(event) => {
        if (!disabled && !loading) return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {tooltip ? (
        <Tooltip
          title={tooltip}
          placement={hasActions ? 'bottom' : 'top'}
          trigger={['hover', 'focus']}
          open={menu ? false : undefined}
        >
          {button}
        </Tooltip>
      ) : (
        button
      )}
      {split && (
        <Button
          {...look}
          {...popup}
          htmlType="button"
          className="sd-button__trigger sd-button__arrow"
          data-autoid={autoId ? `components-button-${autoId}-menu` : undefined}
          data-square="true"
          aria-label={
            caption ? t('core.component.button.menu-of', { label: caption }) : t('core.component.button.menu')
          }
          onKeyDown={onKeyDown}
          onClick={(event) => {
            event.stopPropagation();
            toggle(event.currentTarget);
          }}
        >
          <GlyphChevronDown aria-hidden="true" />
        </Button>
      )}
      {indicator !== null && (
        <span
          className={`sd-button__indicator sd-button__indicator--${indicator ? 'count' : 'dot'}`}
          aria-hidden="true"
          data-color={props.indicatorColor || 'error'}
          data-size={size}
        >
          {indicator}
        </span>
      )}
      {described && (
        <span id={indicatorId} hidden>
          {indicatorLabel}
        </span>
      )}
      {opens && (
        <span id={hintId} hidden>
          {t('core.component.button.menu-hint')}
        </span>
      )}
      {menu && (
        <ActionPanel
          owner={host}
          panel={panel}
          labelledBy={triggerId}
          id={menuId}
          initialFocus={menu.initialFocus}
          dismiss={dismiss}
          scheduleClose={scheduleClose}
          cancelClose={cancel}
          retain={retain}
        >
          {entries}
        </ActionPanel>
      )}
    </span>
  );
}
