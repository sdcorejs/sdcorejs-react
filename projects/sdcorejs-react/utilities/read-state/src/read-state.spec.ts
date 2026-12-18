import { expect, it } from 'vitest';
import { combineReadStates, type SdReadState } from '../index.js';

it('shows a failed value first, then the search once it has started', () => {
  const value: SdReadState = { operation: 'VALUE', status: 'ready' };
  const search: SdReadState = { operation: 'SEARCH', status: 'loading' };
  const failed: SdReadState = { operation: 'VALUE', status: 'error', error: new Error('Offline') };
  expect(combineReadStates(value, { operation: 'SEARCH', status: 'idle' })).toMatchObject(value);
  expect(combineReadStates(value, search)).toMatchObject(search);
  const state = combineReadStates(failed, { operation: 'SEARCH', status: 'error', error: 'later' });
  expect(state).toMatchObject(failed);
  expect(state.channels.SEARCH).toMatchObject({ error: 'later' });
  expect(Object.isFrozen(state) && Object.isFrozen(state.channels)).toBe(true);
});
