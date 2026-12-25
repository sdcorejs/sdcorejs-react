import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { theme } from 'antd';
import { SD_THEME_TOKENS } from '../assets/index.js';
import { SdCoreProvider, useSdConfiguration, useSdI18n, useSdTheme, useSdCore } from './index.js';

function Settings({ id = 'settings' }: { id?: string }) {
  const configuration = useSdConfiguration();
  const active = useSdTheme();
  const { t } = useSdI18n();
  return (
    <output data-testid={id}>
      {[
        configuration.language,
        configuration.timeZone,
        configuration.format.number,
        active.mode,
        active.tokens.primary,
        t('core.common.cancel'),
      ].join('|')}
    </output>
  );
}

function AntProbe() {
  const { token } = theme.useToken();
  return <span>{[token.colorPrimary, token.controlHeight, token.fontSize].join('|')}</span>;
}

describe('SdCoreProvider', () => {
  it('supplies defaults with or without a provider', () => {
    render(
      <>
        <Settings id="bare" />
        <SdCoreProvider>
          <Settings />
        </SdCoreProvider>
      </>,
    );
    expect(screen.getAllByText('vi|local|1,234,567.89|light|#1554d1|Hủy')).toHaveLength(2);
  });

  it.each(['light', 'dark'] as const)('gives Ant controls the SD metrics and surfaces in %s', (mode) => {
    const tokens = SD_THEME_TOKENS[mode];
    let ant: Record<string, unknown> = {};
    function Probe() {
      ant = { ...theme.useToken().token };
      return null;
    }
    render(
      <SdCoreProvider configuration={{ theme: mode }}>
        <Probe />
      </SdCoreProvider>,
    );
    expect(tokens).toMatchObject({ controlHeightSm: 28, controlHeightMd: 36, controlHeightLg: 44 });
    expect(ant).toMatchObject({
      fontFamily: tokens.fontFamily,
      fontSize: tokens.fontSize,
      controlHeightSM: tokens.controlHeightSm,
      controlHeight: tokens.controlHeightMd,
      controlHeightLG: tokens.controlHeightLg,
      borderRadius: tokens.controlRadius,
      colorBgContainer: tokens.surface,
      colorBorder: tokens.borderStrong,
    });
  });

  it('inherits settings without leaking nested overrides or modifying caller objects', () => {
    const tokens = Object.freeze({ primary: '#445566' });
    const configuration = Object.freeze({
      language: 'en',
      timeZone: 'Asia/Ho_Chi_Minh',
      theme: 'dark',
      tokens,
      format: Object.freeze({ number: '1.234.567,89' }),
    } as const);
    render(
      <SdCoreProvider configuration={configuration}>
        <SdCoreProvider configuration={{ language: 'zh', theme: 'light', tokens: { primary: '#334455' } }}>
          <Settings id="child" />
        </SdCoreProvider>
        <Settings />
      </SdCoreProvider>,
    );
    expect(screen.getByTestId('child').textContent).toBe(
      'zh|Asia/Ho_Chi_Minh|1.234.567,89|light|#334455|取消',
    );
    expect(screen.getByTestId('settings').textContent).toBe(
      'en|Asia/Ho_Chi_Minh|1.234.567,89|dark|#445566|Cancel',
    );
    expect(configuration.tokens).toEqual({ primary: '#445566' });
  });

  it('updates CSS, Ant tokens and language in exactly one mounted root', () => {
    const first = render(
      <SdCoreProvider>
        <Settings />
        <AntProbe />
      </SdCoreProvider>,
    );
    render(
      <SdCoreProvider configuration={{ language: 'ko' }}>
        <Settings id="second" />
      </SdCoreProvider>,
    );
    expect(screen.getByText('#1554d1|36|14')).toBeDefined();
    first.rerender(
      <SdCoreProvider
        configuration={{
          language: 'en',
          theme: 'dark',
          timeZone: 'UTC',
          tokens: { primary: '#55ffaa', controlHeightMd: 46, fontSize: 16 },
        }}
      >
        <Settings />
        <AntProbe />
      </SdCoreProvider>,
    );
    expect(screen.getByText('#55ffaa|46|16')).toBeDefined();
    const root = screen.getByTestId('settings').parentElement!;
    expect(root.lang).toBe('en-US');
    expect(root.dataset.sdTheme).toBe('dark');
    expect(root.style.getPropertyValue('--sd-primary')).toBe('#55ffaa');
    expect(root.style.getPropertyValue('--sd-control-height-md')).toBe('46px');
    expect(root.style.getPropertyValue('--sd-surface')).toBe('#16202d');
    expect(screen.getByTestId('second').textContent).toBe('ko|local|1,234,567.89|light|#1554d1|취소');
    first.rerender(
      <SdCoreProvider>
        <Settings />
        <AntProbe />
      </SdCoreProvider>,
    );
    expect(screen.getByText('#1554d1|36|14')).toBeDefined();
    expect(root.dataset.sdTheme).toBe('light');
  });

  it('keeps its snapshot while a configuration written inline says the same', () => {
    const seen = new Set<unknown>();
    function Seen() {
      seen.add(useSdCore());
      return null;
    }
    const page = (primary: string) => (
      <SdCoreProvider
        configuration={{
          language: 'en',
          tokens: { primary },
          translations: { en: { 'core.common.close': 'Shut' } },
        }}
      >
        <Seen />
      </SdCoreProvider>
    );
    const view = render(page('#112233'));
    view.rerender(page('#112233'));
    expect(seen.size).toBe(1);
    view.rerender(page('#445566'));
    expect(seen.size).toBe(2);
    view.rerender(
      <SdCoreProvider configuration={{ language: 'en' }}>
        <Seen />
      </SdCoreProvider>,
    );
    expect(seen.size).toBe(3);
  });

  it('exposes the same snapshots via useSdCore and individual hooks', () => {
    function Snapshot() {
      const core = useSdCore();
      const theme = useSdTheme();
      const config = useSdConfiguration();
      const i18n = useSdI18n();
      return (
        <span>{String(core.theme === theme && core.configuration === config && core.i18n === i18n)}</span>
      );
    }
    render(
      <SdCoreProvider>
        <Snapshot />
      </SdCoreProvider>,
    );
    expect(screen.getByText('true')).toBeDefined();
  });

  it.each(['+07:00', 'Mars/Base', ''])('rejects invalid time zone "%s" during SSR', (timeZone) => {
    expect(() => renderToString(<SdCoreProvider configuration={{ timeZone }} />)).toThrow(
      /ISdCoreConfiguration.timeZone/,
    );
  });

  it.each(['light', 'dark'] as const)(
    'maintains readable default text and primary contrast in %s',
    (mode) => {
      function luminance(hex: string) {
        const linear = (offset: number) => {
          const x = parseInt(hex.slice(offset, offset + 2), 16) / 255;
          return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * linear(1) + 0.7152 * linear(3) + 0.0722 * linear(5);
      }
      const tokens = SD_THEME_TOKENS[mode];
      for (const [fg, bg] of [
        [tokens.text, tokens.surface],
        [tokens.primary, tokens.primaryContrast],
        [tokens.error, tokens.surface],
      ] as const) {
        const a = luminance(fg),
          b = luminance(bg);
        expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});
