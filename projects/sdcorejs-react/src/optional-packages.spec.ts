import { existsSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { loadPrism } from '../components/code-editor/src/highlighter.js';
import { loadEditor } from '../components/editor-engine/src/surface/editor-loader.js';
import { loadPdfjs } from '../components/preview/src/pdf/pdf-engine.js';
import { SdExcelService } from '../services/excel/index.js';

const missing = vi.hoisted(() => (name: string) => () => {
  throw new Error(`Cannot find package '${name}'`);
});
vi.mock('@tiptap/core', missing('@tiptap/core'));
vi.mock('exceljs', missing('exceljs'));
vi.mock('pdfjs-dist/legacy/build/pdf.mjs', missing('pdfjs-dist'));
vi.mock('prismjs', missing('prismjs'));

const messageOf = (load: () => Promise<unknown>) =>
  load().then(
    () => 'loaded',
    (error: Error) => error.message,
  );
const root = 'https://github.com/sdcorejs/sdcorejs-react/blob/main/';

// The package has no guides in it, so the name of a file alone leads nowhere.
it.each([
  ['tiptap', loadEditor],
  ['prismjs', loadPrism],
  ['pdfjs-dist', () => loadPdfjs({})],
  ['exceljs', () => new SdExcelService().generateTemplate({ columns: [{ field: 'code', title: 'Code' }] })],
])('names the missing package %s and the address of its guide', async (name, load) => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const message = await messageOf(load);
  expect(message).toContain(name);
  const [address = ''] = /https:\S+/.exec(message) ?? [];
  expect(address.startsWith(root)).toBe(true);
  expect(existsSync(address.slice(root.length))).toBe(true);
});

it('writes to the console why no PDF opens', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  await messageOf(() => loadPdfjs({}));
  expect(warn).toHaveBeenCalledWith(
    '[SdPreviewPdf]',
    expect.objectContaining({ message: expect.stringContaining('pdfjs-dist') as string }),
  );
});
