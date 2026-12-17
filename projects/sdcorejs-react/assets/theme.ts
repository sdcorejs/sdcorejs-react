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

// The SD visual language approved for React. See docs/conventions/react-controls.md.
const dimensions = {
  // The application decides whether to load the webfont. The system stack keeps the same layout.
  fontFamily:
    "'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans', sans-serif",
  fontSize: 14,
  controlHeightSm: 28,
  controlHeightMd: 36,
  controlHeightLg: 44,
  controlHeightCoarse: 44,
  controlRadius: 8,
  panelRadius: 12,
};

/** Core default palettes and dimensions before consumer overrides. */
export const SD_THEME_TOKENS: Readonly<Record<SdThemeMode, SdThemeTokens>> = Object.freeze({
  light: Object.freeze({
    ...dimensions,
    primary: '#1554d1',
    primaryContrast: '#ffffff',
    secondary: '#475569',
    secondaryContrast: '#ffffff',
    info: '#0a5e86',
    infoContrast: '#ffffff',
    success: '#0f6b42',
    successContrast: '#ffffff',
    warning: '#8f4700',
    warningContrast: '#ffffff',
    error: '#b42318',
    errorContrast: '#ffffff',
    text: '#14202e',
    textSecondary: '#475569',
    surface: '#ffffff',
    surfaceMuted: '#f4f6f9',
    border: '#e1e7ee',
    borderStrong: '#8592a6',
  }),
  dark: Object.freeze({
    ...dimensions,
    primary: '#8ab4ff',
    primaryContrast: '#0b1f47',
    secondary: '#a9b6c6',
    secondaryContrast: '#14202e',
    info: '#7ccbf0',
    infoContrast: '#062b3d',
    success: '#6fd3a0',
    successContrast: '#0b2a1b',
    warning: '#f5b567',
    warningContrast: '#3a2205',
    error: '#ff9c92',
    errorContrast: '#4a0e09',
    text: '#e8edf3',
    textSecondary: '#a9b6c6',
    surface: '#16202d',
    surfaceMuted: '#0e1621',
    border: '#2a3747',
    borderStrong: '#6b7a8f',
  }),
});

const families = ['primary', 'secondary', 'info', 'success', 'warning', 'error'] as const;
type Family = (typeof families)[number];
/** Tint background, tint border, text on the tint, status dot, and the solid fill with its text. */
type Roles = Partial<Record<'light' | 'line' | 'dark' | 'dot' | 'solid' | 'solid-contrast', string>>;

// Exact role colors for the default palette. sd-core.scss derives them from an overridden family.
const roles: Readonly<Record<SdThemeMode, Readonly<Record<Family, Roles>>>> = {
  light: {
    primary: { light: '#eaf1fe', line: '#b9d0fb', dark: '#1554d1' },
    secondary: { light: '#ebeff4', line: '#cfd7e1', dark: '#3c4a5c', dot: '#8592a6' },
    info: { light: '#e2f2fa', line: '#b0dbef', dark: '#0a5e86', dot: '#1193cc' },
    success: { light: '#e5f5ec', line: '#b3e0c7', dark: '#0f6b42', dot: '#17a366' },
    warning: { light: '#fef0df', line: '#f8d3a6', dark: '#8f4700', dot: '#e8590c' },
    error: { light: '#fdecea', line: '#f6c5c0', dark: '#b42318', dot: '#c4281c', solid: '#c4281c' },
  },
  dark: {
    primary: {
      light: '#1c3257',
      line: '#34558f',
      dark: '#8ab4ff',
      solid: '#2b66de',
      'solid-contrast': '#ffffff',
    },
    secondary: { light: '#2a3747', line: '#46566b', dark: '#c6d0dc', dot: '#8a98ab' },
    info: { light: '#12344a', line: '#22587a', dark: '#7ccbf0', dot: '#38a9dd' },
    success: { light: '#14362a', line: '#25604a', dark: '#6fd3a0', dot: '#3dbe80' },
    warning: { light: '#3b2a14', line: '#6b4b1f', dark: '#f5b567', dot: '#ff8a3d' },
    error: {
      light: '#3d1f1f',
      line: '#743431',
      dark: '#ff9c92',
      dot: '#f2685c',
      solid: '#cf3f33',
      'solid-contrast': '#ffffff',
    },
  },
};

/** The solid fill and its text. An overridden pair is used as supplied in both modes. */
export function solidColor({ mode, tokens }: SdTheme, family: Family) {
  const base = SD_THEME_TOKENS[mode];
  const contrast = `${family}Contrast` as const;
  const supplied = tokens[family] !== base[family] || tokens[contrast] !== base[contrast];
  const exact = supplied ? {} : roles[mode][family];
  return {
    background: exact.solid ?? tokens[family],
    color: exact['solid-contrast'] ?? tokens[contrast],
  };
}

export function themeStyle({ mode, tokens }: SdTheme): CSSProperties {
  const style: CSSProperties & Record<`--sd-${string}`, string> = { colorScheme: mode };
  for (const [name, value] of Object.entries(tokens)) {
    const key = name.replace(/[A-Z]/g, (char) => '-' + char.toLowerCase());
    style[`--sd-${key}`] = typeof value === 'number' ? `${value}px` : value;
  }
  const base = SD_THEME_TOKENS[mode];
  for (const family of families) {
    if (tokens[family] !== base[family] || tokens[`${family}Contrast`] !== base[`${family}Contrast`])
      continue;
    for (const [role, value] of Object.entries(roles[mode][family])) style[`--sd-${family}-${role}`] = value;
  }
  return style;
}
