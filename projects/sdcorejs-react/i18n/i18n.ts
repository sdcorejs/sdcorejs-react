import { SUPPORTED_LANGUAGES } from '@sdcorejs/utils/constants';
import type { Language } from '@sdcorejs/utils/models';
import { EN_MESSAGES } from './locales/en/index.js';
import { VI_MESSAGES } from './locales/vi/index.js';
import { JA_MESSAGES } from './locales/ja/index.js';
import { KO_MESSAGES } from './locales/ko/index.js';
import { ZH_MESSAGES } from './locales/zh/index.js';

/** Canonical Core message IDs, derived from the English reference. */
export type I18nKey = keyof typeof EN_MESSAGES;
export type I18nParams = Record<string, string | number>;
export type I18nCatalog = Record<I18nKey, string>;
export type CustomLanguageProvider = () => I18nCatalog;
/** Partial, per-language replacements for built-in messages. */
export type SdTranslations = Readonly<Partial<Record<Language, Readonly<Partial<I18nCatalog>>>>>;

/** All five eagerly available Core catalogs. Use a locale entry for a single catalog. */
export const I18N_MESSAGES: Readonly<Record<Language, Readonly<I18nCatalog>>> = Object.freeze({
  vi: VI_MESSAGES,
  en: EN_MESSAGES,
  ja: JA_MESSAGES,
  ko: KO_MESSAGES,
  zh: ZH_MESSAGES,
});

const locales = { vi: 'vi-VN', en: 'en-US', ja: 'ja-JP', ko: 'ko-KR', zh: 'zh-CN' } as const;
const availableLanguages = Object.freeze([...SUPPORTED_LANGUAGES]);

/** Narrow a dynamic message ID before passing it to the translator. */
export function isI18nKey(value: string): value is I18nKey {
  return Object.hasOwn(EN_MESSAGES, value);
}

/** Synchronous snapshot for the nearest provider. */
export interface SdI18n {
  readonly availableLanguages: readonly Language[];
  readonly language: Language;
  readonly locale: (typeof locales)[Language];
  readonly messages: Readonly<I18nCatalog>;
  /** Replace each {name} with a string or number. Missing parameters keep their placeholder. */
  readonly t: (key: I18nKey, params?: I18nParams) => string;
}

export function createI18n(
  configured: Language | (() => Record<string, string>),
  translations: SdTranslations,
  inherited?: Readonly<I18nCatalog>,
): SdI18n {
  const language =
    typeof configured === 'string' && availableLanguages.includes(configured) ? configured : 'vi';
  let custom: Record<string, string> | undefined;
  if (typeof configured === 'function') {
    try {
      custom = configured();
    } catch (error) {
      console.warn('[I18n] Custom language fn threw:', error);
    }
  }
  const overrides = translations[language];
  const catalog = inherited ?? I18N_MESSAGES[language];
  const messages = custom || overrides ? Object.freeze({ ...catalog, ...custom, ...overrides }) : catalog;
  const t = (key: I18nKey, params?: I18nParams): string => {
    const message = Object.hasOwn(messages, key) ? messages[key] : undefined;
    const raw = message ?? (isI18nKey(key) ? VI_MESSAGES[key] : key);
    return params
      ? raw.replace(/\{(\w+)\}/g, (match: string, name: string) =>
          Object.hasOwn(params, name) ? String(params[name]) : match,
        )
      : raw;
  };
  return Object.freeze({ language, locale: locales[language], messages, availableLanguages, t });
}
