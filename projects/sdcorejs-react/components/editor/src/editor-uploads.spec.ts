import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { SdEditorImageAttributes } from '../../editor-engine/src/engine/editor-engine.models.js';
import { EditorUploads } from './editor-uploads.js';
import { drawPictures, png } from './editor.testing.js';
import type { SdEditorImageConfig, SdEditorUploadFileDetail } from './editor.types.js';

const result = (index = 0): SdEditorUploadFileDetail => ({
  cdn: '/cdn/image-' + index + '.png',
  idOrKey: 'image-' + index,
  name: 'Uploaded ' + index,
});
const flush = async () => {
  for (let index = 0; index < 8; index++) await Promise.resolve();
};
function imagePort() {
  const sources = new Set<string>();
  const inserted: SdEditorImageAttributes[] = [];
  const port = {
    sources,
    inserted,
    activeImageSources: () => new Set(sources),
    insertImage: vi.fn().mockImplementation((attributes: SdEditorImageAttributes) => {
      inserted.push(attributes);
      sources.add(attributes.src);
    }),
    replaceImage: vi.fn().mockImplementation((source: string, attributes: SdEditorImageAttributes) => {
      if (!sources.delete(source)) return false;
      sources.add(attributes.src);
      return true;
    }),
  };
  return port;
}

const released = (src: string) =>
  vi.waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith(src), { timeout: 3000 });

describe('EditorUploads', () => {
  let manager: EditorUploads;
  let browser: ReturnType<typeof drawPictures>;
  let port: ReturnType<typeof imagePort>;
  let config: SdEditorImageConfig;
  let warning: Mock;
  beforeEach(() => {
    browser = drawPictures();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    port = imagePort();
    warning = vi.fn();
    config = { uploadFn: async (files) => files.map((_, index) => result(index)) };
    manager = new EditorUploads(port, () => config, warning);
  });
  afterEach(() => {
    manager.destroy();
    vi.unstubAllGlobals();
  });
  it('keeps a picture in the browser until upload()', async () => {
    const callback = vi.fn().mockImplementation(config.uploadFn!);
    config.uploadFn = callback;
    const file = png();
    await manager.selectFiles([file]);
    expect(callback).not.toHaveBeenCalled();
    expect(port.inserted).toHaveLength(1);
    const temporary = port.inserted[0]!.src;
    expect(temporary.startsWith('blob:')).toBe(true);
    expect(port.inserted[0]!.alt).toBe(file.name);
    expect(port.inserted[0]!.loading).toBe('lazy');
    await manager.upload();
    expect(callback).toHaveBeenCalledExactlyOnceWith([file]);
    expect(port.replaceImage).toHaveBeenCalledExactlyOnceWith(temporary, {
      src: '/cdn/image-0.png',
      id: 'image-0',
      alt: 'Uploaded 0',
      loading: 'lazy',
    });
    expect(URL.revokeObjectURL).not.toHaveBeenCalledWith(temporary);
    await released(temporary);
  });
  it('refuses a file that is no picture, also without rules', async () => {
    await manager.selectFiles([new File(['not an image'], 'fake.png', { type: 'image/png' })]);
    expect(port.insertImage).not.toHaveBeenCalled();
    expect(warning).toHaveBeenCalledWith('core.component.editor.image.invalid-format', expect.anything());
  });
  it('refuses a picture that the browser can not draw', async () => {
    browser.size.width = 0;
    await manager.selectFiles([new File([new Uint8Array([0xff, 0xd8, 0xff])], 'broken.jpg')]);
    expect(port.insertImage).not.toHaveBeenCalled();
    expect(URL.revokeObjectURL).toHaveBeenCalled();
  });
  it('takes none of the files when there are too many', async () => {
    config.maxImagesPerSelection = 1;
    await manager.selectFiles([png('a.png'), png('b.png')]);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(port.insertImage).not.toHaveBeenCalled();
    expect(warning).toHaveBeenCalledWith('core.component.editor.image.max-per-selection', { max: 1 });
  });
  it('keeps to the size of the picture and of the file', async () => {
    config.validation = { minWidth: 2 };
    await manager.selectFiles([png()]);
    expect(port.insertImage).not.toHaveBeenCalled();
    expect(warning).toHaveBeenCalledWith('core.component.editor.image.min-width', expect.anything());
    config.validation = { maxSizeMB: 0 };
    await manager.selectFiles([png()]);
    expect(port.insertImage).not.toHaveBeenCalled();
    expect(warning).toHaveBeenCalledWith('core.component.editor.image.size-exceeded', expect.anything());
  });
  it('uses the name of the file, and loads at once when told so', async () => {
    config.lazyLoad = false;
    config.uploadFn = async () => [{ cdn: '/safe.png', idOrKey: 'key' }];
    const file = png('original.png');
    await manager.selectFiles([file]);
    const src = port.inserted[0]!.src;
    await manager.upload();
    expect(port.replaceImage).toHaveBeenCalledExactlyOnceWith(src, {
      src: '/safe.png',
      id: 'key',
      alt: 'original.png',
      loading: 'eager',
    });
  });
  it('limits the files of a request and the requests at a time', async () => {
    const resolvers: (() => void)[] = [];
    let active = 0;
    let maximum = 0;
    const sizes: number[] = [];
    config.batchSize = 2;
    config.maxConcurrentUploads = 2;
    config.uploadFn = (files) => {
      active++;
      maximum = Math.max(maximum, active);
      sizes.push(files.length);
      return new Promise((resolve) =>
        resolvers.push(() => {
          active--;
          resolve(files.map((_, index) => result(sizes.length * 10 + index)));
        }),
      );
    };
    await manager.selectFiles(Array.from({ length: 5 }, (_, index) => png(index + '.png')));
    const uploading = manager.upload();
    expect(sizes).toEqual([2, 2]);
    resolvers[0]!();
    await flush();
    expect(sizes).toEqual([2, 2, 1]);
    resolvers[1]!();
    resolvers[2]!();
    await uploading;
    expect(maximum).toBe(2);
    expect(port.replaceImage).toHaveBeenCalledTimes(5);
  });
  it('takes at least one file and one request', async () => {
    config.batchSize = 0.5;
    config.maxConcurrentUploads = -2;
    const sizes: number[] = [];
    config.uploadFn = async (files) => {
      sizes.push(files.length);
      return files.map((_, index) => result(index));
    };
    await manager.selectFiles([png('one.png'), png('two.png')]);
    await manager.upload();
    expect(sizes).toEqual([1, 1]);
  });
  it('fails when an answer has another number of details, and sends the files again later', async () => {
    config.uploadFn = async () => [];
    await manager.selectFiles([png()]);
    const src = port.inserted[0]!.src;
    await expect(manager.upload()).rejects.toThrow('Upload failed for 1 image(s)');
    expect(port.replaceImage).not.toHaveBeenCalled();
    expect(port.sources.has(src)).toBe(true);
    expect(URL.revokeObjectURL).not.toHaveBeenCalledWith(src);
    config.uploadFn = async () => [result()];
    await manager.upload();
    expect(port.replaceImage).toHaveBeenCalledTimes(1);
  });
  it('takes nothing of an answer with an unsafe address or a wrong id', async () => {
    await manager.selectFiles([png('one.png'), png('two.png')]);
    config.uploadFn = async () => [result(), { cdn: 'javascript:alert(1)', idOrKey: 'bad' }];
    await expect(manager.upload()).rejects.toThrow('Upload failed for 2 image(s)');
    expect(port.replaceImage).not.toHaveBeenCalled();
    config.uploadFn = async () => [result(), { cdn: '/safe.png', idOrKey: 123 } as never];
    await expect(manager.upload()).rejects.toThrow('Upload failed for 2 image(s)');
    expect(port.replaceImage).not.toHaveBeenCalled();
  });
  it('sends the same files again after a failure', async () => {
    const file = png();
    const callback = vi.fn().mockRejectedValue(new Error('server failure'));
    config.uploadFn = callback;
    await manager.selectFiles([file]);
    await expect(manager.upload()).rejects.toThrow('Upload failed for 1 image(s)');
    expect(callback).toHaveBeenCalledWith([file]);
    callback.mockResolvedValue([result()]);
    await manager.upload();
    expect(callback).toHaveBeenCalledTimes(2);
    expect(port.replaceImage).toHaveBeenCalledTimes(1);
  });
  it('keeps the file of a picture that was not replaced', async () => {
    const file = png();
    const callback = vi.fn().mockResolvedValue([result()]);
    config.uploadFn = callback;
    await manager.selectFiles([file]);
    const src = port.inserted[0]!.src;
    port.replaceImage.mockReturnValue(false);
    await expect(manager.upload()).rejects.toThrow('Upload failed for 1 image(s)');
    expect(port.sources.has(src)).toBe(true);
    expect(URL.revokeObjectURL).not.toHaveBeenCalledWith(src);
    port.replaceImage.mockImplementation((source: string, attributes: SdEditorImageAttributes) => {
      port.sources.delete(source);
      port.sources.add(attributes.src);
      return true;
    });
    await manager.upload();
    expect(callback).toHaveBeenCalledTimes(2);
    expect(callback.mock.calls[1]![0]).toEqual([file]);
    await released(src);
    expect(port.sources.has('/cdn/image-0.png')).toBe(true);
  });
  it('lets go of a file whose picture is gone', async () => {
    await manager.selectFiles([png()]);
    const src = port.inserted[0]!.src;
    port.replaceImage.mockImplementation(() => {
      port.sources.delete(src);
      return false;
    });
    await manager.upload();
    await released(src);
    expect(port.sources.has(src)).toBe(false);
  });
  it('does not send a picture that was removed', async () => {
    const callback = vi.fn().mockResolvedValue([result()]);
    config.uploadFn = callback;
    await manager.selectFiles([png()]);
    const src = port.inserted[0]!.src;
    port.sources.delete(src);
    await manager.upload();
    expect(callback).not.toHaveBeenCalled();
    await released(src);
  });
  it('ignores the answer for a picture that was removed meanwhile', async () => {
    let resolve!: (value: SdEditorUploadFileDetail[]) => void;
    config.uploadFn = () =>
      new Promise((done) => {
        resolve = done;
      });
    await manager.selectFiles([png()]);
    const src = port.inserted[0]!.src;
    const uploading = manager.upload();
    port.sources.delete(src);
    resolve([result()]);
    await uploading;
    expect(port.replaceImage).not.toHaveBeenCalled();
    await released(src);
  });
  it('ignores an answer for an earlier document', async () => {
    let resolve!: (value: SdEditorUploadFileDetail[]) => void;
    config.uploadFn = () =>
      new Promise((done) => {
        resolve = done;
      });
    await manager.selectFiles([png()]);
    const src = port.inserted[0]!.src;
    const uploading = manager.upload();
    manager.invalidateSource();
    port.sources.clear();
    resolve([result()]);
    await uploading;
    expect(port.replaceImage).not.toHaveBeenCalled();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith(src);
  });
  it('ignores an answer that comes while nobody may write, and sends the files later', async () => {
    let resolve!: (value: SdEditorUploadFileDetail[]) => void;
    config.uploadFn = () =>
      new Promise((done) => {
        resolve = done;
      });
    await manager.selectFiles([png()]);
    const src = port.inserted[0]!.src;
    const uploading = manager.upload();
    manager.invalidateWork();
    resolve([result()]);
    await uploading;
    expect(port.replaceImage).not.toHaveBeenCalled();
    expect(URL.revokeObjectURL).not.toHaveBeenCalledWith(src);
    config.uploadFn = async () => [result()];
    await manager.upload();
    expect(port.replaceImage).toHaveBeenCalledTimes(1);
  });
  it('sends pictures that came meanwhile with the next call', async () => {
    let resolve!: (value: SdEditorUploadFileDetail[]) => void;
    const callback = vi.fn().mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    config.uploadFn = callback;
    await manager.selectFiles([png('first.png')]);
    const first = manager.upload();
    await manager.selectFiles([png('later.png')]);
    resolve([result()]);
    await first;
    expect(port.replaceImage).toHaveBeenCalledTimes(1);
    callback.mockResolvedValue([result(1)]);
    await manager.upload();
    expect(port.replaceImage).toHaveBeenCalledTimes(2);
    expect(callback.mock.calls[1]![0][0].name).toBe('later.png');
  });
  it('sends at once in the immediate mode, and says when that failed', async () => {
    let notify!: () => void;
    const called = new Promise<void>((resolve) => {
      notify = resolve;
    });
    config.uploadMode = 'immediate';
    config.batchSize = 2;
    config.uploadFn = async () => {
      notify();
      throw new Error('request failed');
    };
    await manager.selectFiles([png('one.png'), png('two.png')]);
    await called;
    await flush();
    expect(warning).toHaveBeenCalledWith('core.component.editor.image.upload-failed');
    expect(port.replaceImage).not.toHaveBeenCalled();
    config.uploadFn = async (files) => files.map((_, index) => result(index));
    await manager.upload();
    expect(port.replaceImage).toHaveBeenCalledTimes(2);
  });
  it('lets go of everything at the end', async () => {
    let resolve!: (value: SdEditorUploadFileDetail[]) => void;
    config.uploadFn = () =>
      new Promise((done) => {
        resolve = done;
      });
    await manager.selectFiles([png()]);
    const src = port.inserted[0]!.src;
    const uploading = manager.upload();
    manager.destroy();
    manager.destroy();
    resolve([result()]);
    await uploading;
    expect(port.replaceImage).not.toHaveBeenCalled();
    expect(browser.revokeObjectURL.mock.calls.filter(([url]) => url === src)).toHaveLength(1);
    await manager.selectFiles([png()]);
    expect(port.insertImage).toHaveBeenCalledTimes(1);
  });
  it('inserts nothing when the editor goes away during a check', async () => {
    const selecting = manager.selectFiles([png()]);
    manager.destroy();
    await selecting;
    expect(port.insertImage).not.toHaveBeenCalled();
  });
  it('refuses the temporary address as an answer', async () => {
    await manager.selectFiles([png()]);
    const temporary = port.inserted[0]!.src;
    config.uploadFn = async () => [{ cdn: temporary, idOrKey: 'temporary' }];
    await expect(manager.upload()).rejects.toThrow('Upload failed for 1 image(s)');
    expect(port.replaceImage).not.toHaveBeenCalled();
    expect(URL.revokeObjectURL).not.toHaveBeenCalledWith(temporary);
  });
  it('waits for the request of an earlier document', async () => {
    let resolveOld!: (value: SdEditorUploadFileDetail[]) => void;
    const callback = vi.fn().mockImplementation(
      () =>
        new Promise((done) => {
          resolveOld = done;
        }),
    );
    config.uploadFn = callback;
    await manager.selectFiles([png('old.png')]);
    const old = manager.upload();
    manager.invalidateSource();
    port.sources.clear();
    await manager.selectFiles([png('new.png')]);
    callback.mockResolvedValue([result(2)]);
    const fresh = manager.upload();
    resolveOld([result(1)]);
    await old;
    await fresh;
    expect(callback).toHaveBeenCalledTimes(2);
    expect(port.replaceImage).toHaveBeenCalledTimes(1);
    expect(port.sources.has('/cdn/image-2.png')).toBe(true);
  });
});
