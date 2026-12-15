import type { Language } from '@sdcorejs/utils/models';
import type { SdThemeMode, SdThemeTokens } from '../assets/theme.js';
import type { SdTranslations } from '../i18n/i18n.js';

/** Local time or any supported IANA time zone. Numeric offset strings are rejected at runtime. */
export type SdTimeZone =
  | 'local'
  | 'UTC'
  | 'Asia/Ho_Chi_Minh'
  | 'Asia/Bangkok'
  | 'Asia/Jakarta'
  | 'Asia/Singapore'
  | 'Asia/Kuala_Lumpur'
  | 'Asia/Manila'
  | 'Asia/Shanghai'
  | 'Asia/Hong_Kong'
  | 'Asia/Taipei'
  | 'Asia/Tokyo'
  | 'Asia/Seoul'
  | 'Asia/Kolkata'
  | 'Asia/Dubai'
  | 'Australia/Sydney'
  | 'Europe/London'
  | 'Europe/Paris'
  | 'Europe/Berlin'
  | 'America/New_York'
  | 'America/Chicago'
  | 'America/Los_Angeles'
  | (string & Record<never, never>);

export type SdNumberFormat = '1,234,567.89' | '1.234.567,89';

/** Provide a new object to update a subtree. Omitted values inherit from the parent. */
export interface ISdCoreConfiguration {
  /** Defaults to vi. A synchronous factory supplies custom messages over Vietnamese. */
  readonly language?: Language | (() => Record<string, string>);
  /** Locale-specific replacements take precedence over a custom factory. */
  readonly translations?: SdTranslations;
  /** Number format defaults to 1,234,567.89. */
  readonly format?: { readonly number?: SdNumberFormat };
  /** Defaults to the local time zone. */
  readonly timeZone?: SdTimeZone;
  /** Defaults to light. */
  readonly theme?: SdThemeMode;
  /** Override individual palette values, typography or control dimensions. */
  readonly tokens?: Partial<SdThemeTokens>;
}

/** Effective settings. Only explicitly supplied overrides appear in tokens. */
export interface SdResolvedConfiguration {
  readonly language: Language;
  readonly translations: SdTranslations;
  readonly format: { readonly number: SdNumberFormat };
  readonly timeZone: SdTimeZone;
  readonly theme: SdThemeMode;
  readonly tokens: Partial<SdThemeTokens>;
}
