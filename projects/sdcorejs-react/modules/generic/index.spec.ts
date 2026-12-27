import { expect, it } from 'vitest';
import * as generic from './index.js';

it('gives the application the provider, the screens and three functions', () => {
  expect(Object.keys(generic).sort()).toEqual([
    'SdGenericProvider',
    'SdGenericRoutes',
    'sdGenericRoute',
    'sdGenericUrl',
    'validateSdGenericSchema',
  ]);
});
