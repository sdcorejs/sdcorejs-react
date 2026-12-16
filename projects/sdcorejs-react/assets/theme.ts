import { theme } from 'antd';
import type { CSSProperties } from 'react';

/** Light and dark Ant Design modes. The hosting app controls the active mode. */
export type SdThemeMode = 'light' | 'dark';

/** CSS colors and font family, with all numeric dimensions in pixels. */
export interface SdThemeTokens {
  readonly primary: string;
  readonly primaryContrast: string;
  readonly secondary: string;
  readonly secondaryContrast: string;
  readonly info: string;
  readonly infoContrast: string;
  readonly success: string;
  readonly successContrast: string;
  readonly warning: string;
  readonly warningContrast: string;
  readonly error: string;
  readonly errorContrast: string;
  readonly text: string;
  readonly textSecondary: string;
  readonly surface: string;
  readonly surfaceMuted: string;
  readonly border: string;
  readonly borderStrong: string;
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly controlHeightSm: number;
  readonly controlHeightMd: number;
  readonly controlHeightLg: number;
  readonly controlHeightCoarse: number;
  readonly controlRadius: number;
  readonly panelRadius: number;
}

export interface SdTheme {
  readonly mode: SdThemeMode;
  readonly tokens: SdThemeTokens;
}

// Keep the CSS-only controls in step with the installed Ant Design version.
const light = theme.getDesignToken();
const dark = theme.getDesignToken({ algorithm: theme.darkAlgorithm });
const dimensions = {
  fontFamily: light.fontFamily,
  fontSize: light.fontSize,
  controlHeightSm: light.controlHeightSM,
  controlHeightMd: light.controlHeight,
  controlHeightLg: light.controlHeightLG,
  controlHeightCoarse: 44,
  controlRadius: light.borderRadius,
  panelRadius: light.borderRadiusLG,
};

/** Core default palettes and dimensions before consumer overrides. */
export const SD_THEME_TOKENS: Readonly<Record<SdThemeMode, SdThemeTokens>> = Object.freeze({
  light: Object.freeze({
    ...dimensions,
    // Ant's deeper blue keeps small white button text above 4.5:1.
    primary: dark.colorPrimary,
    primaryContrast: '#ffffff',
    secondary: '#5c6270',
    secondaryContrast: '#ffffff',
    info: '#006a6a',
    infoContrast: '#ffffff',
    success: '#2e7d32',
    successContrast: '#ffffff',
    warning: '#a66300',
    warningContrast: '#ffffff',
    error: '#ba1a1a',
    errorContrast: '#ffffff',
    // Opaque equivalents of Ant text on the default surface for color-mix and contrast checks.
    text: '#1f1f1f',
    textSecondary: '#595959',
    surface: light.colorBgContainer,
    surfaceMuted: light.colorBgLayout,
    border: light.colorBorderSecondary,
    borderStrong: light.colorBorder,
  }),
  dark: Object.freeze({
    ...dimensions,
    primary: '#69b1ff',
    primaryContrast: '#001d66',
    secondary: '#c1c6d7',
    secondaryContrast: '#2b303d',
    info: '#4cdada',
    infoContrast: '#003737',
    success: '#7fd48a',
    successContrast: '#00390f',
    warning: '#ffb95c',
    warningContrast: '#472a00',
    error: '#ffb4ab',
    errorContrast: '#690005',
    text: '#dcdcdc',
    textSecondary: '#adadad',
    surface: dark.colorBgContainer,
    surfaceMuted: dark.colorFillSecondary,
    border: dark.colorBorderSecondary,
    borderStrong: dark.colorBorder,
  }),
});

export function themeStyle({ mode, tokens }: SdTheme): CSSProperties {
  const style: CSSProperties & Record<`--sd-${string}`, string> = { colorScheme: mode };
  for (const [name, value] of Object.entries(tokens)) {
    const key = name.replace(/[A-Z]/g, (char) => '-' + char.toLowerCase());
    style[`--sd-${key}`] = typeof value === 'number' ? `${value}px` : value;
  }
  return style;
}
