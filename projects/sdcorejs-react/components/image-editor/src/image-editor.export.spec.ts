// Adapted from SDCoreJS Angular v19 at 085d4788d (components/image-editor/src/image-editor.export.spec), MIT.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  sdImageEditorClampQuality,
  sdImageEditorEncodableFormats,
  sdImageEditorEncode,
  sdImageEditorExport,
  sdImageEditorFileName,
  sdImageEditorFormatBytes,
  sdImageEditorRender,
} from './image-editor.export.js';
import type { SdImageEditorFormat } from './image-editor.model.js';
import { SdImageEditorFailure } from './image-editor.source.js';
import { sdImageEditorInitialEdits, sdImageEditorOperate } from './image-editor.state.js';
import { fakeImages } from './image-editor.testing.js';

const SIZE = { width: 40, height: 20 };
const RULES = { allowUpscale: false, maxPixels: 16_777_216, maxSide: 16_384 };
const plain = sdImageEditorInitialEdits(SIZE, null);
const request = (format: SdImageEditorFormat = 'image/png') => ({
  ...{ source: { image: document.createElement('canvas'), ...SIZE }, edits: plain, output: SIZE },
  ...{ format, quality: 0.9, background: 'teal' },
});
const canvasOf = () => Object.assign(document.createElement('canvas'), SIZE);

afterEach(() => vi.unstubAllGlobals());

describe('drawing the result', () => {
  it('uses the edits and the size of the result', () => {
    const { drawings } = fakeImages();
    sdImageEditorRender(document, request());
    const edits = {
      ...sdImageEditorOperate(plain, 'rotate-cw', SIZE, RULES),
      crop: { x: 0, y: 10, width: 20, height: 20 },
    };
    sdImageEditorRender(document, { ...request(), edits, output: { width: 10, height: 10 } });
    expect(drawings).toEqual([
      { size: [40, 20], fills: [], matrix: [1, 0, 0, 1, 0, 0], images: 1 },
      // A quarter turn, 10 pixels up, half as large.
      { size: [10, 10], fills: [], matrix: [0, 0.5, -0.5, 0, 10, -5], images: 1 },
    ]);
  });

  it('puts a color under the image for JPEG only', async () => {
    const { drawings, encoded } = fakeImages();
    for (const format of ['image/jpeg', 'image/png', 'image/webp'] as const)
      await sdImageEditorExport(document, request(format));
    expect(drawings.map(({ fills }) => fills)).toEqual([['white', 'teal'], [], []]);
    expect(encoded).toEqual([
      { type: 'image/jpeg', quality: 0.9 },
      { type: 'image/png', quality: undefined },
      { type: 'image/webp', quality: 0.9 },
    ]);
  });

  it('fails when the browser gives no canvas', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(() => sdImageEditorRender(document, request())).toThrow(
      expect.objectContaining({ code: 'render-failed' }),
    );
  });
});

describe('writing the result', () => {
  it('does not call PNG something else', async () => {
    // This is what a browser does that can not write WebP.
    fakeImages({ writes: ['image/png'] });
    const wanted = { code: 'format-unsupported', detail: 'image/png' };
    await expect(sdImageEditorEncode(canvasOf(), 'image/webp', 0.9)).rejects.toMatchObject(wanted);
  });

  it('names the format when the browser does not', async () => {
    const { pngBytes } = await import('./image-editor.testing.js');
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) =>
      done(new Blob([new Uint8Array(pngBytes())])),
    );
    const { blob } = await sdImageEditorEncode(canvasOf(), 'image/png', 1);
    expect(blob.type).toBe('image/png');
  });

  it('fails without data, and lets go of the canvas', async () => {
    fakeImages();
    const created = vi.spyOn(document, 'createElement');
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => done(null));
    const made = request();
    created.mockClear();
    const error = await sdImageEditorExport(document, made).catch((error: unknown) => error);
    expect(error).toBeInstanceOf(SdImageEditorFailure);
    expect(error).toMatchObject({ code: 'encode-failed' });
    expect(created).toHaveBeenCalledOnce();
    expect(created.mock.results[0]!.value).toMatchObject({ width: 0, height: 0 });
  });

  it('knows what the browser can write, and asks it once', async () => {
    fakeImages({ writes: ['image/png', 'image/jpeg'] });
    const page = document.implementation.createHTMLDocument();
    const formats = await sdImageEditorEncodableFormats(page);
    expect([...formats]).toEqual(['image/jpeg', 'image/png']);
    expect(await sdImageEditorEncodableFormats(page)).toBe(formats);
  });
});

describe('names and numbers', () => {
  it('names the file after the format that was written', () => {
    expect(sdImageEditorFileName('holiday.HEIC', 'image/jpeg')).toBe('holiday.jpg');
    expect(sdImageEditorFileName('scan.final.png', 'image/webp')).toBe('scan.final.webp');
    expect(sdImageEditorFileName('report.v1', 'image/png')).toBe('report.v1.png');
    expect(sdImageEditorFileName('  ', 'image/png')).toBe('image.png');
    expect(sdImageEditorFileName(undefined, 'image/jpeg')).toBe('image.jpg');
  });

  it('writes sizes in the language of the user', () => {
    expect(sdImageEditorFormatBytes(830, 'en-US')).toBe('830 B');
    expect(sdImageEditorFormatBytes(250 * 1024, 'en-US')).toBe('250 KB');
    expect(sdImageEditorFormatBytes(1.25 * 1024 * 1024, 'en-US')).toBe('1.3 MB');
    expect(sdImageEditorFormatBytes(1.25 * 1024 * 1024, 'vi-VN')).toBe('1,3 MB');
  });

  it('keeps the quality in its range', () => {
    expect([0, 0.5, 2, NaN, undefined].map(sdImageEditorClampQuality)).toEqual([0.01, 0.5, 1, 0.92, 0.92]);
  });
});
