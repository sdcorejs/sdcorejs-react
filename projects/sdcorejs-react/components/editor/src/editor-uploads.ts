// Adapted from SDCoreJS Angular v19 at 085d4788d (components/editor/src/upload-manager), MIT.
import type { I18nKey } from '../../../i18n/index.js';
import { sdSanitizeEditorHtml } from '../../../utilities/extensions/index.js';
import type { SdEditorEngine } from '../../editor-engine/src/engine/editor-engine.js';
import type { SdEditorImageAttributes } from '../../editor-engine/src/engine/editor-engine.models.js';
import type { SdEditorImageConfig, SdEditorUploadFileDetail } from './editor.types.js';
import { imageProblem } from './image-rules.js';

export type EditorImages = Pick<SdEditorEngine, 'insertImage' | 'activeImageSources' | 'replaceImage'>;
type Entry = readonly [src: string, file: File];

/** Between a picture and its upload in the `immediate` mode, in ms. More pictures of this time go along. */
const GATHER = 50;
/** The browser may be loading a picture again that a change beside it has drawn anew. In ms. */
const STILL_LOADING = 1000;

const atLeastOne = (value: number | undefined, fallback: number) =>
  Number.isFinite(value) ? Math.max(1, Math.floor(value!)) : fallback;
const loadingOf = ({ lazyLoad }: SdEditorImageConfig) => (lazyLoad === false ? 'eager' : 'lazy');
const isText = (value: unknown): value is string => typeof value === 'string';

/** The picture that the backend saved. Its address goes into the document, so it has to be a safe one. */
function saved(
  detail: SdEditorUploadFileDetail | undefined,
  file: File,
  config: SdEditorImageConfig,
): SdEditorImageAttributes {
  const { cdn, idOrKey, name = file.name } = { ...detail };
  if (!isText(cdn) || !cdn.trim() || /^\s*blob:/i.test(cdn) || !isText(idOrKey) || !isText(name))
    throw new Error('The answer has no address or no id for a picture.');
  const image = document.implementation.createHTMLDocument().createElement('img');
  image.setAttribute('src', cdn);
  if (sdSanitizeEditorHtml(image.outerHTML) !== image.outerHTML)
    throw new Error('The address of a picture is not safe.');
  return { src: cdn, id: idOrKey, alt: name, loading: loadingOf(config) };
}

/**
 * The pictures of one editor that are only in the browser so far. An answer that comes after the document was replaced
 * does nothing. The request itself goes on, because it belongs to the application.
 */
export class EditorUploads {
  readonly #pending = new Map<string, File>();
  /** Aborted as soon as what runs is about an earlier document. */
  #work = new AbortController();
  #running: { signal: AbortSignal; result: Promise<void> } | undefined;
  #timer: ReturnType<typeof setTimeout> | undefined;
  /** Pictures came while others were on their way in the `immediate` mode. */
  #again = false;

  constructor(
    private readonly images: EditorImages,
    private readonly config: () => SdEditorImageConfig,
    private readonly warn: (key: I18nKey, params?: Record<string, string | number>) => void,
  ) {}

  /** Puts the files that keep to the rules into the text, in their order. */
  async selectFiles(files: readonly File[]) {
    const config = this.config();
    const { signal } = this.#work;
    if (signal.aborted || !config.uploadFn) return;
    const { maxImagesPerSelection: max = Infinity } = config;
    if (files.length > max) {
      this.warn('core.component.editor.image.max-per-selection', { max });
      return;
    }
    for (const file of files) {
      const problem = await imageProblem(file, config.validation, signal);
      if (signal.aborted) return;
      if (problem) this.warn(...problem);
      else this.#insert(file, config);
    }
    if (config.uploadMode === 'immediate') this.#schedule();
  }

  #insert(file: File, config: SdEditorImageConfig) {
    const src = URL.createObjectURL(file);
    this.#pending.set(src, file);
    try {
      this.images.insertImage({ src, alt: file.name, loading: loadingOf(config) });
    } catch {
      // The text can not take pictures now.
      this.#release(src);
    }
  }

  /** Sends the pictures that are in the text now. Those that come later wait for the next call. */
  upload(): Promise<void> {
    const { signal } = this.#work;
    if (this.#running?.signal === signal) return this.#running.result;
    // Files of an earlier document are still on their way. One after the other keeps the limit of requests.
    if (this.#running) return this.#running.result.catch(() => undefined).then(() => this.upload());
    const result = this.#send(signal).finally(() => {
      this.#running = undefined;
      if (this.#again) this.#schedule();
      this.#again = false;
    });
    this.#running = { signal, result };
    return result;
  }

  async #send(signal: AbortSignal) {
    if (signal.aborted) return;
    const config = this.config();
    const { uploadFn } = config;
    if (!uploadFn) throw new Error('[SdEditor] There is no function to save pictures.');
    this.pruneRemoved();
    const entries = [...this.#pending];
    const size = atLeastOne(config.batchSize, 2);
    const batches: Entry[][] = [];
    for (let at = 0; at < entries.length; at += size) batches.push(entries.slice(at, at + size));

    let failures = 0;
    const isLeft = ([src, file]: Entry) =>
      this.#pending.get(src) === file && this.images.activeImageSources().has(src);
    const queue = batches.values();
    const worker = async () => {
      for (const all of queue) {
        if (signal.aborted) return;
        const batch = all.filter(isLeft);
        if (!batch.length) continue;
        try {
          const details = await uploadFn(batch.map(([, file]) => file));
          if (signal.aborted) return;
          if (!Array.isArray(details) || details.length !== batch.length)
            throw new Error('The answer has not one detail for each picture.');
          // All or none of them, so a failed batch can go again as it is.
          const pictures = batch.map(([, file], index) => saved(details[index], file, config));
          for (const [index, entry] of batch.entries())
            if (!this.#replace(entry, pictures[index]!)) failures++;
        } catch (error) {
          if (signal.aborted) return;
          console.warn('[SdEditor] Pictures were not saved.', error);
          failures += batch.filter(isLeft).length;
        }
      }
    };
    const workers = Math.min(atLeastOne(config.maxConcurrentUploads, 2), batches.length);
    await Promise.all(Array.from({ length: workers }, worker));
    if (signal.aborted) return;
    this.pruneRemoved();
    if (failures) throw new Error(`Upload failed for ${failures} image(s)`);
  }

  /** False when the picture is still the one of the browser. */
  #replace([src]: Entry, picture: SdEditorImageAttributes) {
    if (!this.#pending.has(src)) return true;
    const isActive = () => this.images.activeImageSources().has(src);
    if (isActive()) {
      try {
        if (!this.images.replaceImage(src, picture) && isActive()) return false;
      } catch {
        return false;
      }
    }
    this.#release(src, STILL_LOADING);
    return true;
  }

  #schedule() {
    if (this.#work.signal.aborted) return;
    if (this.#running) {
      this.#again = true;
      return;
    }
    clearTimeout(this.#timer);
    const isFull = this.#pending.size >= atLeastOne(this.config().batchSize, 2);
    const send = () => {
      const { signal } = this.#work;
      this.upload().catch(() => {
        if (!signal.aborted) this.warn('core.component.editor.image.upload-failed');
      });
    };
    this.#timer = setTimeout(send, isFull ? 0 : GATHER);
  }

  /** Lets go of the files whose pictures are not in the text any more. */
  pruneRemoved() {
    const active = this.images.activeImageSources();
    for (const src of this.#pending.keys()) if (!active.has(src)) this.#release(src, STILL_LOADING);
  }
  /** Nobody may change the text now. The pictures stay, and can be sent later. */
  invalidateWork() {
    this.#stop();
    this.#work = new AbortController();
  }
  /** The document is another one. */
  invalidateSource() {
    this.invalidateWork();
    for (const src of this.#pending.keys()) this.#release(src);
  }
  destroy() {
    this.invalidateSource();
    this.#stop();
  }
  #stop() {
    this.#work.abort();
    clearTimeout(this.#timer);
    this.#again = false;
  }
  #release(src: string, delay = 0) {
    if (!this.#pending.delete(src)) return;
    if (delay) setTimeout(() => URL.revokeObjectURL(src), delay);
    else URL.revokeObjectURL(src);
  }
}
