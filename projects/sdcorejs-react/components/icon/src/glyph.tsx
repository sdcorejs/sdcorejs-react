import type { ReactNode } from 'react';
import type { MaterialIconFontSet } from '@sdcorejs/utils/models';
import { CircleQuestionMark } from 'lucide-react';
import { SdLucideGlyph } from './lucide.js';
import { SD_LUCIDE_ALIASES, SD_LUCIDE_ICONS } from './lucide-names.js';

/** Lucide name of an icon name: a Material name maps through the aliases of Angular `SdIcon`, a Lucide name stays. */
export const lucideName = (name: string): string => SD_LUCIDE_ALIASES[name] ?? name;

/**
 * A named decorative icon or a custom node. Names render Lucide icons by default; an unknown name shows a question mark
 * instead of raw text. `fontSet` names a Material font the application loads instead.
 */
export function glyph(value: ReactNode, fontSet?: MaterialIconFontSet | 'lucide' | null): ReactNode {
  if (value == null || value === '' || typeof value === 'boolean') return null;
  if (typeof value !== 'string') return value;
  if (fontSet && fontSet !== 'lucide') return <span className={fontSet}>{value}</span>;
  const name = lucideName(value);
  const icon = SD_LUCIDE_ICONS[name];
  return icon ? (
    <SdLucideGlyph icon={icon} name={name} />
  ) : (
    <SdLucideGlyph icon={CircleQuestionMark} name="unknown" />
  );
}
