import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { ConfigProvider } from 'antd';
import { isValidTimeZone } from '@sdcorejs/utils/fns';
import { SD_THEME_TOKENS, themeStyle, type SdTheme } from '../assets/theme.js';
import type { ISdCoreConfiguration, SdResolvedConfiguration } from '../configurations/configuration.js';
import { createI18n, type SdI18n, type SdTranslations } from '../i18n/i18n.js';
import { antLocales, antTheme } from './antd.js';

export interface SdCoreProviderProps {
  readonly configuration?: ISdCoreConfiguration;
  readonly children?: ReactNode;
}

/** Read-only snapshot scoped to a provider and safe to use without one. */
export interface SdCore {
  readonly configuration: SdResolvedConfiguration;
  readonly theme: SdTheme;
  readonly i18n: SdI18n;
}

const defaults: SdCore = Object.freeze({
  configuration: Object.freeze({
    language: 'vi',
    timeZone: 'local',
    format: Object.freeze({ number: '1,234,567.89' }),
    translations: Object.freeze({}),
    theme: 'light',
    tokens: Object.freeze({}),
  }),
  theme: Object.freeze({ mode: 'light', tokens: SD_THEME_TOKENS.light }),
  i18n: createI18n('vi', {}),
});

const CoreContext = createContext<SdCore>(defaults);

function resolveCore(parent: SdCore, input: ISdCoreConfiguration = {}): SdCore {
  const base = parent.configuration;
  const timeZone = input.timeZone ?? base.timeZone;
  if (timeZone !== 'local' && !isValidTimeZone(timeZone)) {
    throw new RangeError(
      `[@sdcorejs/react] Invalid ISdCoreConfiguration.timeZone "${timeZone}". Use an IANA id or "local".`,
    );
  }

  const translations: { -readonly [L in keyof SdTranslations]: SdTranslations[L] } = { ...base.translations };
  for (const language of parent.i18n.availableLanguages) {
    const changes = input.translations?.[language];
    if (changes) translations[language] = Object.freeze({ ...translations[language], ...changes });
  }
  const language = input.language ?? base.language;
  const i18n =
    input.language === undefined && !input.translations?.[base.language]
      ? parent.i18n
      : createI18n(language, translations, input.language === undefined ? parent.i18n.messages : undefined);

  const mode = input.theme ?? base.theme;
  const tokens = Object.freeze({
    ...base.tokens,
    ...Object.fromEntries(Object.entries(input.tokens ?? {}).filter(([, value]) => value !== undefined)),
  });
  const theme = Object.freeze({ mode, tokens: Object.freeze({ ...SD_THEME_TOKENS[mode], ...tokens }) });
  const configuration = Object.freeze({
    timeZone,
    language: i18n.language,
    format: Object.freeze({ number: input.format?.number ?? base.format.number }),
    translations: Object.freeze(translations),
    theme: mode,
    tokens,
  });
  return Object.freeze({ configuration, theme, i18n });
}

/**
 * Scope Core settings and Ant Design to a subtree. Change settings by replacing configuration.
 * @throws RangeError for a time zone unsupported by the current runtime.
 */
export function SdCoreProvider({ configuration, children }: SdCoreProviderProps) {
  const parent = useSdCore();
  const core = useMemo(() => resolveCore(parent, configuration), [parent, configuration]);
  const theme = useMemo(() => antTheme(core.theme, core.configuration.tokens), [core]);
  return (
    <CoreContext.Provider value={core}>
      <ConfigProvider locale={antLocales[core.i18n.language]} theme={theme}>
        <div
          className="sd-core"
          lang={core.i18n.locale}
          data-sd-theme={core.theme.mode}
          style={themeStyle(core.theme)}
        >
          {children}
        </div>
      </ConfigProvider>
    </CoreContext.Provider>
  );
}

/** Read the current settings, theme and translator, or Core defaults outside a provider. */
export function useSdCore(): SdCore {
  return useContext(CoreContext);
}

/** Read normalized settings including the effective language and time zone. */
export function useSdConfiguration(): SdResolvedConfiguration {
  return useSdCore().configuration;
}

/** Read the active mode and fully resolved tokens. */
export function useSdTheme(): SdTheme {
  return useSdCore().theme;
}

/** Read the active Core translator and locale. */
export function useSdI18n(): SdI18n {
  return useSdCore().i18n;
}
