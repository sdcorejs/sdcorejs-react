import { VALIDATION_PATTERNS } from '@sdcorejs/utils/constants';
import type { SdI18n } from '../../../core/index.js';
import { isI18nKey } from '../../../i18n/index.js';
import type { SdInputProps } from './input.model.js';
import type { SdInputMaskStatus } from './input-mask.js';

const aliases = new Map([
  ['PHONE_VN', 'VN_PHONE'],
  ['IDVN', 'VN_ID'],
  ['IDVN_OR_PASSPORT', 'VN_ID_OR_PASSPORT'],
]);

export const inputSizes = { sm: 'small', md: 'middle', lg: 'large' } as const;

export function inputError(
  { model, minlength, maxlength, pattern, patternErrorMessage }: SdInputProps,
  status: SdInputMaskStatus,
  t: SdI18n['t'],
): string | undefined {
  if (model && minlength && minlength > model.length)
    return t('core.form.input.minlength', { min: minlength });
  if (model && maxlength && maxlength > 0 && maxlength < model.length)
    return t('core.form.input.maxlength', { max: maxlength });
  if (status === 'incomplete') return t('core.form.input.mask-incomplete');
  if (status === 'invalid') return t('core.form.input.mask-invalid');
  if (!model || !pattern || typeof pattern !== 'string') return;
  const key = aliases.get(pattern) ?? pattern;
  const preset = VALIDATION_PATTERNS.find((item) => item.type === key);
  const source = preset?.pattern ?? pattern;
  const start = source.startsWith('^') ? '' : '^';
  const end = source.endsWith('$') ? '' : '$';
  try {
    if (new RegExp(start + source + end).test(model)) return;
  } catch {
    // A malformed custom expression must not prevent other fields from rendering.
  }
  if (patternErrorMessage) return patternErrorMessage;
  if (preset && isI18nKey(preset.errorMessage)) return t(preset.errorMessage);
  return t('core.form.input.invalid-pattern');
}

export function safeViewLink(link?: string | null) {
  if (!link) return;
  try {
    const { protocol } = new URL(link, 'https://example.invalid/');
    if (['https:', 'http:', 'mailto:', 'tel:'].includes(protocol)) return link;
  } catch {
    return;
  }
}
