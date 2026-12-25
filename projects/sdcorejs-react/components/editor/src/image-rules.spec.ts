import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SdEditorImageUploadValidation } from './editor.types.js';
import { drawPictures } from './editor.testing.js';
import { imageProblem } from './image-rules.js';

const JPG = [0xff, 0xd8, 0xff];
function fileOf(bytes: number[], size = bytes.length) {
  const content = new Uint8Array(size);
  content.set(bytes);
  return new File([content], 'upload.bin');
}
const check = (file: File, rules?: SdEditorImageUploadValidation) =>
  imageProblem(file, rules, new AbortController().signal);

describe('imageProblem', () => {
  let browser: ReturnType<typeof drawPictures>;
  beforeEach(() => {
    browser = drawPictures({ width: 640, height: 480 });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('has none for a picture without rules', async () => {
    expect(await check(fileOf(JPG))).toBeUndefined();
    expect(browser.revokeObjectURL).toHaveBeenCalledOnce();
  });

  it('knows a format by its first bytes', async () => {
    const box = (brand: string) => [0, 0, 0, 0, ...[...('ftyp' + brand)].map((c) => c.charCodeAt(0))];
    const signatures: Record<string, number[]> = {
      jpeg: JPG,
      '.png': [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
      webp: [0x52, 0x49, 0x46, 0x46, 10, 0, 0, 0, 0x57, 0x45, 0x42, 0x50],
      gif: [0x47, 0x49, 0x46, 0x38, 0x39, 0x61],
      avif: box('avif'),
      HEIC: box('heic'),
    };
    for (const [format, bytes] of Object.entries(signatures)) {
      expect(await check(fileOf(bytes), { allowedFormats: [format] })).toBeUndefined();
      expect(await check(fileOf(bytes), { allowedFormats: ['svg'] })).toBeDefined();
    }
  });

  it('names the formats that are allowed', async () => {
    const key = 'core.component.editor.image.invalid-format';
    expect(await check(fileOf([1, 2, 3]), { allowedFormats: ['.PNG', 'jpeg'] })).toEqual([
      key,
      { format: '', allowed: 'png, jpg' },
    ]);
    expect(await check(fileOf([1, 2, 3]))).toEqual([
      key,
      { format: '', allowed: 'jpg, png, webp, gif, avif, heic' },
    ]);
    expect(browser.createObjectURL).not.toHaveBeenCalled();
  });

  it('refuses a picture that the browser can not draw', async () => {
    browser.size.width = 0;
    expect(await check(fileOf(JPG))).toEqual([
      'core.component.editor.image.invalid-format',
      { format: 'jpg', allowed: 'jpg, png, webp, gif, avif, heic' },
    ]);
  });

  it('refuses a file that is too large', async () => {
    expect(await check(fileOf(JPG, 2 * 1024 ** 2), { maxSizeMB: 1 })).toEqual([
      'core.component.editor.image.size-exceeded',
      { sizeMB: '2.00', maxSizeMB: 1 },
    ]);
  });

  it('keeps each limit of the width and the height', async () => {
    const size = { width: 640, height: 480 };
    const key = 'core.component.editor.image.';
    expect(await check(fileOf(JPG), { minWidth: 640, maxWidth: 640 })).toBeUndefined();
    expect(await check(fileOf(JPG), { minHeight: 480, maxHeight: 480 })).toBeUndefined();
    expect(await check(fileOf(JPG), { minWidth: 641 })).toEqual([key + 'min-width', { ...size, min: 641 }]);
    expect(await check(fileOf(JPG), { minHeight: 481 })).toEqual([key + 'min-height', { ...size, min: 481 }]);
    expect(await check(fileOf(JPG), { maxWidth: 639 })).toEqual([key + 'max-width', { ...size, max: 639 }]);
    expect(await check(fileOf(JPG), { maxHeight: 479 })).toEqual([key + 'max-height', { ...size, max: 479 }]);
  });
});
