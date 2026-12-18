import type { ReactNode } from 'react';
import { glyph } from '../../icon/src/glyph.js';
import type { SdButtonProps } from './button.types.js';

export const variants = { fill: 'solid', light: 'filled', outline: 'outlined', text: 'text' } as const;
export const sizes = { sm: 'small', md: 'medium', lg: 'large' } as const;
export const colors = {
  primary: 'primary',
  secondary: 'default',
  black: 'default',
  error: 'danger',
  warning: 'orange',
  success: 'green',
  info: 'cyan',
} as const;

export function flag(value: SdButtonProps['disabled']) {
  return value != null && value !== false && value !== 'false';
}

export function indicatorText(value: SdButtonProps['indicator'], limit: SdButtonProps['indicatorMax']) {
  if (value === true) return '';
  if (typeof value !== 'number' || !(value >= 1)) return null;
  const count = Math.floor(value);
  const max = limit != null && Number.isFinite(limit) && limit >= 1 ? Math.floor(limit) : 99;
  return count > max ? `${max}+` : String(count);
}

export function icon(value: ReactNode, fontSet?: SdButtonProps['fontSet']) {
  const content = glyph(value, fontSet);
  return (
    content && (
      <span className="sd-button__icon" aria-hidden="true">
        {content}
      </span>
    )
  );
}
