import { useEffect, useState } from 'react';
import { SdUtilities } from '../../../utilities/extensions/index.js';

/**
 * The files behind the temporary keys. They outlive the field, so a value with a key still has its file when a step of a
 * wizard comes back. A `File` only points to the disk, so an entry costs next to nothing.
 */
const files = new Map<string, File>();
export function keepFile(file: File): string {
  const key = SdUtilities.hash(file);
  files.set(key, file);
  return key;
}
export const localFile = (key: string | number) => (typeof key === 'string' ? files.get(key) : undefined);

/** An address for a file on the computer, for as long as the component is there. */
export function useFileUrl(file: File | undefined, fallback: string | undefined) {
  const [own, setOwn] = useState<{ file: File; url: string }>();
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    // The address belongs to the effect: React can run it twice.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOwn({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return file ? (own?.file === file ? own.url : undefined) : fallback;
}

/** Reads an image file. Undefined when it is not an image the browser can draw. */
export async function readImage(file: File): Promise<HTMLImageElement | undefined> {
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = url;
    });
    return image;
  } catch {
    return undefined;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Types a canvas can write. Others become PNG. */
const writable = new Set(['image/jpeg', 'image/webp', 'image/png']);
/** Makes an image smaller until it has at most this number of pixels. */
export async function shrinkImage(file: File, pixels: number): Promise<File> {
  const image = await readImage(file);
  if (!image || image.naturalWidth * image.naturalHeight <= pixels) return file;
  const ratio = Math.sqrt(pixels / (image.naturalWidth * image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(image.naturalWidth * ratio));
  canvas.height = Math.max(1, Math.floor(image.naturalHeight * ratio));
  const context = canvas.getContext('2d');
  if (!context) return file;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const type = writable.has(file.type) ? file.type : 'image/png';
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9));
  if (!blob) return file;
  const name = type === file.type ? file.name : file.name.replace(/\.[^.]*$/, '') + '.png';
  return new File([blob], name, { type, lastModified: file.lastModified });
}
