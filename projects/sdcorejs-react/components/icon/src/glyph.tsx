import { useContext, type ReactNode } from 'react';
import type { MaterialIconFontSet } from '@sdcorejs/utils/models';
import { CircleQuestionMark } from 'lucide-react';
import {
  lucideKey,
  SD_ICON_CONFIGURATION,
  type ISdIconResolvedConfiguration,
  type SdIconShape,
} from './icon-config.js';
import { SdLucideGlyph } from './lucide.js';
import { SD_LUCIDE_ICONS } from './lucide-names.js';

const own = <T,>(table: Readonly<Record<string, T>>, key: string): T | undefined =>
  Object.hasOwn(table, key) ? table[key] : undefined;

/** The Lucide icon of a Material or Lucide name. An unknown name gives a question mark instead of raw text. */
export function findLucide(name: string, config: ISdIconResolvedConfiguration) {
  const alias = own(config.lucideAliases, name) ?? name;
  const icon = own(config.lucideIcons, lucideKey(alias)) ?? own(SD_LUCIDE_ICONS, alias);
  return icon ? { icon, name: alias } : { icon: CircleQuestionMark, name: 'unknown' };
}

/** The ligature a Material font draws for a Material or Lucide name. */
export const findMaterial = (name: string, config: ISdIconResolvedConfiguration) =>
  own(config.materialAliases, name) ?? name;

function NamedGlyph({ name, fontSet }: { name: string; fontSet?: MaterialIconFontSet | 'lucide' | null }) {
  const config = useContext(SD_ICON_CONFIGURATION);
  const set = fontSet || config.defaultFontSet;
  return set === 'lucide' ? (
    <SdLucideGlyph {...findLucide(name, config)} />
  ) : (
    <span className={set}>{findMaterial(name, config)}</span>
  );
}

/**
 * A named decorative icon or a custom node. Names render Lucide icons by default, or the set of `SdIconProvider`.
 * `fontSet` names a Material font the application loads instead.
 */
export function glyph(value: ReactNode, fontSet?: MaterialIconFontSet | 'lucide' | null): ReactNode {
  if (value == null || value === '' || typeof value === 'boolean') return null;
  return typeof value === 'string' ? <NamedGlyph name={value} fontSet={fontSet} /> : value;
}

/** Tile of a decorative icon: the choice of the component, else of `SdIconProvider`. */
export function useIconShape(shape?: SdIconShape | null): SdIconShape {
  const { defaultShape } = useContext(SD_ICON_CONFIGURATION);
  return shape ?? defaultShape;
}
