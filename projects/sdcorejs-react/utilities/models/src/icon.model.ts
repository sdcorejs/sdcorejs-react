import type { MaterialIconFontSet } from '@sdcorejs/utils/models';

/** Material icon fonts. The application loads the font. */
export type SdMaterialIconSet = MaterialIconFontSet;
/** Icon sets accepted by `fontSet`. Without a font, components draw their built-in icons. */
export type SdIconSet = SdMaterialIconSet | 'lucide';
