// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/icon/src/icon.provider.ts provideSdIcon), MIT.
import { useContext, useMemo, type ReactNode } from 'react';
import { LucideProvider, useLucideContext } from 'lucide-react';
import {
  resolveSdIconConfig,
  SD_ICON_CONFIGURATION,
  type ISdIconConfiguration,
} from '../../../components/icon/src/icon-config.js';

export interface SdIconProviderProps {
  /** Keep it outside the component, or memoize it. */
  readonly configuration?: ISdIconConfiguration;
  readonly children?: ReactNode;
}

/** Set the icon set, the aliases and the tile shape for all components inside. A nested provider adds to the outer one. */
export function SdIconProvider({ configuration, children }: SdIconProviderProps) {
  const outer = useContext(SD_ICON_CONFIGURATION);
  const lucide = useLucideContext();
  const config = useMemo(() => resolveSdIconConfig(configuration, outer), [configuration, outer]);
  const { strokeWidth, absoluteStrokeWidth } = config.lucideConfig;
  return (
    <SD_ICON_CONFIGURATION.Provider value={config}>
      {configuration?.lucideConfig ? (
        // Library icons follow the text size, so Lucide cannot compute an absolute stroke from their size.
        <LucideProvider {...lucide} strokeWidth={strokeWidth} nonScalingStroke={absoluteStrokeWidth}>
          {children}
        </LucideProvider>
      ) : (
        children
      )}
    </SD_ICON_CONFIGURATION.Provider>
  );
}
