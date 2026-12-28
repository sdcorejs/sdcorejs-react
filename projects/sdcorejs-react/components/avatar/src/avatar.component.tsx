import { useState, useRef, type CSSProperties } from 'react';
import { Tooltip, Popover } from 'antd';
import type { Color } from '@sdcorejs/utils/models';
import { useSdI18n } from '../../../core/index.js';
import { SdBadge } from '../../badge/index.js';
import { OverlayContent } from '../../modal/src/overlay.js';
import { ariaName } from '../../../core/aria-name.js';

export interface SdAvatarGroupItem {
  src: string | null | undefined;
  name?: string | null;
  status?: Color | null;
  statusLabel?: string | null;
  statusPulse?: boolean;
}
export interface SdAvatarProps extends SdAvatarGroupItem {
  size?: number;
  tooltip?: string | null;
}
export interface SdAvatarGroupProps {
  items?: readonly SdAvatarGroupItem[] | null;
  max?: number;
  size?: number;
  /** The name for a screen reader when there is no visible label. */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string | null;
  /** Receiving this callback replaces the built-in dialog. */
  onMoreClick?: (items: SdAvatarGroupItem[]) => void;
}
const image = /^(http|data:image|\/)/;
const colors = [
  '1abc9c',
  '2ecc71',
  '3498db',
  '9b59b6',
  '34495e',
  '16a085',
  '27ae60',
  '2980b9',
  '8e44ad',
  '2c3e50',
  'f1c40f',
  'e67e22',
  'e74c3c',
  '95a5a6',
  'f39c12',
  'd35400',
  'c0392b',
  'bdc3c7',
  '7f8c8d',
];
function tone(text: string) {
  if (!text) return 'var(--sd-avatar-neutral,#bdc3c7)';
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = text.charCodeAt(i) + ((hash << 5) - hash);
  const index = Math.abs(hash) % colors.length;
  return `var(--sd-avatar-color-${index + 1},#${colors[index]})`;
}
function person({ name, src }: SdAvatarGroupItem) {
  return name?.trim() || (image.test(src ?? '') ? '' : (src?.trim() ?? ''));
}
function nameWithStatus(item: SdAvatarGroupItem, separator: string) {
  return [person(item), item.status && item.statusLabel?.trim()].filter(Boolean).join(separator);
}
/** Render an image or deterministic initials. Pair every status with a localized statusLabel. */
export function SdAvatar(props: SdAvatarProps) {
  return <AvatarFace key={props.src} {...props} />;
}
function AvatarFace(props: SdAvatarProps) {
  const { src, size = 32, name, status, statusLabel, statusPulse, tooltip } = props;
  const [failed, setFailed] = useState(false);
  const url = image.test(src ?? '');
  const text = (url && name?.trim()) || src || '';
  const words = text.trim().split(' ').filter(Boolean);
  const initials = text
    ? ((words[0]?.[0] ?? '') + (words.length > 1 ? (words.at(-1)?.[0] ?? '') : '')).toUpperCase()
    : '?';
  const dot = Math.min(20, Math.max(8, size / 4)),
    ring = size >= 64 ? 3 : 2;
  const offset = size * 0.146 - dot / 2 - ring;
  const label = nameWithStatus(props, ', ');
  const style: CSSProperties & { '--sd-avatar-base': string } = {
    width: size,
    height: size,
    fontSize: size / 2.5,
    '--sd-avatar-base': tone(text),
  };
  return (
    <span
      className="sd-avatar"
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={!label || undefined}
      style={style}
    >
      <Tooltip title={tooltip?.trim() || (url && !failed ? name?.trim() : null)}>
        <span className="sd-avatar__face">
          {url && !failed && src ? <img src={src} alt="" onError={() => setFailed(true)} /> : initials}
        </span>
      </Tooltip>
      {status && (
        <span
          className="sd-avatar__status"
          aria-hidden="true"
          style={
            {
              right: offset,
              bottom: offset,
              padding: ring,
              '--sd-badge-dot-size': dot + 'px',
            } as CSSProperties
          }
        >
          <SdBadge type="dot" color={status} title={statusLabel} pulse={statusPulse} />
        </span>
      )}
    </span>
  );
}

/** Overlapping people. One extra person is shown directly to avoid a +1 trigger. */
export function SdAvatarGroup({ items, max = 4, size = 32, onMoreClick, ...names }: SdAvatarGroupProps) {
  const { t } = useSdI18n();
  const all = items ?? [],
    limit = Math.max(0, max);
  const shown = all.length <= limit + 1 ? all : all.slice(0, limit);
  const hidden = all.slice(shown.length);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  if (open && (!hidden.length || onMoreClick)) setOpen(false);
  const title = t('core.component.avatar.more-title', { count: hidden.length });
  const style = {
    width: size,
    height: size,
    marginInlineStart: -Math.round(size * 0.15),
    borderWidth: size >= 64 ? 3 : 2,
  };
  const dialog = open && (
    <div
      className="sd-avatar-group__dialog"
      role="dialog"
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
        if (e.key === 'Tab') {
          const rows = e.currentTarget.querySelectorAll('li');
          if (e.target === rows[e.shiftKey ? 0 : rows.length - 1]) {
            e.preventDefault();
            rows[e.shiftKey ? rows.length - 1 : 0]?.focus();
          }
        }
      }}
    >
      <strong>{title}</strong>
      <ul>
        {hidden.map((item, i) => (
          <li
            key={i}
            tabIndex={0}
            ref={
              i === 0
                ? (node) => {
                    node?.focus();
                  }
                : undefined
            }
          >
            <span aria-hidden="true">
              <SdAvatar {...item} size={28} />
            </span>
            <span>
              {person(item)}
              {item.status && item.statusLabel && <small>{item.statusLabel}</small>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <span
      className="sd-avatar-group"
      role="group"
      aria-label={ariaName(names) || t('core.component.avatar.group-label', { count: all.length })}
    >
      {shown.map((item, i) => (
        <span
          key={i}
          className="sd-avatar-group__item"
          style={{
            ...style,
            marginInlineStart: i ? style.marginInlineStart : 0,
            zIndex: shown.length - i + 1,
          }}
        >
          <SdAvatar {...item} size={size} tooltip={nameWithStatus(item, ' · ')} />
        </span>
      ))}
      {!!hidden.length && (
        <Popover
          trigger="click"
          fresh
          destroyOnHidden
          placement="bottom"
          arrow={false}
          open={open}
          onOpenChange={(next) => {
            if (next && onMoreClick) onMoreClick([...hidden]);
            else setOpen(next);
          }}
          content={<OverlayContent>{dialog}</OverlayContent>}
        >
          <button
            type="button"
            ref={trigger}
            aria-label={t('core.component.avatar.more-label', { count: hidden.length })}
            aria-expanded={open}
            style={{
              ...style,
              marginInlineStart: shown.length ? style.marginInlineStart : 0,
              fontSize: size / 2.5,
            }}
          >
            {'+' + hidden.length}
          </button>
        </Popover>
      )}
    </span>
  );
}
