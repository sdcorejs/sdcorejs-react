import type { SdCardFileData, SdCardStatData, SdCardConfiguration, SdCardProps } from './card.model.js';

export function statValue(data: SdCardStatData, locale: string, config: SdCardConfiguration) {
  const { value, delta, format, precision = 0 } = data;
  function number(n: number, full = false) {
    const digits = Number.isFinite(precision) ? Math.min(100, Math.max(0, Math.trunc(precision))) : 0;
    const options: Intl.NumberFormatOptions =
      format === 'percent'
        ? { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: full ? 4 : 1 }
        : format === 'compact' && !full
          ? {
              notation: 'compact',
              compactDisplay: config.compactDisplay ?? (locale.startsWith('vi') ? 'long' : 'short'),
              maximumSignificantDigits: 3,
            }
          : { minimumFractionDigits: digits, maximumFractionDigits: full ? Math.max(digits, 3) : digits };
    return new Intl.NumberFormat(locale, options).format(n);
  }
  const display = (full = false) =>
    typeof value === 'number' && format !== 'text' ? number(value, full) : String(value ?? '—');
  const direction: 'up' | 'down' | 'flat' = !delta?.value ? 'flat' : delta.value > 0 ? 'up' : 'down';
  const tone = direction === 'flat' ? 'flat' : direction === (delta?.positive ?? 'up') ? 'good' : 'bad';
  return {
    display: display(),
    full: display(true),
    direction,
    tone,
    change: delta ? number(Math.abs(delta.value)) : '',
  };
}

export function fileInfo({ name, type, size }: SdCardFileData, locale: string) {
  const declared = type?.trim().toLowerCase().replace(/^\./, '') ?? '';
  const match = name.match(/^.+\.([^.]+)$/);
  const extension = (declared && !declared.includes('/') ? declared : (match?.[1] ?? '')).toUpperCase();
  const family =
    declared === 'application/pdf'
      ? 'PDF'
      : declared.startsWith('image/')
        ? 'PNG'
        : /spreadsheet|excel|csv/.test(declared)
          ? 'XLSX'
          : /word|rtf|text\/plain/.test(declared)
            ? 'DOC'
            : extension;
  const kind: 'pdf' | 'doc' | 'sheet' | 'image' | 'other' =
    family === 'PDF'
      ? 'pdf'
      : ['XLS', 'XLSX', 'CSV'].includes(family)
        ? 'sheet'
        : ['DOC', 'DOCX', 'TXT', 'RTF'].includes(family)
          ? 'doc'
          : ['PNG', 'JPEG', 'JPG', 'WEBP', 'GIF', 'SVG'].includes(family)
            ? 'image'
            : 'other';
  let bytes = '';
  if (size != null && Number.isFinite(size) && size >= 0) {
    if (size < 1024) bytes = size + ' B';
    else {
      let value = size / 1024,
        index = 0;
      while (value >= 1024 && index < 3) {
        value /= 1024;
        index++;
      }
      bytes =
        new Intl.NumberFormat(locale, { maximumFractionDigits: value < 10 ? 1 : 0 }).format(value) +
        ' ' +
        ['KB', 'MB', 'GB', 'TB'][index];
    }
  }
  return { extension, bytes, kind };
}

/** Flat router segments only. Query values may repeat. */
export function cardHref({ link, queryParams, href }: SdCardProps) {
  if (link == null) return href;
  const url =
    typeof link === 'string'
      ? link
      : link.map((segment, i) => (i ? encodeURIComponent(String(segment)) : String(segment))).join('/');
  const params = new URLSearchParams();
  for (const [key, entry] of Object.entries(queryParams ?? {})) {
    for (const item of Array.isArray(entry) ? entry : [entry])
      if (item != null) params.append(key, String(item));
  }
  const [path = '', hash] = url.split('#', 2);
  return (
    path +
    (params.size ? (path.includes('?') ? '&' : '?') + params.toString() : '') +
    (hash == null ? '' : '#' + hash)
  );
}
