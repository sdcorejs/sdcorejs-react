import { useEffect, useRef, useState, type HTMLAttributes } from 'react';
import { Tooltip } from 'antd';
import { BrowserUtilities } from '@sdcorejs/utils/fns';
import { glyph } from '../../components/icon/src/glyph.js';
import { useSdI18n } from '../../core/index.js';

export interface SdHoverCopyProps extends HTMLAttributes<HTMLSpanElement> {
  /** What the button copies. Without text there is no button. */
  text?: string | number | null;
  /** Locks it. */
  disabled?: boolean;
}

const shownMs = 1000;

/** Offer a copy button at the end of a value while the pointer or the focus is on it. */
export function SdHoverCopy({ text, disabled, className, children, ...rest }: SdHoverCopyProps) {
  const { t } = useSdI18n();
  const [copied, show] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hide = () => {
    clearTimeout(timer.current);
    show(false);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!copied) return;
    // Scrolling would leave the message behind. Capture sees every scroll area.
    const scrolled = () => show(false);
    document.addEventListener('scroll', scrolled, true);
    return () => document.removeEventListener('scroll', scrolled, true);
  }, [copied]);
  const value = String(text ?? '');
  const offered = !disabled && value !== '';
  async function copy() {
    try {
      await BrowserUtilities.copyToClipboard(value);
    } catch {
      // The browser refused. Do not claim that the text was copied.
      return hide();
    }
    show(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => show(false), shownMs);
  }
  return (
    <span {...rest} className={['sd-hover-copy', className].filter(Boolean).join(' ')}>
      {children}
      {offered && (
        <>
          <Tooltip open={copied} trigger={[]} title={t('core.directive.hover-copy.copied')} placement="top">
            <button
              type="button"
              className="sd-hover-copy__button"
              aria-label={t('core.directive.hover-copy.tooltip')}
              data-copied={copied || undefined}
              onClick={(event) => {
                // A row or a card around the value has its own click.
                event.stopPropagation();
                void copy();
              }}
              onMouseLeave={hide}
            >
              {glyph(copied ? 'check' : 'content_copy')}
            </button>
          </Tooltip>
          <span className="sd-hover-copy__status" role="status">
            {copied && t('core.directive.hover-copy.copied')}
          </span>
        </>
      )}
    </span>
  );
}
