import { useState } from 'react';
import { ConfigProvider } from 'antd';
import { render } from '@testing-library/react';
import { SdNavigationProvider } from '../../../core/navigation.js';
import { SdCoreProvider } from '../../../core/index.js';
import { SdServicesProvider } from '../../../services/index.js';
import type { SdPatternConfiguration } from './configurations/pattern.configuration.js';
import { SdPatternProvider } from './configurations/pattern.provider.js';
import { SdPatternRoutes, type SdPatternRoutesProps } from './pattern-routes.component.js';

/** Forgets the role, the records and the settings that the screens keep for the browser tab. */
export function forgetPatterns() {
  for (const key of Object.keys(sessionStorage))
    if (key.startsWith('sd-pattern.')) sessionStorage.removeItem(key);
}

/** The screens at an address, as an application with a router shows them. */
export function openPatterns(
  start: string,
  { configuration, ...routes }: SdPatternRoutesProps & { configuration?: SdPatternConfiguration } = {},
) {
  const opened = [start];
  let go!: (url: string) => void;
  function Application() {
    const [url, setUrl] = useState(start);
    go = setUrl;
    return (
      <SdNavigationProvider
        url={url}
        onNavigate={(next) => {
          opened.push(next);
          setUrl(next);
        }}
      >
        <SdPatternProvider configuration={{ latencyMs: 0, storage: 'none', ...configuration }}>
          <SdPatternRoutes basePath="/pattern" {...routes} />
        </SdPatternProvider>
      </SdNavigationProvider>
    );
  }
  const view = render(
    <SdCoreProvider>
      <ConfigProvider theme={{ token: { motion: false } }}>
        <SdServicesProvider>
          <Application />
        </SdServicesProvider>
      </ConfigProvider>
    </SdCoreProvider>,
  );
  return {
    ...view,
    /** Every address the screens asked for, after the first one. */
    opened,
    url: () => opened.at(-1)!,
    /** The browser goes to another address by itself, for example with Back. */
    browse: (url: string) => go(url),
  };
}
