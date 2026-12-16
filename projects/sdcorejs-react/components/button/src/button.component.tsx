import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Button, Tooltip } from 'antd';
import { DownOutlined, LoadingOutlined } from '@ant-design/icons';
import { useSdConfiguration } from '../../../core/index.js';
import { ActionPanel, focusItem, splitChildren } from './button-actions.js';
import { colors, flag, icon, indicatorText, sizes, variants } from './button-adapter.js';
import type { SdButtonProps, SdButtonType } from './button.types.js';

interface MenuState {
  variant: SdButtonType;
  initialFocus: 'first' | 'last' | 'hover';
  hover: boolean;
}

/** An SD command with leading-only activation, optional status and declarative menu actions. */
export function SdButton(props: SdButtonProps) {
  const { autoId, title, tooltip, prefixIcon, suffixIcon, fontSet, indicatorLabel } = props;
  const type = props.type || 'light';
  const color = props.color || 'secondary';
  const size = props.size || 'sm';
  const { theme, tokens } = useSdConfiguration();
  const darkSolid =
    theme === 'dark' && type === 'fill' && color === 'primary' && !tokens.primary && !tokens.primaryContrast;
  const disabled = flag(props.disabled);
  const loading = flag(props.loading);
  const block = flag(props.block);
  const hover = flag(props.openOnHover);
  const { label, entries, hasActions } = splitChildren(props.children);
  const prefix = icon(prefixIcon, fontSet);
  const suffix = icon(suffixIcon, fontSet);
  const iconOnly = !!(prefix || suffix) && !title && !label.length;
  const square = iconOnly && !(prefix && suffix);
  const name = hasActions ? title || tooltip || undefined : iconOnly ? tooltip || undefined : undefined;
  const indicator = indicatorText(props.indicator, props.indicatorMax);
  const indicatorId = useId();
  const menuId = useId();
  const triggerId = useId();
  const description = indicator !== null && indicatorLabel ? indicatorId : undefined;
  const last = useRef(-Infinity);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const actionable = hasActions && !disabled && !loading;
  if (menu && (!actionable || menu.variant !== type || (menu.hover && !hover))) setMenu(null);

  const cancelClose = useCallback(() => clearTimeout(timer.current), []);
  useEffect(() => cancelClose, [menu, cancelClose]);
  const dismiss = useCallback(
    (restore = false) => {
      cancelClose();
      setMenu(null);
      if (restore) trigger.current?.focus();
    },
    [cancelClose],
  );
  function scheduleClose() {
    cancelClose();
    if (menu?.hover) timer.current = setTimeout(dismiss, 150);
  }
  function retain() {
    cancelClose();
    if (menu?.hover) setMenu({ ...menu, hover: false });
  }

  const button = (
    <Button
      ref={trigger}
      id={hasActions ? triggerId : undefined}
      variant={variants[type]}
      color={darkSolid ? 'blue' : colors[color]}
      size={sizes[size]}
      autoInsertSpace={false}
      icon={!iconOnly && !loading ? prefix : undefined}
      disabled={disabled}
      block={block}
      htmlType={hasActions ? 'button' : props.htmlType || 'button'}
      className={darkSolid ? 'sd-button__trigger sd-button__trigger--dark-solid' : 'sd-button__trigger'}
      data-autoid={autoId ? `components-button-${autoId}` : undefined}
      data-type={type}
      data-color={color}
      data-size={size}
      data-disabled={String(disabled)}
      data-loading={String(loading)}
      data-square={String(square)}
      aria-label={name}
      aria-busy={loading || undefined}
      aria-disabled={disabled || loading || undefined}
      aria-describedby={description}
      aria-haspopup={hasActions ? 'menu' : undefined}
      aria-expanded={hasActions ? !!menu : undefined}
      aria-controls={menu ? menuId : undefined}
      onPointerEnter={(event) => {
        if (!actionable || !hover || event.pointerType !== 'mouse') return;
        cancelClose();
        if (!menu) setMenu({ variant: type, initialFocus: 'hover', hover: true });
      }}
      onPointerLeave={scheduleClose}
      onKeyDown={(event) => {
        if (!actionable) return;
        if (menu && (event.key === 'Tab' || event.key === 'Escape')) {
          dismiss(true);
          if (event.key === 'Escape') event.preventDefault();
        } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          const end = event.key === 'ArrowUp';
          event.preventDefault();
          if (panel.current) focusItem(panel.current, end ? -1 : 0);
          else setMenu({ variant: type, initialFocus: end ? 'last' : 'first', hover: false });
        } else return;
        event.stopPropagation();
      }}
      onClick={(event) => {
        event.stopPropagation();
        if (hasActions) {
          event.preventDefault();
          if (menu) dismiss(true);
          else setMenu({ variant: type, initialFocus: 'first', hover: false });
          return;
        }
        const now = performance.now();
        if (now - last.current < 300) return;
        last.current = now;
        props.onClick?.(event.nativeEvent);
      }}
    >
      <span className="sd-button__content">
        {loading ? <LoadingOutlined className="sd-button__spinner" aria-hidden="true" /> : iconOnly && prefix}
        {(title || label.length > 0) && <span className="sd-button__label">{title || label}</span>}
        {!loading && suffix}
        {hasActions && !iconOnly && !suffix && (
          <DownOutlined className="sd-button__chevron" aria-hidden="true" />
        )}
      </span>
    </Button>
  );

  return (
    <span
      className={['sd-button', disabled && 'sd-disabled', loading && 'sd-loading', block && 'sd-block']
        .filter(Boolean)
        .join(' ')}
      data-size={size}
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
          placement={iconOnly && hasActions ? 'bottom' : 'top'}
          trigger={['hover', 'focus']}
          open={menu ? false : undefined}
        >
          {button}
        </Tooltip>
      ) : (
        button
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
      {description && (
        <span id={description} hidden>
          {indicatorLabel}
        </span>
      )}
      {menu && (
        <ActionPanel
          trigger={trigger}
          panel={panel}
          labelledBy={triggerId}
          id={menuId}
          initialFocus={menu.initialFocus}
          dismiss={dismiss}
          scheduleClose={scheduleClose}
          cancelClose={cancelClose}
          retain={retain}
        >
          {entries}
        </ActionPanel>
      )}
    </span>
  );
}
