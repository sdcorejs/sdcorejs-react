import type { SdChipProps, SdChipValue } from './chip.types.js';
export const defaultSeparators = ['Enter', ','];
export function splitPaste(text: string, separators: readonly string[]) {
  const chars = new Set(['\n', '\r', '\t', ...separators.filter((k) => k.length === 1)]);
  const parts = [''];
  for (const c of text) {
    if (chars.has(c)) parts.push('');
    else parts[parts.length - 1] += c;
  }
  return parts;
}
export function appendChips(values: readonly SdChipValue[], parts: string[], props: SdChipProps) {
  const { chipTransform = (raw) => raw.trim(), chipValidator } = props;
  const max = props.maxCount ?? props.max ?? 0;
  const next = [...values];
  const seen = new Set(next.map(String));
  let error: string | undefined;
  const kept: string[] = [];
  let skipped = 0;
  let full = false;
  let duplicate: string | undefined;
  for (const text of parts) {
    const value = chipTransform(text);
    if (value == null || value === '') continue;
    if (seen.has(String(value))) {
      skipped++;
      duplicate = String(value);
      continue;
    }
    const atLimit = max > 0 && next.length >= max;
    const refusal = atLimit && parts.length === 1 ? null : chipValidator?.(value);
    if (refusal || atLimit) {
      if (refusal) error ??= refusal;
      else full = true;
      kept.push(parts.length > 1 ? text.trim() : text);
      continue;
    }
    seen.add(String(value));
    next.push(value);
  }
  return { next, added: next.length - values.length, skipped, full, duplicate, error, kept: kept.join(', ') };
}
