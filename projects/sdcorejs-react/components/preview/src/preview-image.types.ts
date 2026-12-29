// Adapted from SDCoreJS Angular v19 at 085d4788d (components/preview/src/preview-image/preview-image.types.ts), MIT.
import type { Ref } from 'react';

/** An address, a file, or one of them with a name and texts. Files that are not images are left out. */
export type PreviewItem =
  | string
  | File
  | {
      url?: string;
      file?: File;
      name?: string;
      /** Text over the image. */
      caption?: string;
      /** What the image shows, for a screen reader. Defaults to the name. */
      alt?: string;
    };

/** An item the viewer shows. */
export interface NormalizedImage {
  /** Stays the same while the item is in the list. */
  id: string;
  source: string | File;
  name: string;
  /** Size of a file in bytes. 0 for an address. */
  size: number;
  caption?: string;
  alt?: string;
}

/** Where the small images stand. `dots` fits up to eight images. */
export type ThumbnailPosition = 'bottom' | 'right' | 'left' | 'top' | 'dots' | 'none';
/** `light` takes the surfaces of the application. */
export type PreviewTheme = 'dark' | 'light';

export interface SdPreviewImageRef {
  goTo(index: number): void;
  /** One image on or back. */
  updateCurrentImage(direction: 1 | -1): void;
  zoomIn(): void;
  zoomOut(): void;
  /** Takes back zoom, rotation and position. */
  fitToScreen(): void;
  rotate(direction: 'left' | 'right'): void;
  downloadCurrent(): void;
  /** Fills the window, or returns to the size before. */
  toggleFullscreen(): void;
  /** Loads the image on show again. */
  retryActive(): void;
  /** Moves the focus to it. */
  focus(): void;
}

export interface SdPreviewImageProps {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdPreviewImageRef>;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  items?: readonly PreviewItem[] | null;
  /** The image a new list starts with. */
  startIndex?: number;
  /** Shows while there is no image, and names the viewer. */
  title?: string;
  thumbnailPosition?: ThumbnailPosition;
  showToolbar?: boolean;
  downloadable?: boolean;
  zoomable?: boolean;
  /** Goes from the last image to the first. */
  loop?: boolean;
  theme?: PreviewTheme;
  /** Takes the focus at the start, so the keys work at once. */
  autoFocus?: boolean;
  onActiveIndexChange?: (index: number) => void;
  onDownload?: (event: { index: number; item: NormalizedImage }) => void;
  onImageError?: (event: { index: number; reason: string }) => void;
}
