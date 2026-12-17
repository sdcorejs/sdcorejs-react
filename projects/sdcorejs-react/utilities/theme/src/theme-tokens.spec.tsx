import { join } from 'node:path';
import { render } from '@testing-library/react';
import { compile } from 'sass';
import { expect, it } from 'vitest';
import { SD_THEME_TOKENS, themeStyle } from '../../../assets/theme.js';
import { SdCoreProvider } from '../../../core/index.js';
import { readSdTokens, SD_COLOR_TOKENS } from '../index.js';

it('lists every color of the stylesheet and the provider, once', () => {
  const { css } = compile(join(import.meta.dirname, '../../../assets/scss/sd-core.scss'));
  const names = [
    ...Array.from(css.matchAll(/--sd-([a-z0-9-]+)\s*:/g), ([, name]) => name!),
    ...Object.keys(themeStyle({ mode: 'light', tokens: SD_THEME_TOKENS.light })).map((key) => key.slice(5)),
  ].filter(
    (name) =>
      !/^(space|radius|font|line-height|shadow|control-height|control-radius|panel-radius|focus-ring-(width|offset))/.test(
        name,
      ) && name !== 'Scheme',
  );
  expect([...SD_COLOR_TOKENS].sort()).toEqual([...new Set(names)].sort());
});

it('reads the nearest provider and leaves out tokens without a value', () => {
  expect(readSdTokens()).toEqual({});
  const { container } = render(
    <SdCoreProvider configuration={{ tokens: { primary: '#123456' } }}>
      <SdCoreProvider configuration={{ theme: 'dark' }}>
        <b>Inner</b>
      </SdCoreProvider>
    </SdCoreProvider>,
  );
  expect(readSdTokens(undefined, ['primary', 'link'])).toEqual({ primary: '#123456' });
  const inner = container.querySelector('.sd-core .sd-core');
  expect(readSdTokens(inner, ['surface']).surface).toBe(SD_THEME_TOKENS.dark.surface);
  expect(readSdTokens(inner, [])).toEqual({});
});
