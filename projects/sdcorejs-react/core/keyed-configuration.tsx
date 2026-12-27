import { createContext, use, useMemo, type ReactNode } from 'react';

interface Keyed {
  key?: string;
}
export interface KeyedConfigurationProps<T> {
  /** One configuration, or several with a `key` each. */
  configuration: T | readonly T[];
  children?: ReactNode;
}

/** A provider for configurations with a key, and the hook that finds one. An inner provider adds to the outer one. */
export function keyedConfiguration<T extends Keyed>(component: string) {
  const Configurations = createContext<readonly T[]>([]);
  function Provider({ configuration, children }: KeyedConfigurationProps<T>) {
    const outer = use(Configurations);
    const value = useMemo(() => {
      const own = [configuration].flat() as T[];
      const keys = own.map(({ key }) => key);
      const twice = keys.find((key, index) => keys.indexOf(key) !== index);
      if (keys.length !== new Set(keys).size)
        throw new Error(`[${component}] Two configurations have the same key: ${String(twice)}`);
      return [...own, ...outer.filter(({ key }) => !keys.includes(key))];
    }, [configuration, outer]);
    return <Configurations value={value}>{children}</Configurations>;
  }
  const useConfiguration = (key: string | undefined) => use(Configurations).find((item) => item.key === key);
  return [Provider, useConfiguration] as const;
}
