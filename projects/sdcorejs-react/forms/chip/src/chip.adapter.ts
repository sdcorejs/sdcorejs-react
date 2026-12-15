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
export function appendChips(
  values: readonly SdChipValue[],
  parts: string[],
  props: SdChipProps,
  visibleCount: number,
) {
  const { chipValidator } = props;
  const chipTransform = props.chipTransform ?? ((raw: string) => raw.trim());
  const max = props.maxCount ?? props.max ?? 0;
  const next = [...values];
  // Compare by text, but keep the first original key for a single duplicate highlight.
  const seen = new Map<string, SdChipValue>();
  for (const value of next) {
    const key = String(value);
    if (!seen.has(key)) seen.set(key, value);
  }
  let error: string | undefined;
  const kept: string[] = [];
  let skipped = 0;
  let full = false;
  let duplicate: SdChipValue | undefined;
  for (const text of parts) {
    const value = chipTransform(text);
    if (value == null || value === '') continue;
    const key = String(value);
    if (seen.has(key)) {
      skipped++;
      if (parts.length === 1) duplicate = seen.get(key);
      continue;
    }
    // Angular checks visible chips for a typed entry and the growing source array for a paste.
    const atLimit = max > 0 && (parts.length === 1 ? visibleCount : next.length) >= max;
    const refusal = atLimit && parts.length === 1 ? null : chipValidator?.(value);
    if (refusal || atLimit) {
      if (refusal) error ??= refusal;
      else full = true;
      kept.push(parts.length > 1 ? text.trim() : text);
      continue;
    }
    seen.set(key, value);
    next.push(value);
  }
  return { next, added: next.length - values.length, skipped, full, duplicate, error, kept: kept.join(', ') };
}
