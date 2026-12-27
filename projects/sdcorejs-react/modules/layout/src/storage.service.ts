// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/services/storage), MIT. The entries keep the names of
// Angular, so both can run at one address.
import type { SdStorage, SdStorageService } from '../../../services/storage/index.js';
import type { SdLayoutContext, SdLayoutStorageNamespace } from './layout.configuration.js';
import type { SdLayoutChildrenMenu } from './menu/menu.model.js';
import { getMenuStableKey } from './menu/menu.utils.js';

/** What a sidebar remembers. Version 4 shares the entry of version 3. */
export interface SdLayoutVersionState {
  readonly activeGroupKey?: string;
  readonly locked?: boolean;
  readonly collapsed?: boolean;
}
export type SdLayoutVersion = 1 | 2 | 3;

const KEYS = {
  isShowSidebar: 'cb07c316-ed6d-4620-9e92-53dbef6aa983',
  menuLockStatus: '2c2f4816-18b3-4ec3-8177-7b90bff036c3',
  lastActiveMenuGroupId: '2e6961d0-3380-4a94-a6a1-38837560cd96',
  pinnedMenuGroup: 'e81da122-5dab-4250-b309-64197fb19d44',
  pinnedMenuKeys: '4bdc7f80-9ff4-4fe0-908f-6c9f7fe4100a',
  recentMenuKeys: 'fb989dc1-f6e7-4b62-a611-861a8f214a51',
  versionStates: 'ca8e4261-fbd4-4209-af88-2dbe278c1a1b',
  currentContext: 'f628621f-7d5d-4f22-b40d-4cc5bf0fa7ae',
} as const;
interface Values {
  isShowSidebar: boolean;
  menuLockStatus: boolean;
  lastActiveMenuGroupId: string;
  pinnedMenuGroup: SdLayoutChildrenMenu;
  pinnedMenuKeys: string[];
  recentMenuKeys: string[];
  versionStates: Record<string, SdLayoutVersionState>;
  currentContext: SdLayoutContext;
}
type Handles = { readonly [Name in keyof Values]: SdStorage<Values[Name]> };

export const isFilled = (value: unknown): value is string => typeof value === 'string' && !!value.trim();
const keysOf = (value: unknown): string[] =>
  Array.isArray(value) ? [...new Set(value.filter(isFilled))] : [];

/** The four fields of a context that are kept. Null when a value has another form. */
export function contextOf(value: unknown): SdLayoutContext | null {
  if (!value || typeof value !== 'object') return null;
  const { id, title, subtitle, avatar } = value as Record<string, unknown>;
  if (!isFilled(id) || !isFilled(title)) return null;
  return {
    id,
    title,
    ...(typeof subtitle === 'string' && { subtitle }),
    ...(typeof avatar === 'string' && { avatar }),
  };
}

/** What the layout keeps in this browser: pins, recent pages, the form of the sidebar and the context. */
export class SdLayoutStorageService {
  readonly #storage: SdStorageService;
  readonly #source: SdLayoutStorageNamespace | undefined;
  #open?: { readonly namespace: string | undefined; readonly handles: Handles };

  constructor(storage: SdStorageService, namespace?: SdLayoutStorageNamespace) {
    this.#storage = storage;
    this.#source = namespace;
  }

  /** Whose entries are in use now. Undefined without `storageNamespace`, and while nobody is known. */
  resolvedNamespace(): string | undefined {
    const name = typeof this.#source === 'function' ? this.#source() : this.#source;
    return isFilled(name) ? name.trim() : undefined;
  }

  /**
   * Forget everything of the current user. Call it at the sign-out, before the user is forgotten: `storageNamespace` is
   * asked at this moment.
   */
  clear(): void {
    for (const handle of Object.values(this.#handles)) handle.remove();
  }

  get pinnedKeys(): string[] {
    const { pinnedMenuKeys, pinnedMenuGroup } = this.#handles;
    if (pinnedMenuKeys.has()) return keysOf(pinnedMenuKeys.get());
    // Early releases kept whole entries.
    const children: unknown = pinnedMenuGroup.get()?.children;
    return Array.isArray(children) ? keysOf(children.map((menu) => getMenuStableKey(menu))) : [];
  }
  set pinnedKeys(keys: readonly string[]) {
    this.#handles.pinnedMenuKeys.set(keysOf(keys));
  }
  get recentKeys(): string[] {
    return keysOf(this.#handles.recentMenuKeys.get());
  }
  set recentKeys(keys: readonly string[]) {
    this.#handles.recentMenuKeys.set(keysOf(keys));
  }

  /** Version 1: whether the panel stays open. */
  get locked(): boolean {
    return this.#handles.menuLockStatus.get() !== false;
  }
  set locked(locked: boolean) {
    this.#handles.menuLockStatus.set(locked);
  }
  /** Version 1: the module that was open last. */
  get lastGroup(): string {
    const id = this.#handles.lastActiveMenuGroupId.get();
    return isFilled(id) ? id : '';
  }
  set lastGroup(id: string) {
    this.#handles.lastActiveMenuGroupId.set(id);
  }

  versionState(version: SdLayoutVersion): SdLayoutVersionState {
    return this.#handles.versionStates.get()?.[version] ?? {};
  }
  patchVersionState(version: SdLayoutVersion, patch: SdLayoutVersionState): void {
    const { versionStates } = this.#handles;
    const states = versionStates.get() ?? {};
    versionStates.set({ ...states, [version]: { ...states[version], ...patch } });
  }

  readContext(): SdLayoutContext | null {
    return contextOf(this.#handles.currentContext.get());
  }
  /** Read it from the browser again. Another tab may have changed it, and a write can fail without an error. */
  refreshContext(): SdLayoutContext | null {
    return contextOf(this.#handles.currentContext.refresh());
  }
  writeContext(context: SdLayoutContext): void {
    const kept = contextOf(context);
    if (kept) this.#handles.currentContext.set(kept);
  }

  // The user is often known only after the layout was made, and can change without a new page.
  get #handles(): Handles {
    const namespace = this.resolvedNamespace();
    if (this.#open && this.#open.namespace === namespace) return this.#open.handles;
    // This only lets go of the entries. They wait for the return of their user.
    for (const handle of Object.values(this.#open?.handles ?? {})) handle.destroy();
    const handles = Object.fromEntries(
      Object.entries(KEYS).map(([name, key]) => [name, this.#storage.create(key, { namespace })]),
    ) as unknown as Handles;
    this.#open = { namespace, handles };
    return handles;
  }
}
