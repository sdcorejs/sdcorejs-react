import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SdButton } from '../../components/button/index.js';
import { glyph } from '../../components/icon/src/glyph.js';
import { SdModal } from '../../components/modal/index.js';
import { OverlayContent } from '../../components/modal/src/overlay.js';
import { useSdI18n } from '../../core/index.js';
import { SdDate, type SdDateModelValue } from '../../forms/date/index.js';
import { SdDatetime } from '../../forms/datetime/index.js';
import { SdRadio, type SdRadioValue } from '../../forms/radio/index.js';
import { SdSelect, type SdSelectValue } from '../../forms/select/index.js';
import { SdTextarea } from '../../forms/textarea/index.js';
import { useSdServices } from '../provider.js';
import type { ConfirmField, ConfirmRequest } from './confirm.model.js';

const kinds = { input: 'edit', date: 'today', datetime: 'today', radio: 'list', select: 'list' } as const;

function empty(value: unknown) {
  return value == null || (Array.isArray(value) ? !value.length : typeof value === 'string' && !value.trim());
}
function Field({
  field,
  name,
  value,
  onChange,
}: {
  field: ConfirmField;
  name?: string;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const shared = { required: field.option.required, onModelChange: onChange };
  switch (field.kind) {
    case 'input': {
      const { label, placeholder, maxlength = 255 } = field.option;
      return (
        <SdTextarea
          {...shared}
          {...{ label, placeholder, maxlength }}
          aria-label={label ? undefined : name}
          rows={3}
          model={value as string}
        />
      );
    }
    case 'radio': {
      const { items, valueField, displayField, display = 'row' } = field.option;
      return (
        <SdRadio
          {...shared}
          {...{ items, valueField, displayField, display }}
          aria-label={name}
          model={value as SdRadioValue}
        />
      );
    }
    case 'select': {
      const { items, valueField, displayField, placeholder, multiple } = field.option;
      return (
        <SdSelect<Record<string, unknown>>
          {...shared}
          {...{ valueField, displayField, placeholder, multiple }}
          items={items as readonly Record<string, unknown>[]}
          aria-label={name}
          model={value as SdSelectValue}
        />
      );
    }
    case 'date': {
      const { placeholder, min, max } = field.option;
      return (
        <SdDate
          {...shared}
          {...{ placeholder, min, max }}
          aria-label={name}
          model={value as SdDateModelValue}
        />
      );
    }
    case 'datetime': {
      const { placeholder, min, max, showSeconds } = field.option;
      return (
        <SdDatetime
          {...shared}
          {...{ placeholder, min, max, showSeconds }}
          aria-label={name}
          model={value as SdDateModelValue}
        />
      );
    }
  }
}

/** The answer to an optional question without one. A caller can use it as text or as a list at once. */
const nothing = ({ kind, option }: ConfirmField) => (kind !== 'select' ? '' : option.multiple ? [] : null);

/** One question in a dialog or a sheet. It answers after the closing animation. */
export function ConfirmDialog({ request }: { request: ConfirmRequest }) {
  const { message, option, field, actions } = request;
  const { t } = useSdI18n();
  const { viewport } = useSdServices();
  const [sheet] = useState(() => (option.view ? option.view === 'bottom-sheet' : viewport.value.isMobile));
  const [open, setOpen] = useState(true);
  const [value, setValue] = useState<unknown>(field?.option.defaultValue ?? null);
  const accepted = useRef<{ readonly value: unknown }>(null);
  const first = useRef<HTMLElement>(null);
  const answer = () => (accepted.current ? request.accept(accepted.current.value) : request.cancel());
  function accept(value: unknown) {
    accepted.current = { value };
    setOpen(false);
  }
  useEffect(() => {
    if (open) return;
    // A hidden tab does not finish the animation. The caller still gets an answer.
    const timer = setTimeout(answer, 600);
    return () => clearTimeout(timer);
  });
  const title = option.title || t('core.confirm.title');
  const risky = actions?.find((action) => action.color === 'error' || action.color === 'warning');
  const color = (actions ? (risky ?? actions.at(-1))?.color : option.yesButtonColor) ?? 'primary';
  const short = field ? '-short' : '';
  // A field without its own label takes the question as its name.
  const name = [message, title].find((text): text is string => typeof text === 'string' && !!text);
  const icon =
    option.icon ||
    (color === 'error'
      ? 'delete'
      : color === 'warning'
        ? 'warning'
        : field
          ? kinds[field.kind]
          : 'check_circle');
  const focusFirst = (node: HTMLElement | null) => {
    if (node) first.current = node.querySelector('input:not([tabindex="-1"]), textarea, button');
  };
  const size = sheet ? 'lg' : 'md';
  const yes = (
    <SdButton
      key="yes"
      autoId="confirm-accept"
      type="fill"
      size={size}
      block={sheet}
      color={color}
      title={option.yesTitle || t(`core.confirm.yes${short}`)}
      disabled={!!field?.option.required && empty(value)}
      onClick={() => accept(field ? (value ?? nothing(field)) : null)}
    />
  );
  const no: ReactNode = (
    <span
      key="no"
      className="sd-confirm__action"
      ref={field ? undefined : focusFirst}
      // Leaving the field would show its error and move this button under the pointer.
      onMouseDown={(event) => event.preventDefault()}
    >
      <SdButton
        autoId="confirm-cancel"
        size={size}
        block={sheet}
        color={option.noButtonColor ?? 'secondary'}
        title={option.noTitle || t(`core.confirm.no${short}`)}
        onClick={() => setOpen(false)}
      />
    </span>
  );
  const choices = actions?.map(({ value, title, color }, index) => {
    const main = index === actions.length - 1;
    return (
      <span key={index} className="sd-confirm__action" ref={index ? undefined : focusFirst}>
        <SdButton
          autoId={'confirm-action-' + value}
          type={main ? 'fill' : 'light'}
          size={size}
          block={sheet}
          color={color ?? (main ? 'primary' : 'secondary')}
          title={title}
          onClick={() => accept(value)}
        />
      </span>
    );
  });
  const buttons = choices ?? [no, yes];
  return (
    <SdModal
      open={open}
      onOpenChange={setOpen}
      onClosed={answer}
      view={sheet ? 'bottom-sheet' : 'dialog'}
      width={option.width || (actions ? '480px' : '440px')}
      modalClass={sheet ? 'sd-confirm sd-confirm--sheet' : 'sd-confirm'}
      hideClose
      enableBackdropClose={option.enableBackdropClose ?? option.disableBackdropClose === false}
      closeOnNavigation={option.closeOnNavigation}
      initialFocusRef={first}
      title={
        // The header is outside the content, so it needs the theme of its own.
        <OverlayContent className="sd-confirm__title">
          <span
            className="sd-confirm__icon"
            data-tone={color}
            data-shape={option.iconShape ?? 'square'}
            aria-hidden="true"
          >
            {glyph(icon)}
          </span>
          <span>{title}</span>
        </OverlayContent>
      }
      // A sheet has the main button on top.
      footer={sheet ? [...buttons].reverse() : buttons}
    >
      {message && <div className="sd-confirm__message">{message}</div>}
      {field && (
        <div className="sd-confirm__field" role="group" aria-label={name} ref={focusFirst}>
          <Field field={field} name={name} value={value} onChange={setValue} />
        </div>
      )}
    </SdModal>
  );
}
