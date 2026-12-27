import {
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  useId,
  type MouseEvent as MouseActivation,
} from 'react';
import { Skeleton } from 'antd';
import {
  GlyphArrowDown,
  GlyphArrowUp,
  GlyphChartColumn,
  GlyphCheck,
  GlyphCircleArrowRight,
  GlyphCircleCheck,
  GlyphFile,
  GlyphFileImage,
  GlyphFileSpreadsheet,
  GlyphFileText,
  GlyphFileType,
  GlyphLayoutGrid,
  GlyphSettings,
  GlyphUser,
  GlyphUsers,
} from '../../icon/src/lucide.js';
import { useSdI18n } from '../../../core/index.js';
import { useCreateHref, useNavigate } from '../../../core/navigation.js';
import { plainClick } from '../../../directives/src/href.js';
import { SdBadge, type SdBadgeData } from '../../badge/index.js';
import { SdAvatar } from '../../avatar/index.js';
import { GroupContext, SD_CARD_CONFIGURATION, SD_CARD_LAYOUT } from './card-group.component.js';
import type { SdCardProps, SdCardContent } from './card.model.js';
import { cardHref, fileInfo, statValue } from './card.format.js';

const files = {
  pdf: GlyphFileText,
  sheet: GlyphFileSpreadsheet,
  doc: GlyphFileType,
  image: GlyphFileImage,
  other: GlyphFile,
};
const icons = new Map(
  Object.entries({
    settings: GlyphSettings,
    group: GlyphUsers,
    people: GlyphUsers,
    person: GlyphUser,
    analytics: GlyphChartColumn,
    arrow_forward: GlyphCircleArrowRight,
  }),
);
function icon(name?: string) {
  if (!name) return null;
  const Glyph = icons.get(name) ?? GlyphLayoutGrid;
  return (
    <span className="sd-card__icon" aria-hidden="true" data-icon={name}>
      <Glyph />
    </span>
  );
}
function badge(data?: SdBadgeData) {
  return data && <SdBadge {...data} type={data.type ?? 'round'} />;
}
function join(...parts: (string | number | null | undefined)[]) {
  return parts.filter((x) => String(x ?? '').trim()).join(', ');
}

function useContent(
  content: SdCardContent | undefined,
  sm: boolean,
  selected: boolean,
  radio: boolean,
  unavailable: boolean,
) {
  const { locale, t } = useSdI18n();
  const config = useContext(SD_CARD_CONFIGURATION);
  if (!content) return {};
  switch (content.layout) {
    case 'option': {
      const { title, description, icon: name, badge: data } = content.data;
      return {
        body: (
          <div className="sd-card__row">
            {icon(name)}
            <div>
              <strong>{title}</strong> {badge(data)}
              <small>{description}</small>
            </div>
            <span
              className="sd-card__mark"
              data-mark={radio ? 'radio' : 'checkbox'}
              data-selected={selected}
              aria-hidden="true"
            >
              {selected && !radio && <GlyphCheck />}
            </span>
          </div>
        ),
      };
    }
    case 'shortcut':
      return {
        body: (
          <div>
            {icon(content.data.icon)} <strong>{content.data.label}</strong>
            {!sm && <small>{content.data.description}</small>}
          </div>
        ),
      };
    case 'entity': {
      const { title, subtitle, badge: data, avatar, meta } = content.data;
      return {
        label: join(title, subtitle, [data?.label, data?.title].filter((v) => v != null).join(' ')),
        body: (
          <>
            <div className="sd-card__row">
              {avatar && (
                <span aria-hidden="true">
                  {avatar.icon ? (
                    icon(avatar.icon)
                  ) : (
                    <SdAvatar size={sm ? 24 : 36} name={avatar.text} src={avatar.src ?? avatar.text} />
                  )}
                </span>
              )}
              <div>
                <strong>{title}</strong>
                <small>{subtitle}</small>
              </div>
              {sm ? selected && <GlyphCircleCheck aria-hidden="true" /> : badge(data)}
            </div>
            {!sm && !!meta?.length && (
              <dl>
                {meta.slice(0, 3).map((item, i) => (
                  <div key={i}>
                    <dt>{item.label}</dt>
                    <dd>{item.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </>
        ),
      };
    }
    case 'file': {
      const { name, thumbnail } = content.data;
      const file = fileInfo(content.data, locale);
      const Glyph = files[file.kind];
      return {
        label: join(name, file.extension, file.bytes),
        body: (
          <>
            <div className="sd-card__file" data-kind={file.kind}>
              {thumbnail ? <img alt="" loading="lazy" src={thumbnail} /> : <Glyph aria-hidden="true" />}
            </div>
            <strong>{name}</strong>
            <small>{[file.extension, file.bytes].filter(Boolean).join(' · ')}</small>
          </>
        ),
      };
    }
    case 'stat': {
      const { label, delta, context, contextColor, icon: name } = content.data;
      const stat = statValue(content.data, locale, config);
      const change = delta
        ? stat.direction === 'flat'
          ? t('core.component.card.delta-unchanged')
          : t(`core.component.card.delta-${stat.direction}`, { value: stat.change })
        : '';
      return {
        label: unavailable ? label : join(label, stat.full, change, context),
        body: (
          <>
            <div>
              {label} {!sm && icon(name)}
            </div>{' '}
            <strong className="sd-card__value" title={unavailable ? undefined : stat.full}>
              {unavailable ? '—' : stat.display}
            </strong>
            {!sm && !unavailable && (
              <>
                {' '}
                {delta && (
                  <span className="sd-card__delta" data-tone={stat.tone}>
                    {stat.direction === 'up' && <GlyphArrowUp aria-hidden="true" />}
                    {stat.direction === 'down' && <GlyphArrowDown aria-hidden="true" />}
                    {stat.direction === 'flat' ? change : stat.change}
                  </span>
                )}{' '}
                {context && (
                  <small style={{ color: contextColor ? `var(--sd-${contextColor}-dark)` : undefined }}>
                    {context}
                  </small>
                )}
              </>
            )}
            {!sm && unavailable && <small> {t('core.component.card.error')}</small>}
          </>
        ),
      };
    }
  }
}

/** A `link` belongs to the application, so its router opens it. A `href` is left to the browser. */
function useCardLink(enabled: boolean, props: Pick<SdCardProps, 'link' | 'queryParams' | 'href'>) {
  const navigate = useNavigate();
  const createHref = useCreateHref();
  const address = enabled ? cardHref(props) : undefined;
  const inside = props.link != null && address != null;
  return {
    href: inside ? createHref(address) : address,
    open(event: MouseActivation) {
      if (!inside || !navigate || event.nativeEvent.defaultPrevented || !plainClick(event)) return;
      event.preventDefault();
      navigate(address);
    },
  };
}

/** Render projected content or one of the five built-in layouts. */
export function SdCard<T = unknown>(props: SdCardProps<T>) {
  const group = useContext(GroupContext);
  const { t } = useSdI18n();
  const { compact } = useContext(SD_CARD_LAYOUT);
  const { value, content, onClick, autoId, children } = props;
  const layout = content?.layout;
  const sm = layout !== 'file' && layout !== 'option' && (props.size ?? (compact ? 'sm' : 'md')) === 'sm';
  const requested = props.behavior ?? (group ? 'select' : 'static');
  const mode =
    (layout === 'option' && requested !== 'select') ||
    (layout === 'shortcut' && requested !== 'link') ||
    (content?.layout === 'stat' && content.data.value === 0 && requested === 'link')
      ? 'static'
      : requested;
  const selectable = mode === 'select',
    option = selectable && layout === 'option',
    radio = option && !!group && !group.multiple;
  const [local, setLocal] = useState(false);
  const selected = selectable && (group ? group.isSelected(value) : local);
  const disabled = !!(props.disabled || group?.disabled);
  const busy = !!(props.loading && content),
    failed = !!(!busy && props.error && content);
  const inert = busy || disabled;
  const node = useRef<HTMLElement>(null),
    last = useRef(-Infinity);
  const link = mode === 'link' && !failed;
  const { href, open } = useCardLink(link, props);
  const register = group?.register;
  const id = useId();
  useLayoutEffect(() => {
    const element = node.current;
    if (element && register)
      return register(element, { id, value, option, enabled: selectable && !inert, selected });
  }, [id, register, value, option, selectable, inert, selected, link]);
  const view = useContent(content, sm, selected, radio, busy || failed);
  const label =
    props.ariaLabel ||
    (view.label
      ? join(
          view.label,
          busy ? t('core.component.card.loading') : failed ? t('core.component.card.error') : null,
        )
      : undefined);
  const role = selectable
    ? option
      ? radio
        ? 'radio'
        : 'checkbox'
      : 'button'
    : label
      ? 'group'
      : undefined;
  const target = props.link == null ? props.target : undefined;
  const actions = (layout === 'file' || (layout === 'entity' && !sm)) && props.actions;
  const body = busy ? (
    // The name of the card says that it is loading.
    <div aria-hidden="true" className="sd-card__skeleton">
      <Skeleton title paragraph={false} />
    </div>
  ) : failed && layout !== 'stat' ? (
    t('core.component.card.error')
  ) : content ? (
    view.body
  ) : (
    children
  );
  function click(e: MouseActivation) {
    if (mode === 'static') return;
    e.stopPropagation();
    if (inert) {
      e.preventDefault();
      return;
    }
    if (selectable) {
      const now = performance.now();
      if (now - last.current < 300 || (group && value === undefined)) return;
      last.current = now;
      if (group) group.toggle(value);
      else setLocal(!local);
    }
    if (selectable || link) onClick?.(e.nativeEvent);
    open(e);
  }
  return (
    <div
      className="sd-card"
      data-layout={layout}
      data-size={sm ? 'sm' : 'md'}
      data-behavior={mode}
      data-selected={selected}
      data-disabled={disabled}
      data-color={props.color ?? group?.color ?? 'primary'}
      data-autoid={autoId ? 'components-card-' + autoId : undefined}
      aria-busy={busy || undefined}
      onClickCapture={(e) => {
        if (mode !== 'static' && inert) {
          e.stopPropagation();
          e.preventDefault();
        }
      }}
    >
      {link ? (
        <a
          ref={(el) => {
            node.current = el;
          }}
          className="sd-card__body"
          aria-label={label}
          href={inert ? undefined : href}
          target={target}
          rel={target === '_blank' ? 'noopener noreferrer' : undefined}
          aria-disabled={inert || undefined}
          tabIndex={inert ? -1 : undefined}
          onClick={click}
        >
          {body}
        </a>
      ) : (
        <div
          className="sd-card__body"
          ref={(el) => {
            node.current = el;
          }}
          role={role}
          aria-label={label}
          aria-checked={option ? selected : undefined}
          aria-pressed={selectable && !option ? selected : undefined}
          aria-disabled={selectable ? disabled : undefined}
          tabIndex={selectable ? (disabled || (group?.radio && group.tabStop !== id) ? -1 : 0) : undefined}
          onClick={click}
          onKeyDown={(e) => {
            if (
              selectable &&
              !inert &&
              e.target === e.currentTarget &&
              (e.key === 'Enter' || e.key === ' ')
            ) {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.click();
            }
          }}
        >
          {body}
        </div>
      )}
      {failed && (
        <button
          type="button"
          disabled={disabled}
          className="sd-card__retry"
          onClick={(e) => {
            e.stopPropagation();
            props.onRetry?.();
          }}
        >
          {t('core.component.card.retry')}
        </button>
      )}
      {actions && (
        <div className="sd-card__actions" onClick={(e) => e.stopPropagation()}>
          {actions}
        </div>
      )}
    </div>
  );
}
