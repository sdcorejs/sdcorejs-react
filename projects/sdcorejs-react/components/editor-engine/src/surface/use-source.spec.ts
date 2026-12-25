import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useSource } from './use-source.js';

it('tells a new document from a text of the editor', () => {
  const { result, rerender } = renderHook(({ value }) => useSource(value), {
    initialProps: { value: 'A' },
  });
  const first = result.current[0];
  expect(first).toEqual({ content: 'A' });

  act(() => result.current[1]('AB'));
  rerender({ value: 'AB' });
  expect(result.current[0]).toBe(first);

  rerender({ value: 'Server' });
  expect(result.current[0]).toEqual({ content: 'Server' });
  // The same text as at the start is a new document too.
  act(() => result.current[1]('Server!'));
  rerender({ value: 'Server!' });
  rerender({ value: 'Server' });
  expect(result.current[0]).toEqual({ content: 'Server' });
  rerender({ value: 'A' });
  expect(result.current[0]).toEqual({ content: 'A' });
  expect(result.current[0]).not.toBe(first);
});
