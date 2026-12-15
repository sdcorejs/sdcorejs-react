import { useRef, useState } from 'react';
import { Tooltip } from 'antd';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  WarningOutlined,
  InfoCircleOutlined,
  SyncOutlined,
  FlagOutlined,
  StarOutlined,
  ThunderboltOutlined,
  LockOutlined,
  EyeOutlined,
  EditOutlined,
  TagOutlined,
  TagsOutlined,
  TruckOutlined,
  CreditCardOutlined,
  InboxOutlined,
  UserOutlined,
  TeamOutlined,
  HourglassOutlined,
  PauseCircleOutlined,
  QuestionOutlined,
} from '@ant-design/icons';
import type { Color } from '@sdcorejs/utils/models';
import type { SdBadgeProps } from './badge.model.js';

const priority: Color[] = ['primary', 'secondary', 'success', 'info', 'warning', 'error'];
const icons = new Map(
  Object.entries({
    check_circle: <CheckCircleOutlined />,
    cancel: <CloseCircleOutlined />,
    schedule: <ClockCircleOutlined />,
    error: <ExclamationCircleOutlined />,
    warning: <WarningOutlined />,
    info: <InfoCircleOutlined />,
    sync: <SyncOutlined />,
    flag: <FlagOutlined />,
    star: <StarOutlined />,
    bolt: <ThunderboltOutlined />,
    lock: <LockOutlined />,
    visibility: <EyeOutlined />,
    edit_note: <EditOutlined />,
    label: <TagOutlined />,
    sell: <TagsOutlined />,
    local_shipping: <TruckOutlined />,
    payments: <CreditCardOutlined />,
    inventory_2: <InboxOutlined />,
    person: <UserOutlined />,
    group: <TeamOutlined />,
    task_alt: <CheckCircleOutlined />,
    hourglass_empty: <HourglassOutlined />,
    pause_circle: <PauseCircleOutlined />,
  }),
);
export function BadgeIcon({ icon, fontSet }: Pick<SdBadgeProps, 'icon' | 'fontSet'>) {
  const glyph = icons.get(icon ?? '') ?? <QuestionOutlined />;
  return (
    <span aria-hidden="true" className="sd-badge__icon" data-icon={icon}>
      {fontSet && fontSet !== 'lucide' ? <span className={fontSet}>{icon}</span> : glyph}
    </span>
  );
}

/** A status or count. Only badges with listeners consume activation. */
export function SdBadge(props: SdBadgeProps) {
  const { title, label, icon, fontSet, description, onClick, pulse } = props;
  const type = props.type || 'icon',
    color = priority.find((c) => props[c]) ?? props.color ?? 'secondary';
  const count = (type === 'round' || type === 'solid') && typeof title === 'number' && Number.isFinite(title);
  const overflow = count && typeof title === 'number' && title > 99;
  const text = useRef<HTMLSpanElement>(null);
  const [cut, setCut] = useState(false);
  function measure() {
    const el = text.current;
    setCut(!!el && el.scrollWidth > el.clientWidth);
  }
  const dot = type === 'dot',
    pair = type === 'pair';
  const name =
    (pair ? [label, title] : dot ? [title] : [title, description])
      .map((x) => String(x ?? '').trim())
      .filter(Boolean)
      .join(' ') ||
    props.tooltip?.trim() ||
    (icon || 'fiber_manual_record').replace(/[_-]+/g, ' ').trim();
  const tooltip = props.tooltip?.trim() || (cut || dot ? String(title ?? '') : '');
  const desc = type === 'icon' || type === 'tag' ? description : null;
  return (
    <Tooltip
      title={tooltip ? <span style={{ whiteSpace: 'pre-line' }}>{tooltip}</span> : null}
      trigger={['hover', 'focus']}
    >
      <span
        className="sd-badge"
        data-type={type}
        data-size={props.size || 'sm'}
        data-color={color}
        data-count={count || undefined}
        data-description={!!desc || undefined}
        role={onClick ? 'button' : dot ? 'img' : undefined}
        aria-label={onClick || dot ? name : undefined}
        tabIndex={onClick ? 0 : undefined}
        onFocus={measure}
        onMouseEnter={measure}
        onClick={(e) => {
          if (onClick) {
            e.stopPropagation();
            onClick(e.nativeEvent);
          }
        }}
        onKeyDown={(e) => {
          if (onClick && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            e.stopPropagation();
            onClick(e.nativeEvent);
          }
        }}
      >
        {(dot || (!icon && type === 'icon')) && (
          <span aria-hidden="true" className="sd-badge__dot" data-pulse={pulse} />
        )}
        {!dot && !pair && icon && <BadgeIcon icon={icon} fontSet={fontSet} />}
        {pair && label && <span className="sd-badge__label">{label}</span>}
        {!dot && (
          <span className="sd-badge__copy">
            <span ref={text} aria-hidden={overflow || undefined}>
              {overflow ? '99+' : title}
            </span>
            {overflow && <span className="sd-badge__hidden">{title}</span>}
            {desc && <small>{desc}</small>}
          </span>
        )}
      </span>
    </Tooltip>
  );
}
