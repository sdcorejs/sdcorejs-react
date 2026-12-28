// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/icon/src/icon.component.ts), MIT.
import { useContext, type CSSProperties } from 'react';
import type { Color, Size } from '@sdcorejs/utils/models';
import type { LucideProps } from 'lucide-react';
import type { SdIconSet } from '../../../utilities/models/index.js';
import { findLucide, findMaterial } from '../../../components/icon/src/glyph.js';
import { SD_ICON_CONFIGURATION } from '../../../components/icon/src/icon-config.js';
import { ariaName } from '../../../core/aria-name.js';

/** Pixels of the icon sizes. */
export const SD_ICON_SIZE_MAP: Readonly<Record<Size, number>> = { sm: 16, md: 20, lg: 24 };

export interface SdIconProps {
  /** Material or Lucide name. Without a name nothing is drawn. */
  name?: string | null;
  /** The set of this icon. Defaults to the set of `SdIconProvider`, else Lucide. */
  fontSet?: SdIconSet | null;
  /** `sm`, `md` or `lg`, or a CSS length. `md` by default. */
  size?: Size | (string & {}) | null;
  /** A color of the theme, or any CSS color. The icon takes the color of the text by default. */
  color?: Color | (string & {}) | null;
  /** Stroke of a Lucide icon. */
  strokeWidth?: LucideProps['strokeWidth'] | null;
  /** Keep the stroke at the same width whatever the size of the icon. */
  absoluteStrokeWidth?: boolean | null;
  /** Name for screen readers. An icon without one is decorative and hidden from them. */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string | null;
  /** A class on the outer element. */
  className?: string;
  /** Styles on the outer element. */
  style?: CSSProperties;
}

const colors: readonly string[] = [
  'primary',
  'secondary',
  'info',
  'success',
  'warning',
  'error',
] satisfies Color[];

/** One icon by name, from Lucide or from a Material font the application loads. */
export function SdIcon(props: SdIconProps) {
  const config = useContext(SD_ICON_CONFIGURATION);
  const name = props.name?.trim();
  if (!name) return null;
  const { color, strokeWidth, absoluteStrokeWidth, className, style } = props;
  const label = ariaName(props);
  const size = props.size?.trim() || 'md';
  const fontSet = props.fontSet || config.defaultFontSet;
  const lucide = fontSet === 'lucide' ? findLucide(name, config) : undefined;
  const themed = !!color && colors.includes(color);
  return (
    <span
      className={['sd-icon', 'sd-icon--' + (lucide ? 'lucide' : 'material'), className]
        .filter(Boolean)
        .join(' ')}
      style={
        {
          '--sd-icon-size': Object.hasOwn(SD_ICON_SIZE_MAP, size)
            ? SD_ICON_SIZE_MAP[size as Size] + 'px'
            : size,
          ...(color && !themed && { color }),
          ...style,
        } as CSSProperties
      }
      data-color={themed ? color : undefined}
      data-icon={lucide?.name}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {lucide ? (
        <lucide.icon
          size="100%"
          aria-hidden="true"
          strokeWidth={strokeWidth ?? undefined}
          // The size is a CSS length here. Lucide needs a number for its own absolute stroke.
          nonScalingStroke={absoluteStrokeWidth ?? undefined}
        />
      ) : (
        <span className={'sd-icon__font ' + fontSet} aria-hidden="true">
          {findMaterial(name, config)}
        </span>
      )}
    </span>
  );
}
