import type { ComponentPropsWithRef, ReactNode } from 'react';
import { GlyphCalendar } from '../../../components/icon/src/lucide.js';
import { useSdI18n } from '../../../core/index.js';

type InlineCalendarProps = ComponentPropsWithRef<'button'> & {
  id: string;
  label: string;
  caption: ReactNode;
  hint?: string;
};

/** Keep interactive content such as a linked date outside the edit button. */
export function InlineCalendar({ id, label, caption, hint, children, ...button }: InlineCalendarProps) {
  const { t } = useSdI18n();
  const display = id + '-view';
  return (
    <div className="sd-date__face">
      {caption && <span className="sd-date__caption">{caption}</span>}
      <div id={display} className="sd-date__view">
        {children}
      </div>
      <button
        {...button}
        type="button"
        id={id}
        className="sd-date__edit"
        aria-label={t('core.component.form-builder.value-box.edit') + ' ' + label}
        aria-describedby={hint ? display + ' ' + hint : display}
        aria-haspopup="dialog"
      >
        <GlyphCalendar aria-hidden="true" />
      </button>
    </div>
  );
}
