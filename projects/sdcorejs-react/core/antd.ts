import { theme, type ThemeConfig } from 'antd';
import en from 'antd/locale/en_US.js';
import ja from 'antd/locale/ja_JP.js';
import ko from 'antd/locale/ko_KR.js';
import vi from 'antd/locale/vi_VN.js';
import zh from 'antd/locale/zh_CN.js';
import type { Language } from '@sdcorejs/utils/models';
import { solidColor, type SdTheme } from '../assets/theme.js';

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

export function antTheme(active: SdTheme): ThemeConfig {
  const { mode, tokens } = active;
  const { background: solid, color: onSolid } = solidColor(active, 'primary');
  // Ant renders popups in the body, outside the Core root, so pass values instead of CSS variables.
  const shadow = {
    light: {
      sm: '0 1px 2px rgba(20,32,46,.06)',
      md: '0 8px 24px -6px rgba(20,32,46,.18), 0 2px 6px rgba(20,32,46,.08)',
      lg: '0 24px 56px -12px rgba(20,32,46,.32)',
    },
    dark: {
      sm: 'none',
      md: '0 12px 28px -6px rgba(0,0,0,.6)',
      lg: '0 24px 56px -12px rgba(0,0,0,.7)',
    },
  }[mode];
  // Opaque mixes follow any CSS color an application supplies.
  const mix = (color: string, percent: number) =>
    `color-mix(in srgb, ${color} ${percent}%, ${tokens.surface})`;
  const onSurface = (percent: number) => mix(tokens.text, percent);
  const tint = mix(tokens.primary, mode === 'dark' ? 22 : 9);
  const muted = onSurface(mode === 'dark' ? 10 : 8);
  const choice = { colorPrimary: solid, colorPrimaryHover: solid, colorWhite: onSolid };
  const editor = {
    borderRadiusLG: tokens.controlRadius,
    borderRadiusSM: tokens.controlRadius,
    activeShadow: 'none',
    errorActiveShadow: 'none',
    warningActiveShadow: 'none',
    hoverBorderColor: tokens.textSecondary,
    activeBorderColor: tokens.primary,
  };
  const token: ThemeConfig['token'] = {
    colorPrimary: tokens.primary,
    colorTextLightSolid: tokens.primaryContrast,
    colorSuccess: tokens.success,
    colorError: tokens.error,
    colorWarning: tokens.warning,
    colorInfo: tokens.info,
    colorText: tokens.text,
    colorTextHeading: tokens.text,
    colorTextSecondary: tokens.textSecondary,
    colorTextTertiary: tokens.textSecondary,
    colorTextPlaceholder: mode === 'dark' ? tokens.textSecondary : onSurface(68),
    colorTextDisabled: mode === 'dark' ? tokens.textSecondary : onSurface(68),
    colorIcon: tokens.textSecondary,
    colorIconHover: tokens.text,
    colorBgContainer: tokens.surface,
    colorBgElevated: tokens.surface,
    colorBgLayout: tokens.surfaceMuted,
    colorBgContainerDisabled: muted,
    colorBgSpotlight: mode === 'dark' ? '#2a3747' : '#14202e',
    colorBgMask: mode === 'dark' ? 'rgba(0,0,0,.6)' : 'rgba(20,32,46,.45)',
    colorBorder: tokens.borderStrong,
    colorBorderSecondary: tokens.border,
    colorBorderDisabled: tokens.border,
    colorSplit: tokens.border,
    colorPrimaryBorder: tokens.primary,
    controlItemBgHover: onSurface(5),
    controlItemBgActive: tint,
    controlItemBgActiveHover: tint,
    fontFamily: tokens.fontFamily,
    fontSize: tokens.fontSize,
    controlHeight: tokens.controlHeightMd,
    controlHeightSM: tokens.controlHeightSm,
    controlHeightLG: tokens.controlHeightLg,
    borderRadius: tokens.controlRadius,
    borderRadiusSM: 6,
    borderRadiusLG: tokens.panelRadius,
    boxShadow: shadow.lg,
    boxShadowSecondary: shadow.md,
    boxShadowTertiary: shadow.sm,
    lineWidthFocus: 2,
  };
  return {
    algorithm: algorithms[mode],
    token,
    components: {
      Button: {
        primaryColor: onSolid,
        colorTextLightSolid: onSolid,
        contentFontSizeLG: 15,
        contentFontSizeSM: 13,
        fontWeight: 500,
        borderRadiusLG: tokens.controlRadius,
        borderRadiusSM: tokens.controlRadius,
      },
      Checkbox: { ...choice, borderRadiusSM: 4 },
      Radio: { ...choice, dotSize: 6, radioSize: 16 },
      Switch: {
        ...choice,
        colorTextQuaternary: tokens.borderStrong,
        colorTextTertiary: tokens.textSecondary,
        handleBg: '#ffffff',
        trackPadding: 2,
      },
      Input: editor,
      Select: {
        ...editor,
        activeOutlineColor: 'transparent',
        multipleItemBg: muted,
        optionSelectedBg: tint,
        optionSelectedColor: tokens.text,
        optionSelectedFontWeight: 500,
        optionHeight: tokens.controlHeightMd,
        optionPadding: '8px 10px',
        optionLineHeight: '20px',
      },
      Table: {
        headerBg: onSurface(3),
        headerColor: tokens.textSecondary,
        headerSplitColor: 'transparent',
        rowHoverBg: onSurface(3),
        rowSelectedBg: tint,
        rowSelectedHoverBg: tint,
        cellPaddingBlockSM: 8,
        cellPaddingInlineSM: 12,
        fontWeightStrong: 500,
      },
      Tree: {
        ...choice,
        colorBgContainer: 'transparent',
        titleHeight: 32,
        borderRadius: 6,
        nodeHoverBg: onSurface(5),
        nodeSelectedBg: tint,
        nodeSelectedColor: tokens.primary,
      },
      Modal: { titleFontSize: 18, titleLineHeight: 26 / 18 },
      Drawer: { fontSizeLG: 18, lineHeightLG: 26 / 18 },
      Popover: { borderRadiusLG: tokens.panelRadius },
      Tooltip: { colorTextLightSolid: '#fff', borderRadius: 6, fontSize: 13 },
    },
  };
}
