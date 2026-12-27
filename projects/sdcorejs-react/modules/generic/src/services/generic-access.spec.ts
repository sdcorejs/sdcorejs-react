import { describe, expect, it } from 'vitest';
import { SdPermissionService, type SdPermissionState } from '../../../permission/index.js';
import type { SdGenericDefaultAction } from '../models/index.js';
import { SdGenericScope } from '../registry/generic-scope.js';
import { genericAccess } from './generic-access.js';

const permissionOf = (...codes: string[]): SdPermissionState => ({
  service: { isLoaded: () => true } as unknown as SdPermissionService,
  loaded: true,
  hasPermission: (code) => codes.includes(String(code)),
});
const accessOf = (permission: SdPermissionState | null, hiddenDefaults?: SdGenericDefaultAction[]) =>
  genericAccess(
    new SdGenericScope({}, hiddenDefaults ? [{ module: 'tms', entity: 'order', hiddenDefaults }] : []),
    permission,
    'tms',
    'order',
  );

describe('what the user may do', () => {
  it('asks the code of the module, the entity and the action', () => {
    const access = accessOf(permissionOf('TMS_ORDER_C_GENERIC_LIST'));
    expect(access.can('list')).toBe(true);
    expect(access.can('update')).toBe(false);
  });

  it('allows an action when the code is granted and the entity does not hide it', () => {
    const access = accessOf(permissionOf('TMS_ORDER_C_GENERIC_CREATE', 'TMS_ORDER_C_GENERIC_DELETE'), [
      'delete',
    ]);
    expect(access.allows('create')).toBe(true);
    expect(access.allows('delete')).toBe(false);
    expect(access.can('delete')).toBe(true);
    expect(access.allows('update')).toBe(false);
  });

  it('never hides the list and the configuration', () => {
    const access = accessOf(null, ['list', 'configuration'] as unknown as SdGenericDefaultAction[]);
    expect(access.allows('list')).toBe(true);
    expect(access.allows('configuration')).toBe(true);
  });

  it('asks the code of an action of the application, and allows one without a code', () => {
    const access = accessOf(permissionOf('APPROVE'));
    expect(access.canCode('APPROVE')).toBe(true);
    expect(access.canCode('REJECT')).toBe(false);
    expect(access.canCode(undefined)).toBe(true);
  });

  it('allows everything that is not hidden while the checks are off', () => {
    const access = accessOf(null, ['import']);
    expect(access.loaded).toBe(true);
    expect(access.allows('delete')).toBe(true);
    expect(access.canCode('ANY')).toBe(true);
    expect(access.allows('import')).toBe(false);
  });
});
