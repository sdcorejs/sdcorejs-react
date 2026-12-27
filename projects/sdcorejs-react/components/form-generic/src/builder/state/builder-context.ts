import { createContext, use, useCallback, useSyncExternalStore } from 'react';
import { useSdI18n } from '../../../../../core/index.js';
import type { I18nKey } from '../../../../../i18n/index.js';
import type { BuilderDrag } from './builder-drag.js';
import type { PaletteTranslate } from './builder-palette.js';
import type { FormBuilderStore } from './builder-store.js';

export interface BuilderContextValue {
  store: FormBuilderStore;
  drag: BuilderDrag;
  /** Removes an element. Asks first when that affects others. */
  remove(this: void, id: string): void;
  openVariables(this: void): void;
  openValidations(this: void): void;
  openShortcuts(this: void): void;
}
export const BuilderContext = createContext<BuilderContextValue | null>(null);

export function useBuilder(): BuilderContextValue {
  const builder = use(BuilderContext);
  if (!builder) throw new Error('[SdFormBuilder] This part belongs in a SdFormBuilder.');
  return builder;
}
/**
 * A value of the store. The component renders again when that value changes, so select what it shows and no more:
 * a drag changes the state with every step of the pointer.
 */
export function useBuilderValue<T>(select: (store: FormBuilderStore) => T): T {
  const { store } = useBuilder();
  const read = () => select(store);
  return useSyncExternalStore(store.subscribe, read, read);
}

const TEXTS = 'core.component.form-builder.';
type NameOf<K> = K extends `core.component.form-builder.${infer Name}` ? Name : never;
export type BuilderTextName = NameOf<I18nKey>;
/** A text of the builder, by the end of its key. */
export type BuilderText = (name: BuilderTextName, params?: Record<string, string | number>) => string;

export function useBuilderText(): { tx: BuilderText; t: PaletteTranslate } {
  const { t } = useSdI18n();
  const tx = useCallback<BuilderText>((name, params) => t((TEXTS + name) as I18nKey, params), [t]);
  return { tx, t: t as PaletteTranslate };
}
