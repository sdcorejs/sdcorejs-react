import { vi } from 'vitest';

/** The browser of the tests can not draw pictures. Each file is a picture of `size`, or none when it has no pixels. */
export function drawPictures(size = { width: 1, height: 1 }) {
  let count = 0;
  const createObjectURL = vi.fn<(file: Blob) => string>(() => 'blob:http://localhost/' + ++count);
  const revokeObjectURL = vi.fn<(url: string) => void>();
  Object.assign(URL, { createObjectURL, revokeObjectURL });
  vi.stubGlobal(
    'Image',
    class {
      onload?: () => void;
      naturalWidth = size.width;
      naturalHeight = size.height;
      set src(url: string) {
        if (url) queueMicrotask(() => this.onload?.());
      }
    },
  );
  return { size, createObjectURL, revokeObjectURL };
}

const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jbp4AAAAASUVORK5CYII=';
export const png = (name = 'image.png') =>
  new File([Uint8Array.from(atob(PIXEL), (letter) => letter.charCodeAt(0))], name, {
    type: 'image/png',
  });
