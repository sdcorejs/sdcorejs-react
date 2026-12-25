// Adapted from SDCoreJS Angular v19 at 085d4788d (components/image-editor/src/image-editor.source.spec), MIT.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  SdImageEditorFailure,
  sdImageEditorDecode,
  sdImageEditorInspect,
  sdImageEditorLoad,
  sdImageEditorReadHeader,
  sdImageEditorSniffFormat,
} from './image-editor.source.js';
import {
  fakeImages,
  gifOf,
  jpegBytes,
  jpegOf,
  pngBytes,
  pngOf,
  webpBytes,
  webpOf,
} from './image-editor.testing.js';

const LIMITS = { maxSourceSize: 10 * 1024 * 1024, maxSourcePixels: 10_000_000 };
const headerOf = (bytes: readonly number[]) => sdImageEditorReadHeader(new Uint8Array(bytes));
const letters = (value: string) => new TextEncoder().encode(value);

async function failureOf(promise: Promise<unknown>) {
  const error = await promise.then(
    () => undefined,
    (error: unknown) => error,
  );
  expect(error).toBeInstanceOf(SdImageEditorFailure);
  return error as SdImageEditorFailure;
}

afterEach(() => vi.unstubAllGlobals());

describe('the beginning of a file', () => {
  it('names the format from the bytes', () => {
    const sniff = (bytes: readonly number[]) => sdImageEditorSniffFormat(new Uint8Array(bytes));
    expect(sniff(pngBytes())).toBe('image/png');
    expect(sniff(jpegBytes())).toBe('image/jpeg');
    expect(sniff(webpBytes())).toBe('image/webp');
    expect(sdImageEditorSniffFormat(letters('GIF89a'))).toBe('image/gif');
    expect(sdImageEditorSniffFormat(letters('\0\0\0\x18ftypheic'))).toBe('image/heic');
    expect(sdImageEditorSniffFormat(letters('\0\0\0\x18ftypavif'))).toBe('image/avif');
    expect(sdImageEditorSniffFormat(letters('  <svg xmlns="http://www.w3.org/2000/svg"/>'))).toBe(
      'image/svg+xml',
    );
    expect(sdImageEditorSniffFormat(letters('hello'))).toBeNull();
  });

  it('has the size and the alpha channel', () => {
    const size = { width: 1234, height: 567, animated: false };
    const shape = { width: 1234, height: 567 };
    expect(headerOf(pngBytes(shape))).toMatchObject({ format: 'image/png', ...size, hasAlpha: false });
    expect(headerOf(pngBytes({ ...shape, hasAlpha: true })).hasAlpha).toBe(true);
    expect(headerOf(jpegBytes(shape))).toMatchObject({
      width: 1234,
      height: 567,
      hasAlpha: false,
      orientation: 1,
    });
    expect(headerOf(webpBytes({ width: 100_000, height: 3 }))).toMatchObject({ width: 100_000, height: 3 });
    expect(headerOf(webpBytes({ ...shape, hasAlpha: true }))).toMatchObject({ ...size, hasAlpha: true });
  });

  it('is read for the lossy and the lossless kind of WebP', () => {
    const start = [...letters('RIFF....WEBP')];
    // Both hold 14 bits for each side. The lossless one counts from zero.
    const lossy = [
      ...start,
      ...letters('VP8 '),
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0x9d,
      0x01,
      0x2a,
      0xd2,
      0x04,
      0x37,
      0x02,
    ];
    expect(headerOf(lossy)).toMatchObject({ width: 1234, height: 567, hasAlpha: false });
    const bits = (1233 | (566 << 14) | (1 << 28)) >>> 0;
    const packed = [bits & 255, (bits >>> 8) & 255, (bits >>> 16) & 255, bits >>> 24];
    const lossless = [...start, ...letters('VP8L'), 0, 0, 0, 0, 0x2f, ...packed];
    expect(headerOf(lossless)).toMatchObject({ width: 1234, height: 567, hasAlpha: true });
  });

  it('tells moving images', () => {
    expect(headerOf(pngBytes({ isAnimated: true })).animated).toBe(true);
    expect(headerOf(webpBytes({ isAnimated: true })).animated).toBe(true);
  });

  it('has the orientation of a camera in both byte orders', () => {
    expect(headerOf(jpegBytes({ exif: 6 }))).toMatchObject({ orientation: 6, width: 40, height: 20 });
    expect(headerOf(jpegBytes({ exif: 3, isLittle: true })).orientation).toBe(3);
    expect(headerOf(jpegBytes({ exif: 42 })).orientation).toBe(1);
  });

  it('may be broken', () => {
    expect(headerOf([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff, 0x45, 0x78]).format).toBe('image/jpeg');
    for (const bytes of [pngBytes(), jpegBytes({ exif: 6 }), webpBytes()])
      for (let length = 0; length < bytes.length; length++)
        expect(() => headerOf(bytes.slice(0, length))).not.toThrow();
  });
});

describe('before an image is decoded', () => {
  it('refuses other formats and moving images', async () => {
    const codeOf = async (file: Blob) => (await failureOf(sdImageEditorInspect(file, LIMITS))).code;
    expect(await codeOf(gifOf())).toBe('unsupported-format');
    expect(await codeOf(new Blob(['not an image'], { type: 'image/png' }))).toBe('unsupported-format');
    expect(await codeOf(pngOf({ isAnimated: true }))).toBe('animated');
    expect(await codeOf(webpOf({ isAnimated: true }))).toBe('animated');
    expect(await codeOf(new Blob([]))).toBe('decode-failed');
  });

  it('refuses what is over the limits', async () => {
    const { read } = fakeImages();
    const load = (limits: Partial<typeof LIMITS>) =>
      failureOf(sdImageEditorLoad(pngOf(), { ...LIMITS, ...limits }, document));
    expect((await load({ maxSourceSize: 10 })).code).toBe('source-too-large');
    const { code, detail } = await load({ maxSourcePixels: 799 });
    expect({ code, detail }).toEqual({ code: 'source-too-many-pixels', detail: { width: 40, height: 20 } });
    expect(read).not.toHaveBeenCalled();
  });
});

describe('decoding', () => {
  it('leaves the orientation to the browser', async () => {
    const { read, drawings } = fakeImages();
    const { decoded, header } = await sdImageEditorLoad(jpegOf({ exif: 6 }), LIMITS, document);
    expect(header.orientation).toBe(6);
    expect([decoded.width, decoded.height]).toEqual([20, 40]);
    expect(read).toHaveBeenCalledExactlyOnceWith(expect.any(Blob), { imageOrientation: 'from-image' });
    expect(drawings).toEqual([]);
  });

  it('turns the image when the browser did not', async () => {
    const { drawings, closed } = fakeImages();
    const header = { ...headerOf(pngBytes()), orientation: 6 };
    const decoded = await sdImageEditorDecode(pngOf(), header, document);
    expect([decoded.width, decoded.height]).toEqual([20, 40]);
    // A quarter turn clockwise.
    expect(drawings).toEqual([{ size: [20, 40], fills: [], matrix: [0, 1, -1, 0, 20, 0], images: 1 }]);
    expect(closed).toHaveBeenCalledOnce();
  });

  it('asks an older browser again without the option', async () => {
    const { read } = fakeImages();
    read.mockRejectedValueOnce(new TypeError('unknown value'));
    const { decoded } = await sdImageEditorLoad(pngOf(), LIMITS, document);
    expect(decoded.width).toBe(40);
    expect(read).toHaveBeenLastCalledWith(expect.any(Blob));
  });

  it('checks the size that it found', async () => {
    const { read, closed } = fakeImages();
    read.mockResolvedValueOnce({ width: 4000, height: 4000, close: closed });
    const { code } = await failureOf(sdImageEditorLoad(pngOf(), LIMITS, document));
    expect(code).toBe('source-too-many-pixels');
    expect(closed).toHaveBeenCalledOnce();
  });

  it('tells of a file that can not be read', async () => {
    const { read } = fakeImages();
    read.mockRejectedValueOnce(new DOMException('broken', 'InvalidStateError'));
    expect((await failureOf(sdImageEditorLoad(pngOf(), LIMITS, document))).code).toBe('decode-failed');
  });

  it('lets go of the decoded image', async () => {
    const { closed } = fakeImages();
    const { decoded } = await sdImageEditorLoad(pngOf(), LIMITS, document);
    expect(closed).not.toHaveBeenCalled();
    decoded.release();
    expect(closed).toHaveBeenCalledOnce();
  });
});
