import type { SdFormGenericPage } from '../../models/form-generic-schema.model.js';
import type { PaletteTranslate } from './builder-palette.js';

/** The title of a page, or "Page 2" for one without. */
export const pageLabel = (
  page: Pick<SdFormGenericPage, 'id' | 'label'>,
  pages: readonly Pick<SdFormGenericPage, 'id'>[],
  t: PaletteTranslate,
): string =>
  page.label ||
  t('core.component.form-generic.page', { number: pages.findIndex(({ id }) => id === page.id) + 1 });
