/** Status reflects the most recent edit, including rejected characters. */
export type SdInputMaskStatus = 'empty' | 'incomplete' | 'valid' | 'invalid';
export type SdInputMaskInputMode =
  'none' | 'text' | 'decimal' | 'numeric' | 'tel' | 'search' | 'email' | 'url';

export interface SdInputMaskResult {
  readonly raw: string;
  readonly display: string;
  readonly status: SdInputMaskStatus;
  /** UTF-16 offsets in the formatted text. */
  readonly selectionStart: number;
  readonly selectionEnd: number;
}

export interface SdInputMaskAdapter {
  readonly inputMode?: SdInputMaskInputMode;
  readonly maxDisplayLength?: number;
  format(raw: string | null | undefined): SdInputMaskResult;
  parse(display: string, selectionStart?: number | null, selectionEnd?: number | null): SdInputMaskResult;
}

export interface SdInputMaskToken {
  readonly pattern: RegExp;
  readonly optional?: boolean;
  readonly transform?: (value: string) => string;
}

export interface SdCreateInputMaskOptions {
  readonly tokens?: Readonly<Record<string, SdInputMaskToken>>;
  readonly inputMode?: SdInputMaskInputMode;
}

const defaults: Record<string, SdInputMaskToken> = {
  '#': { pattern: /[0-9]/ },
  '9': { pattern: /[0-9]/, optional: true },
  A: { pattern: /[a-z]/i },
  a: { pattern: /[a-z]/i, optional: true },
  '*': { pattern: /[a-z0-9]/i },
  '?': { pattern: /[a-z0-9]/i, optional: true },
};

/** Build a mask with required #, A, * and optional 9, a, ? slots. Literals stay out of the raw value. */
export function sdCreateInputMask(
  pattern: string,
  options: SdCreateInputMaskOptions = {},
): SdInputMaskAdapter {
  if (!pattern) throw new Error('Input mask pattern must not be empty.');
  const tokens = { ...defaults, ...options.tokens };
  const units = Array.from(pattern, (character) => {
    const token = tokens[character];
    // Clone global and sticky expressions so parsing never mutates a consumer's lastIndex.
    return token ? { ...token, pattern: new RegExp(token.pattern) } : character;
  });
  const slots = units.filter((unit) => typeof unit !== 'string');
  if (!slots.length) throw new Error('Input mask pattern must contain at least one token.');
  const required = slots.filter((slot) => !slot.optional).length;
  const literals = new Set(units.filter((unit) => typeof unit === 'string'));

  function convert(source: string, parsing: boolean, start: number, end: number): SdInputMaskResult {
    let raw = '';
    let display = '';
    let separator = '';
    let invalid = false;
    let remaining = required;
    let cursor = 0;
    let selectionStart = 0;
    let selectionEnd = 0;
    // DOM caret offsets and Angular mask slots both count UTF-16 code units.
    for (let offset = 0; offset < source.length; offset++) {
      const character = source.charAt(offset);
      for (;;) {
        const unit = units[cursor];
        if (unit === undefined) {
          invalid = true;
          break;
        }
        if (typeof unit === 'string') {
          // Consume numeric prefixes like +84 only when the pattern cursor reaches them.
          separator += unit;
          cursor++;
          if (parsing && character === unit) break;
          continue;
        }
        unit.pattern.lastIndex = 0;
        if (unit.pattern.test(character)) {
          const value = unit.transform?.(character) ?? character;
          raw += value;
          display += separator + value;
          separator = '';
          cursor++;
          if (!unit.optional) remaining--;
          if (offset < start) selectionStart = display.length;
          if (offset < end) selectionEnd = display.length;
          break;
        }
        if (parsing && literals.has(character)) break;
        if (!unit.optional) {
          invalid = true;
          break;
        }
        cursor++;
      }
    }
    const status = invalid ? 'invalid' : !raw ? 'empty' : remaining ? 'incomplete' : 'valid';
    return { raw, display, status, selectionStart, selectionEnd };
  }
  return {
    inputMode: options.inputMode ?? (slots.every((slot) => slot.pattern.test('0')) ? 'numeric' : 'text'),
    maxDisplayLength: pattern.length,
    format(raw) {
      const value = raw == null ? '' : String(raw);
      return convert(value, false, value.length, value.length);
    },
    parse(display, start, end) {
      const caret = start ?? display.length;
      return convert(display, true, caret, end ?? caret);
    },
  };
}

/** Business masks with an unformatted, string-valued public model. */
export const SD_INPUT_MASKS = {
  VN_PHONE: sdCreateInputMask('#### ### ###', { inputMode: 'tel' }),
  VN_ID: sdCreateInputMask('#### #### ####', { inputMode: 'numeric' }),
  VN_TAX_CODE: sdCreateInputMask('##########-999', { inputMode: 'numeric' }),
  BANK_ACCOUNT: sdCreateInputMask('######99999999999999', { inputMode: 'numeric' }),
  BUSINESS_CODE: sdCreateInputMask('****-????????????', { inputMode: 'text' }),
} as const;

export type SdInputMaskPreset = keyof typeof SD_INPUT_MASKS;
export type SdInputMask = SdInputMaskPreset | SdInputMaskAdapter;

/** Resolve a named preset or use the supplied adapter as-is. */
export function sdResolveInputMask(mask?: SdInputMask | null): SdInputMaskAdapter | undefined {
  return typeof mask === 'string' ? SD_INPUT_MASKS[mask] : (mask ?? undefined);
}
