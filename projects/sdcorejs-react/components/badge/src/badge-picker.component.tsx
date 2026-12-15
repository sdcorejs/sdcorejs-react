import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Popover } from 'antd';
import { DownOutlined, StopOutlined } from '@ant-design/icons';
import type { Color } from '@sdcorejs/utils/models';
import { useSdI18n } from '../../../core/index.js';
import { useSdFormControl } from '../../../forms/models/index.js';
import { SdBadge, BadgeIcon } from './badge.component.js';
import {
  SD_BADGE_ICON_PRESET,
  SD_BADGE_TYPE_OPTIONS,
  type SdBadgePickerProps,
  type SdBadgePickerValue,
  type SdBadgeType,
} from './badge.model.js';

const initial: SdBadgePickerValue = { type: 'round', color: 'secondary', icon: null };
const palette: Color[] = ['primary', 'secondary', 'info', 'success', 'warning', 'error'];
const withIcon = (type: SdBadgeType) => type !== 'pair' && type !== 'dot';

function move(event: KeyboardEvent<HTMLDivElement>, columns: number) {
  const cells = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button'));
  const index = cells.findIndex((cell) => cell === event.target);
  const keys: Record<string, number> = {
    ArrowLeft: index - 1,
    ArrowRight: index + 1,
    ArrowUp: index - columns,
    ArrowDown: index + columns,
    Home: 0,
    End: cells.length - 1,
  };
  const target = keys[event.key];
  if (typeof target !== 'number') return;
  event.preventDefault();
  cells[Math.min(cells.length - 1, Math.max(0, target))]?.focus();
}

/** Edit three models as one draft. Esc discards all edits. */
export function SdBadgePicker(props: SdBadgePickerProps) {
  const { t } = useSdI18n();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [local, setLocal] = useState<SdBadgePickerValue>();
  const type = 'type' in props ? props.type : local?.type;
  const color = 'color' in props ? props.color : local?.color;
  const icon = ('icon' in props ? props.icon : local?.icon) ?? null;
  const value = useMemo(
    () => (type ? { type, color: color ?? 'secondary', icon } : null),
    [type, color, icon],
  );
  const [draft, setDraft] = useState<SdBadgePickerValue | null>(null);
  const start = useRef(initial);
  const [query, setQuery] = useState('');
  const control = useSdFormControl<SdBadgePickerValue>({
    model: value,
    form: props.form,
    name: props.name,
    required: props.required,
    requiredMessage: t('core.component.badge.picker.required'),
    disabled: props.disabled,
    viewed: props.viewed,
    inlineError: props.inlineError,
    validator: props.validator,
  });
  const { visibleErrorMessage: error } = control;
  if (draft && (control.disabled || control.isViewed)) setDraft(null);
  const size = props.size ?? 'md';
  const placeholder = props.placeholder || t('core.component.badge.picker.placeholder');
  const title = props.previewTitle || t('core.component.badge.picker.preview-title');
  const label = t('core.component.badge.picker.pair-label');
  const autoId = props.autoId ? `components-badge-picker-${props.autoId}` : undefined;
  const types = SD_BADGE_TYPE_OPTIONS.map((o) => o.value).filter(
    (v) => !props.types?.length || props.types.includes(v),
  );
  const colors = props.colors?.length ? props.colors : palette;
  const icons = (props.icons ?? SD_BADGE_ICON_PRESET).filter((name) =>
    name.toLowerCase().includes(query.trim().toLowerCase().replace(/\s+/g, '_')),
  );
  const selectedIcon = draft?.icon && icons.includes(draft.icon) ? draft.icon : null;
  const preview = value ? (
    <SdBadge {...value} title={title} label={label} size={size === 'lg' ? 'md' : 'sm'} />
  ) : null;
  const summary = value
    ? [
        t(`core.component.badge.type.${value.type}`),
        t(`core.component.badge.color.${value.color}`),
        withIcon(value.type) ? value.icon || t('core.component.badge.picker.no-icon') : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : '';
  if (control.isViewed)
    return (
      <div data-badge-picker-view="">
        {props.label} {preview ?? '—'}
      </div>
    );

  function open() {
    if (control.disabled || draft) return;
    start.current = value ?? initial;
    setDraft(start.current);
    setQuery('');
  }
  function close(cancel = false, restore = false) {
    if (!draft) return;
    const before = start.current;
    setDraft(null);
    control.markAsTouched();
    if (restore) trigger.current?.focus();
    if (cancel || (before.type === draft.type && before.color === draft.color && before.icon === draft.icon))
      return;
    setLocal(draft);
    if (type !== draft.type) props.onTypeChange?.(draft.type);
    if (color !== draft.color) props.onColorChange?.(draft.color);
    if (icon !== draft.icon) props.onIconChange?.(draft.icon);
    control.markAsDirty();
    props.onSdChange?.({ ...draft });
  }
  function handleKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      close(true, true);
    }
    if (e.key === 'Tab') {
      const stops = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('input,button')).filter(
        (el) => el.tabIndex >= 0,
      );
      if (e.target === stops.at(e.shiftKey ? 0 : -1)) {
        if (e.shiftKey) e.preventDefault();
        close(false, true);
      }
    }
  }
  const desc = draft?.type === 'icon' || draft?.type === 'tag';
  const panel = draft && (
    <div
      role="dialog"
      id={id}
      aria-label={props.label || placeholder}
      className="sd-badge-picker__panel"
      data-autoid={autoId && autoId + '-panel'}
      onKeyDown={handleKey}
    >
      <strong>{t('core.component.badge.picker.preview')}</strong>
      <SdBadge {...draft} title={title} label={label} description={desc ? props.previewDescription : null} />
      {props.previewDescription && !desc && (
        <small>{t('core.component.badge.picker.description-hint')}</small>
      )}
      <span id={id + '-type'}>{t('core.component.badge.picker.type')}</span>
      <div role="radiogroup" aria-labelledby={id + '-type'} onKeyDown={(e) => move(e, 3)}>
        {types.map((v) => (
          <button
            type="button"
            key={v}
            role="radio"
            aria-checked={v === draft.type}
            aria-label={t(`core.component.badge.type.${v}`)}
            data-badge-picker-type={v}
            autoFocus={v === (types.includes(draft.type) ? draft.type : types[0])}
            tabIndex={v === (types.includes(draft.type) ? draft.type : types[0]) ? 0 : -1}
            onClick={() => setDraft({ ...draft, type: v })}
          >
            <span aria-hidden="true">
              <SdBadge {...draft} type={v} title={title} label={label} />
            </span>
            {t(`core.component.badge.type.${v}`)}
          </button>
        ))}
      </div>
      <span id={id + '-color'}>{t('core.component.badge.picker.color')}</span>
      <div role="radiogroup" aria-labelledby={id + '-color'} onKeyDown={(e) => move(e, colors.length)}>
        {colors.map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={v === draft.color}
            aria-label={t(`core.component.badge.color.${v}`)}
            data-badge-picker-color={v}
            tabIndex={v === (colors.includes(draft.color) ? draft.color : colors[0]) ? 0 : -1}
            onClick={() => setDraft({ ...draft, color: v })}
          >
            <span style={{ color: `var(--sd-${v})` }}>●</span>
          </button>
        ))}
      </div>
      {withIcon(draft.type) && (
        <>
          <span id={id + '-icon'}>{t('core.component.badge.picker.icon')}</span>
          <input
            aria-label={t('core.form.select.search')}
            placeholder={t('core.form.select.search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div role="radiogroup" aria-labelledby={id + '-icon'} onKeyDown={(e) => move(e, 8)}>
            {[null, ...icons].map((v) => (
              <button
                key={v ?? 'none'}
                type="button"
                role="radio"
                aria-checked={v === draft.icon}
                aria-label={
                  v ??
                  t(
                    draft.type === 'icon'
                      ? 'core.component.badge.picker.dot'
                      : 'core.component.badge.picker.no-icon',
                  )
                }
                tabIndex={selectedIcon === v ? 0 : -1}
                onClick={() => setDraft({ ...draft, icon: v })}
              >
                {v ? <BadgeIcon icon={v} /> : <StopOutlined />}
              </button>
            ))}
          </div>
          {!icons.length && <small>{t('core.component.badge.picker.no-icon-match')}</small>}
        </>
      )}
      <small>{t('core.component.badge.picker.esc-hint', { key: 'Esc' })}</small>
      <button type="button" onClick={() => close(false, true)}>
        {t('core.component.badge.picker.done')}
      </button>
    </div>
  );
  return (
    <div
      className="sd-badge-picker"
      data-size={size}
      data-appearance={props.appearance ?? props.form?.appearance ?? 'outline'}
      data-placement={props.labelPlacement ?? 'float'}
    >
      {props.label && (
        <span>
          {props.label}
          {props.required ? ' *' : ''}
        </span>
      )}
      <Popover
        content={<>{panel}</>}
        trigger="click"
        open={!!draft}
        fresh
        destroyOnHidden
        placement="bottomLeft"
        arrow={false}
        getPopupContainer={(node) => node.parentElement ?? node}
        onOpenChange={(next) => (next ? open() : close())}
      >
        <button
          ref={trigger}
          type="button"
          role="combobox"
          aria-expanded={!!draft}
          aria-haspopup="dialog"
          aria-controls={draft ? id : undefined}
          aria-label={props.label || placeholder}
          aria-invalid={!!error || undefined}
          aria-describedby={error || props.helperText ? id + '-hint' : undefined}
          aria-required={props.required}
          disabled={control.disabled}
          data-autoid={autoId}
          className="sd-badge-picker__trigger"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              open();
            } else if (e.key === 'Escape') close(true, true);
          }}
        >
          {value ? (
            <>
              {preview}
              {size !== 'sm' && <span>{summary}</span>}
            </>
          ) : !props.label || draft || props.floatLabel === 'always' ? (
            placeholder
          ) : null}
          <DownOutlined aria-hidden="true" />
        </button>
      </Popover>
      {(error || props.helperText) && (
        <small id={id + '-hint'} role={error ? 'alert' : undefined} title={error}>
          {error && props.hideInlineError ? (
            <span aria-label={error} role="img">
              !
            </span>
          ) : (
            error || props.helperText
          )}
        </small>
      )}
    </div>
  );
}
