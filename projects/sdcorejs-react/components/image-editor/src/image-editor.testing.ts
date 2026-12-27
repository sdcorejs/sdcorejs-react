import { vi } from 'vitest';
import type { SdImageEditorFormat } from './image-editor.model.js';

// The browser of the tests can neither read, draw nor write an image. These files have the beginning of a real one,
// and the canvas writes down what it is asked to do. The browser checks look at the pixels.

const text = (value: string) => Array.from(value, (letter) => letter.charCodeAt(0));
const u32 = (value: number) => [value >>> 24, (value >>> 16) & 255, (value >>> 8) & 255, value & 255];
const blob = (bytes: readonly number[], type: string) => new Blob([new Uint8Array(bytes)], { type });

interface ImageShape {
  readonly width?: number;
  readonly height?: number;
  readonly hasAlpha?: boolean;
  readonly isAnimated?: boolean;
}
const SHAPE = { width: 40, height: 20, hasAlpha: false, isAnimated: false };

export function pngBytes(shape: ImageShape = {}): number[] {
  const { width, height, hasAlpha, isAnimated } = { ...SHAPE, ...shape };
  const chunk = (name: string, data: number[]) => [...u32(data.length), ...text(name), ...data, 0, 0, 0, 0];
  return [
    ...[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    ...chunk('IHDR', [...u32(width), ...u32(height), 8, hasAlpha ? 6 : 2, 0, 0, 0]),
    ...(isAnimated ? chunk('acTL', [0, 0, 0, 2, 0, 0, 0, 0]) : []),
    ...chunk('IDAT', []),
  ];
}
export function jpegBytes(shape: ImageShape & { exif?: number; isLittle?: boolean } = {}): number[] {
  const { width, height, exif, isLittle } = { ...SHAPE, ...shape };
  const order = (bytes: number[]) => (isLittle ? [...bytes].reverse() : bytes);
  const tiff = [
    ...[...text(isLittle ? 'II' : 'MM'), ...order([0, 42]), ...order([0, 0, 0, 8])],
    // One entry: the orientation, as a short number.
    ...[...order([0, 1]), ...order([1, 0x12]), ...order([0, 3]), ...order([0, 0, 0, 1])],
    ...[...order([0, exif ?? 1]), 0, 0, 0, 0, 0, 0],
  ];
  const segment = (marker: number, data: number[]) => [0xff, marker, 0, data.length + 2, ...data];
  return [
    ...[0xff, 0xd8],
    ...(exif === undefined ? [] : segment(0xe1, [...text('Exif'), 0, 0, ...tiff])),
    ...segment(0xc0, [8, height >> 8, height & 255, width >> 8, width & 255, 3]),
  ];
}
export function webpBytes(shape: ImageShape = {}): number[] {
  const { width, height, hasAlpha, isAnimated } = { ...SHAPE, ...shape };
  const size = (value: number) =>
    u32(value - 1)
      .reverse()
      .slice(0, 3);
  const flags = (hasAlpha ? 0x10 : 0) | (isAnimated ? 0x02 : 0);
  return [
    ...[...text('RIFF'), 32, 0, 0, 0, ...text('WEBPVP8X'), 10, 0, 0, 0, flags, 0, 0, 0],
    ...[...size(width), ...size(height)],
  ];
}

export const pngOf = (shape?: ImageShape) => blob(pngBytes(shape), 'image/png');
export const jpegOf = (shape?: Parameters<typeof jpegBytes>[0]) => blob(jpegBytes(shape), 'image/jpeg');
export const webpOf = (shape?: ImageShape) => blob(webpBytes(shape), 'image/webp');
export const gifOf = () => blob([...text('GIF89a'), 1, 0, 1, 0, 0, 0, 0], 'image/gif');

/** One drawing of a canvas. */
export interface Drawing {
  readonly size: readonly [width: number, height: number];
  /** The color of each rectangle that fills it. */
  readonly fills: string[];
  matrix: readonly number[];
  images: number;
}

/** Reads, draws and writes in place of the browser. `vi.restoreAllMocks()` takes it away. */
export function fakeImages({
  writes = ['image/jpeg', 'image/png', 'image/webp'] as readonly SdImageEditorFormat[],
  isTransparent = false,
} = {}) {
  const drawings: Drawing[] = [];
  const encoded: { readonly type: string; readonly quality: number | undefined }[] = [];
  const closed = vi.fn();
  const read = vi.fn(async (source: Blob) => {
    const bytes = new Uint8Array(await source.arrayBuffer());
    const { sdImageEditorReadHeader } = await import('./image-editor.source.js');
    const { width = 0, height = 0, orientation } = sdImageEditorReadHeader(bytes);
    const isTurned = orientation > 4;
    return { width: isTurned ? height : width, height: isTurned ? width : height, close: closed };
  });
  vi.stubGlobal('createImageBitmap', read);
  const contexts = new WeakMap<HTMLCanvasElement, object>();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    if (contexts.has(this)) return contexts.get(this) as never;
    const drawing: Drawing = { size: [this.width, this.height], fills: [], matrix: [], images: 0 };
    const context = {
      ...{ fillStyle: '', imageSmoothingEnabled: false, imageSmoothingQuality: 'low' },
      clearRect: () => undefined,
      fillRect() {
        drawing.fills.push(this.fillStyle);
      },
      setTransform(...matrix: number[]) {
        if (!drawing.images) drawing.matrix = matrix;
      },
      drawImage() {
        if (!drawing.images++) drawings.push(drawing);
      },
      getImageData: () => ({ data: [0, 0, 0, isTransparent ? 0 : 255] }),
    };
    contexts.set(this, context);
    return context as never;
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
    this: HTMLCanvasElement,
    done,
    type = 'image/png',
    quality,
  ) {
    const shape = { width: this.width, height: this.height };
    if (shape.width > 1) encoded.push({ type, quality: quality as number | undefined });
    const real = writes.includes(type as SdImageEditorFormat) ? type : 'image/png';
    const write = { 'image/jpeg': jpegOf, 'image/webp': webpOf }[real] ?? pngOf;
    setTimeout(() => done(write(shape)));
  });
  return { drawings, encoded, closed, read };
}
