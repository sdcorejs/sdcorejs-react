import { createContext, use, useMemo, type ReactNode } from 'react';
import type { ISdUploadFileConfiguration } from './upload-file.types.js';

const Configurations = createContext<readonly ISdUploadFileConfiguration[]>([]);

export interface SdUploadFileProviderProps {
  /** One configuration, or several with a `key` each. */
  // The arguments belong to the application. A list can hold configurations with different ones.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  configuration: ISdUploadFileConfiguration<any> | readonly ISdUploadFileConfiguration<any>[];
  children?: ReactNode;
}
/** Tells every upload field below how to send, read and save files. An inner provider adds to the outer one. */
export function SdUploadFileProvider({ configuration, children }: SdUploadFileProviderProps) {
  const outer = use(Configurations);
  const value = useMemo(() => {
    const own = [configuration].flat() as ISdUploadFileConfiguration[];
    const keys = own.map(({ key }) => key);
    const twice = keys.find((key, index) => keys.indexOf(key) !== index);
    if (keys.length !== new Set(keys).size)
      throw new Error('[SdUploadFile] Two configurations have the same key: ' + String(twice));
    return [...own, ...outer.filter(({ key }) => !keys.includes(key))];
  }, [configuration, outer]);
  return <Configurations value={value}>{children}</Configurations>;
}
export const useUploadConfiguration = (key: string | undefined) =>
  use(Configurations).find((item) => item.key === key);
