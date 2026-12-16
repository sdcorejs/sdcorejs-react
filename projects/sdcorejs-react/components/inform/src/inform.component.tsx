import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  InfoCircleOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  ExclamationCircleOutlined,
  CloseOutlined,
  BulbOutlined,
} from '@ant-design/icons';
import type { Color, MaterialIconFontSet } from '@sdcorejs/utils/models';
import { useSdI18n } from '../../../core/index.js';

export type SdInformType = 'default' | 'tip';
/** Guidance banner. Children override all default copy and actions. */
export interface SdInformProps extends Partial<Record<Color, boolean>> {
  type?: SdInformType | null;
  color?: Color | null;
  title?: string;
  description?: string;
  icon?: string;
  hideIcon?: boolean;
  iconShape?: 'circle' | 'none' | 'square' | null;
  fontSet?: MaterialIconFontSet | 'lucide' | null;
  closable?: boolean;
  live?: boolean;
  actionLabel?: string;
  lineClamp?: number;
  autoId?: string;
  onSdClosed?: (event: Event) => void;
  onSdAction?: (event: Event) => void;
  action?: ReactNode;
  children?: ReactNode;
}
const colors: Color[] = ['primary', 'secondary', 'info', 'success', 'warning', 'error'];
const icons = new Map(
  Object.entries({
    info: <InfoCircleOutlined />,
    check_circle: <CheckCircleOutlined />,
    warning_amber: <WarningOutlined />,
    report_gmailerrorred: <ExclamationCircleOutlined />,
    lightbulb: <BulbOutlined />,
  }),
);
const defaults = {
  primary: 'info',
  secondary: 'info',
  info: 'info',
  success: 'check_circle',
  warning: 'warning_amber',
  error: 'report_gmailerrorred',
};

/** A dismissible status or non-live tip with optional measured line clamping. */
export function SdInform(props: SdInformProps) {
  const { t } = useSdI18n();
  const [dismissed, close] = useState(false);
  const [expanded, expand] = useState(false);
  const [overflow, setOverflow] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const { title, description, children, actionLabel, action, lineClamp = 0, fontSet } = props;
  const clamped = !dismissed && children == null && !!description && lineClamp > 0 && !expanded;
  useEffect(() => {
    const node = body.current;
    if (!node || !clamped) return;
    const measure = () => setOverflow(node.scrollHeight > node.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [clamped, description, lineClamp]);
  if (dismissed) return null;
  const color = colors.find((c) => props[c]) ?? props.color ?? 'primary';
  const tip = props.type === 'tip';
  const name = props.icon?.trim() || defaults[color];
  const glyph = icons.get(name) ?? <InfoCircleOutlined />;
  const role =
    tip || props.live === false ? 'note' : color === 'error' || color === 'warning' ? 'alert' : 'status';
  return (
    <div
      className="sd-inform"
      role={role}
      data-autoid={props.autoId || undefined}
      data-type={props.type ?? 'default'}
      data-color={color}
    >
      {!props.hideIcon && (
        <span
          aria-hidden="true"
          className="sd-inform__icon"
          data-icon-shape={props.iconShape ?? 'square'}
          data-icon={name}
        >
          {fontSet && fontSet !== 'lucide' ? <span className={fontSet}>{name}</span> : glyph}
        </span>
      )}
      <div className="sd-inform__content">
        {children ?? (
          <>
            {title && <strong>{title}</strong>}
            {description && (
              <div
                ref={body}
                className="sd-inform__body"
                style={
                  clamped
                    ? {
                        display: '-webkit-box',
                        WebkitBoxOrient: 'vertical',
                        WebkitLineClamp: lineClamp,
                        overflow: 'hidden',
                      }
                    : undefined
                }
              >
                {description}
              </div>
            )}
            {description && lineClamp > 0 && (overflow || expanded) && (
              <button
                className="sd-inform__toggle"
                type="button"
                aria-expanded={expanded}
                onClick={() => expand(!expanded)}
              >
                {t(expanded ? 'core.component.inform.show-less' : 'core.component.inform.show-more')}
              </button>
            )}
            {action}
          </>
        )}
      </div>
      {children == null && action == null && actionLabel && (
        <button
          className="sd-inform__action"
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            props.onSdAction?.(e.nativeEvent);
          }}
        >
          {actionLabel}
        </button>
      )}
      {props.closable && (
        <button
          className="sd-inform__close"
          type="button"
          aria-label={t('core.common.close')}
          onClick={(e) => {
            e.stopPropagation();
            close(true);
            props.onSdClosed?.(e.nativeEvent);
          }}
        >
          <CloseOutlined aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
