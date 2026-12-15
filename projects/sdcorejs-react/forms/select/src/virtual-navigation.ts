import { useRef } from 'react';
import { StringUtilities } from '@sdcorejs/utils/fns';

interface Candidate {
  label: string;
  disabled: boolean;
}

/** Select walks to the boundaries. Autocomplete wraps and only handles vertical arrows. */
export function nextRow(key: string, current: number, count: number, wrap = false) {
  if (!count) return -1;
  if (wrap) {
    if (key === 'ArrowDown') return (current + 1) % count;
    if (key === 'ArrowUp') return current <= 0 ? count - 1 : current - 1;
    return undefined;
  }
  switch (key) {
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    case 'PageUp':
      return Math.max(0, current - 10);
    case 'PageDown':
      return Math.min(count - 1, current + 10);
    case 'ArrowUp':
      return current < 0 ? -1 : Math.max(0, current - 1);
    case 'ArrowDown':
      return Math.min(count - 1, current + 1);
  }
}

/** Without a popup, moving to a row commits it immediately. Skip disabled candidates. */
export function closedRow(rows: Candidate[], current: number, key: string, rtl: boolean) {
  if (key === 'ArrowLeft') key = rtl ? 'ArrowDown' : 'ArrowUp';
  if (key === 'ArrowRight') key = rtl ? 'ArrowUp' : 'ArrowDown';
  const start = nextRow(key, current, rows.length);
  if (start === undefined) return undefined;
  const step = key === 'ArrowUp' || key === 'End' || key === 'PageDown' ? -1 : 1;
  for (let i = start; i >= 0 && i < rows.length; i += step) {
    if (!rows[i]?.disabled) return i;
  }
  return -1;
}

/** Angular trigger typeahead uses a 200 ms prefix and the same folding as search. */
export function useTypeahead() {
  const history = useRef({ text: '', at: 0 });
  return (rows: Candidate[], current: number, key: string, closed: boolean) => {
    const now = performance.now();
    const text = (now - history.current.at > 200 ? '' : history.current.text) + key;
    history.current = { text, at: now };
    const prefix = StringUtilities.changeAliasLowerCase(text);
    if (!prefix) return -1;
    const first = current < 0 ? 0 : text.length > 1 ? current : current + 1;
    for (let i = 0; i < rows.length; i++) {
      const index = (first + i) % rows.length;
      const row = rows[index];
      if (
        row &&
        !(closed && row.disabled) &&
        StringUtilities.changeAliasLowerCase(row.label).startsWith(prefix)
      )
        return index;
    }
    return -1;
  };
}
