import type { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { keyedConfiguration } from './keyed-configuration.js';

interface Settings {
  key?: string;
  text: string;
}
const [Provider, useSettings] = keyedConfiguration<Settings>('Provider');

describe('keyedConfiguration', () => {
  it('finds the one with the key, also of an outer provider', () => {
    const wrapper = ({ children }: { children?: ReactNode }) => (
      <Provider
        configuration={[{ text: 'outer' }, { key: 'a', text: 'outer a' }, { key: 'b', text: 'outer b' }]}
      >
        <Provider configuration={{ key: 'a', text: 'inner a' }}>{children}</Provider>
      </Provider>
    );
    const find = (key?: string) => renderHook(() => useSettings(key), { wrapper }).result.current;
    expect(find()).toEqual({ text: 'outer' });
    expect(find('a')).toEqual({ key: 'a', text: 'inner a' });
    expect(find('b')).toEqual({ key: 'b', text: 'outer b' });
    expect(find('c')).toBeUndefined();
  });

  it('refuses two with the same key', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const mount = (...keys: (string | undefined)[]) =>
      renderHook(() => useSettings(undefined), {
        wrapper: ({ children }) => (
          <Provider configuration={keys.map((key) => ({ key, text: '' }))}>{children}</Provider>
        ),
      });
    expect(() => mount('same', 'same')).toThrow('Two configurations have the same key: same');
    expect(() => mount(undefined, undefined)).toThrow('same key: undefined');
  });
});
