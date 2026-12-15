import { useState } from 'react';
import { Tooltip } from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';
import { useSdI18n } from '../../../core/index.js';

export interface SdLabelProps {
  label?: string | null;
  description?: string | null;
  required?: boolean | '' | null;
  helperText?: string;
  /** ID of the native control to focus on click. */
  for?: string | null;
  /** Text element ID for use with aria-labelledby. */
  labelId?: string | null;
}

function LabelHelp({ label, text }: { label: string; text: string }) {
  const { t } = useSdI18n();
  const [open, setOpen] = useState(false);
  return (
    <Tooltip
      getPopupContainer={(trigger) => trigger.parentElement ?? trigger.ownerDocument.body}
      placement="bottom"
      title={text}
      trigger={['hover', 'focus']}
      open={open}
      onOpenChange={setOpen}
    >
      <button
        type="button"
        aria-label={t('core.notify.type.info') + ' · ' + label}
        className="sd-label__info"
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (open && e.key === 'Escape') {
            e.stopPropagation();
            setOpen(false);
          }
        }}
      >
        <InfoCircleOutlined aria-hidden="true" />
      </button>
    </Tooltip>
  );
}

/** Presentational text for native inputs, labelled widgets or standalone information. */
export function SdLabel({
  label,
  description,
  required = false,
  helperText,
  for: target,
  labelId,
}: SdLabelProps) {
  if (!label) return null;
  const linked = !!target || !!labelId;
  const mark =
    required === '' || required ? (
      <span className="sd-label__required" aria-hidden={linked || undefined}>
        {linked ? '\u00a0*' : '*'}
      </span>
    ) : null;
  return (
    <div className={linked ? 'sd-label sd-label--field' : 'sd-label'}>
      <div className="sd-label__row">
        {target ? (
          <label className="sd-label__text" id={labelId || undefined} htmlFor={target}>
            {label}
            {mark}
          </label>
        ) : labelId ? (
          <span className="sd-label__text" id={labelId}>
            {label}
            {mark}
          </span>
        ) : (
          <span>{label}</span>
        )}
        {helperText && <LabelHelp label={label} text={helperText} />}
        {!linked && mark}
      </div>
      {description && <div className="sd-label__description">{description}</div>}
    </div>
  );
}

/** Share the label row across native fields, including the inline visually hidden label. */
export function FieldLabel({
  id,
  label,
  required,
  top,
}: {
  id: string;
  label: string;
  required: boolean;
  top: boolean;
}) {
  if (top) return <SdLabel for={id} labelId={id + '-label'} label={label} required={required} />;
  return (
    <label id={id + '-label'} className="sd-input__label" htmlFor={id}>
      {label}
      {required && (
        <span className="sd-input__required" aria-hidden="true">
          {' '}
          *
        </span>
      )}
    </label>
  );
}
