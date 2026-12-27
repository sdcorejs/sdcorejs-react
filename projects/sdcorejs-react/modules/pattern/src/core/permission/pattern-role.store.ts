// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/core/permission/pattern-role.store), MIT.
import { ValueChannel, type SdValueObserver } from '../../../../../services/subscription.js';
import { readSessionValue, writeSessionValue } from '../session-state.js';
import { PATTERN_ROLES, type PatternRole } from './pattern-permission.js';

const ROLE_KEY = 'sd-pattern.role';

const readRole = (): PatternRole => {
  const stored = readSessionValue<string>(ROLE_KEY, 'admin');
  return PATTERN_ROLES.find((role) => role.value === stored)?.value ?? 'admin';
};

/** Sample role of the pattern screens, kept for the browser tab. The permission source of the screens reads it. */
export class PatternRoleStore {
  readonly #role = new ValueChannel<PatternRole>(readRole());

  get role(): SdValueObserver<PatternRole> {
    return this.#role;
  }

  set(role: PatternRole): void {
    this.#role.next(role);
    writeSessionValue(ROLE_KEY, role);
  }
}
