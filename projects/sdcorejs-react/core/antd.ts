import { theme, type ThemeConfig } from 'antd';
import en from 'antd/locale/en_US.js';
import ja from 'antd/locale/ja_JP.js';
import ko from 'antd/locale/ko_KR.js';
import vi from 'antd/locale/vi_VN.js';
import zh from 'antd/locale/zh_CN.js';
import type { Language } from '@sdcorejs/utils/models';
import type { SdTheme, SdThemeTokens } from '../assets/theme.js';

// The public locale subpaths expose a CommonJS wrapper in native Node ESM.
function unwrap(locale: typeof en | { default: typeof en }): typeof en {
  return 'default' in locale ? locale.default : locale;
}

export const antLocales: Record<Language, typeof en> = {
  vi: unwrap(vi),
  en: unwrap(en),
  ja: unwrap(ja),
  ko: unwrap(ko),
  zh: unwrap(zh),
};

// Ant derives shades from its seed even for the base dark colors. Keep those shades
// for interactions while matching Core's actual palette on both sides of the adapter.
function withCorePalette(derive: typeof theme.defaultAlgorithm): typeof theme.defaultAlgorithm {
  return (seed) => ({
    ...derive(seed),
    colorPrimary: seed.colorPrimary,
    colorSuccess: seed.colorSuccess,
    colorError: seed.colorError,
    colorWarning: seed.colorWarning,
    colorInfo: seed.colorInfo,
    colorLink: seed.colorPrimary,
  });
}

const algorithms = {
  light: withCorePalette(theme.defaultAlgorithm),
  dark: withCorePalette(theme.darkAlgorithm),
};

export function antTheme({ mode, tokens }: SdTheme, overrides: Partial<SdThemeTokens>): ThemeConfig {
  const defaultBlue = !overrides.primary && !overrides.primaryContrast;
  const token: ThemeConfig['token'] = {
    colorPrimary: tokens.primary,
    colorTextLightSolid: tokens.primaryContrast,
    colorSuccess: tokens.success,
    colorError: tokens.error,
    colorWarning: tokens.warning,
    colorInfo: tokens.info,
    colorText: tokens.text,
    colorTextSecondary: tokens.textSecondary,
    colorBgContainer: tokens.surface,
    colorBgLayout: tokens.surfaceMuted,
    colorBorder: tokens.borderStrong,
    colorBorderSecondary: tokens.border,
    fontFamily: tokens.fontFamily,
    fontSize: tokens.fontSize,
    controlHeight: tokens.controlHeightMd,
    controlHeightSM: tokens.controlHeightSm,
    controlHeightLG: tokens.controlHeightLg,
    borderRadius: tokens.controlRadius,
    borderRadiusLG: tokens.panelRadius,
  };
  return {
    algorithm: algorithms[mode],
    token,
    components: {
      // Keep primary text readable on dark filled buttons. Only solid commands
      // use Ant's blue preset there, with white text on the deeper shade.
      Button: {
        primaryColor: tokens.primaryContrast,
        colorTextLightSolid: mode === 'dark' && defaultBlue ? '#fff' : tokens.primaryContrast,
        // Preserve Ant's derived colors unless a default interaction needs higher contrast.
        ...(defaultBlue && mode === 'light' && { colorPrimaryHover: '#176fe8' }),
        ...(defaultBlue && mode === 'dark' && { colorPrimaryActive: '#4096ff' }),
      },
      Tooltip: { colorTextLightSolid: '#fff' },
    },
  };
}
