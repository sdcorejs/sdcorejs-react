// Adapted from SDCoreJS Angular v19 at 085d4788d (components/image-editor/src/image-editor.component), MIT.
import { watchPointer } from '../../../core/pointer.js';
import type { I18nKey } from '../../../i18n/index.js';
import { ValueChannel, type SdValueObserver } from '../../../services/subscription.js';
import {
  sdImageEditorClampQuality,
  sdImageEditorDrawPreview,
  sdImageEditorEncodableFormats,
  sdImageEditorExport,
  sdImageEditorFileName,
  sdImageEditorFormatBytes,
  sdImageEditorHasTransparency,
  type SdImageEditorEncoded,
} from './image-editor.export.js';
import {
  SD_IMAGE_EDITOR_FIT_VIEW,
  clamp,
  sdImageEditorClampPan,
  sdImageEditorFitRatio,
  sdImageEditorMoveRect,
  sdImageEditorResizeRect,
  sdImageEditorZoomAt,
  type SdImageEditorCropHandle,
  type SdImageEditorOrientationOp,
} from './image-editor.geometry.js';
import type {
  SdImageEditorEdits,
  SdImageEditorError,
  SdImageEditorErrorCode,
  SdImageEditorFormat,
  SdImageEditorOption,
  SdImageEditorRect,
  SdImageEditorResult,
  SdImageEditorSize,
  SdImageEditorSourceInfo,
  SdImageEditorState,
} from './image-editor.model.js';
import {
  SdImageEditorFailure,
  sdImageEditorLoad,
  sdImageEditorReleaseCanvas,
} from './image-editor.source.js';
import {
  sdImageEditorBounds,
  sdImageEditorClampResize,
  sdImageEditorHistoryCommit,
  sdImageEditorHistoryRedo,
  sdImageEditorHistoryStart,
  sdImageEditorHistoryUndo,
  sdImageEditorInitialEdits,
  sdImageEditorKeepRatio,
  sdImageEditorOperate,
  sdImageEditorSameEdits,
  sdImageEditorSetAspectRatio,
  sdImageEditorSetCrop,
  sdImageEditorSetResize,
} from './image-editor.state.js';
import {
  DEFAULT_QUALITY,
  EMPTY,
  MIN_ZOOM,
  STAGE_PADDING,
  describe,
  limitsOf,
  positive,
  publicState,
  startFormat,
  type DragMode,
  type ImageEditorState,
  type LoadedImage,
} from './image-editor.view.js';

/** The copy on the stage has at most so many pixels. The result comes from the image itself. */
const PREVIEW_PIXELS = 4_000_000;
/** From the last edit until the result is encoded to know its size, in ms. */
const MEASURE_DELAY = 500;
/** A larger result is only measured when the application asks for it. */
const MEASURE_PIXELS = 24_000_000;
/** How much of the image stays in sight when it is moved, in CSS pixels. */
const PAN_MARGIN = 48;
const ZOOM_STEP = 1.25;
/** The smallest crop area of a drag, in CSS pixels. */
const MIN_CROP = 24;
/** Presses of the arrow keys within this time are one step of the history, in ms. */
const SAME_STEP = 800;

export const FORMAT_LABELS: Record<SdImageEditorFormat, string> = {
  'image/jpeg': 'JPEG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
};

/** What the editor asks of its owner. */
export interface ImageEditorOwner {
  readonly option: SdImageEditorOption | null | undefined;
  readonly locale: string;
  readonly t: (key: I18nKey, params?: Record<string, string | number>) => string;
  readonly onStateChange?: ((state: SdImageEditorState) => void) | undefined;
  readonly onFailed?: ((error: SdImageEditorError) => void) | undefined;
}
const NOBODY: ImageEditorOwner = { option: null, locale: 'en', t: (key) => key };

class ImageEditorError extends Error implements SdImageEditorError {
  override readonly name = 'SdImageEditorError';
  constructor(
    readonly code: SdImageEditorErrorCode,
    readonly stage: SdImageEditorError['stage'],
    message: string,
    cause: unknown,
  ) {
    super(message, { cause });
  }
}

/** One editor: the image, its edits with their history, what the stage shows and the encoding. */
export class ImageEditorSession {
  readonly #state = new ValueChannel<ImageEditorState>(EMPTY);
  #owner = NOBODY;
  /** What the owner heard last. */
  #told: SdImageEditorState | null = null;
  /** Another load or the end makes everything older stale. */
  #turn = 0;
  #stage: HTMLElement | null = null;
  #canvas: HTMLCanvasElement | null = null;
  #stopDrag: (() => void) | null = null;
  #lastKey: { readonly kind: string; readonly at: number } | null = null;
  /** The last encoding, for the time in which nothing changes. */
  #encoded: (SdImageEditorEncoded & { readonly key: string }) | null = null;
  /** Shared by everyone who asks while it runs. */
  #result: Promise<SdImageEditorResult> | null = null;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #isMeasuring = false;
  #measureAgain = false;

  get state(): SdValueObserver<ImageEditorState> {
    return this.#state;
  }
  get facts() {
    return describe(this.#state.value, this.#owner.option);
  }
  use(owner: ImageEditorOwner): void {
    this.#owner = owner;
  }

  get public() {
    return publicState(this.#state.value, this.#owner.option);
  }
  /** Tells the owner when something is new to it. */
  tell(): void {
    const now = this.public;
    const known = this.#told;
    if (known && (Object.keys(now) as (keyof SdImageEditorState)[]).every((key) => now[key] === known[key]))
      return;
    this.#told = now;
    this.#owner.onStateChange?.(now);
  }

  /** Follows the size of the stage. The answer lets go of the elements. */
  attach(stage: HTMLElement, canvas: HTMLCanvasElement): () => void {
    this.#stage = stage;
    this.#canvas = canvas;
    // The size of the layout. A dialog that opens is drawn smaller for a moment.
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = stage;
      const known = this.#state.value.stage;
      if (known.width !== width || known.height !== height) this.#set({ stage: { width, height } });
    };
    // React listens to the wheel without the right to stop the page.
    const wheel = (event: WheelEvent) => this.#wheel(event);
    measure();
    stage.addEventListener('wheel', wheel, { passive: false });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(stage);
    return () => {
      observer?.disconnect();
      stage.removeEventListener('wheel', wheel);
      this.#stage = null;
      this.#canvas = null;
    };
  }

  // The image.

  async load(source: Blob | null): Promise<void> {
    this.stop();
    if (!source) return;
    const turn = this.#turn;
    const { option } = this.#owner;
    this.#set({ phase: 'loading' });
    try {
      if (!(source instanceof Blob)) throw new SdImageEditorFailure('unsupported-format', typeof source);
      const [{ header, decoded }, encodable] = await Promise.all([
        sdImageEditorLoad(source, limitsOf(option), document),
        sdImageEditorEncodableFormats(document),
      ]);
      if (turn !== this.#turn || !this.#canvas) return decoded.release();
      const { width, height } = decoded;
      let preview: SdImageEditorSize;
      let hasAlpha = header.format !== 'image/jpeg' && header.hasAlpha;
      try {
        preview = sdImageEditorDrawPreview(this.#canvas, decoded, PREVIEW_PIXELS);
        // Many programs write an alpha channel for an image without a transparent pixel.
        hasAlpha &&= sdImageEditorHasTransparency(this.#canvas);
      } catch (error) {
        decoded.release();
        throw error;
      }
      const info: SdImageEditorSourceInfo = {
        mimeType: header.format as SdImageEditorFormat,
        ...{ width, height, size: source.size, hasAlpha, exifOrientation: header.orientation },
      };
      const now = this.#owner.option;
      const initial = sdImageEditorInitialEdits({ width, height }, positive(now?.aspectRatio) ?? null);
      this.#set({
        ...{ phase: 'ready', loaded: { turn, blob: source, decoded, info, initial }, preview, encodable },
        history: sdImageEditorHistoryStart(initial),
        format: startFormat(info, now, encodable),
        quality: sdImageEditorClampQuality(now?.output?.quality ?? DEFAULT_QUALITY),
        background: now?.output?.background?.trim() || 'white',
      });
    } catch (cause) {
      if (turn !== this.#turn) return;
      const error = this.#problem(cause, 'load');
      this.#set({ phase: 'error', error });
      this.#owner.onFailed?.(error);
    }
  }

  /** Lets go of the image. Nothing that still runs has an effect. */
  stop(): void {
    this.#turn++;
    this.#stopDrag?.();
    this.#stopDrag = null;
    clearTimeout(this.#timer);
    this.#timer = undefined;
    this.#measureAgain = false;
    this.#encoded = this.#result = this.#lastKey = null;
    const { loaded, stage } = this.#state.value;
    loaded?.decoded.release();
    if (this.#canvas) sdImageEditorReleaseCanvas(this.#canvas);
    this.#state.next({ ...EMPTY, stage });
  }

  // Edits.

  undo(): void {
    const { history } = this.#state.value;
    if (history && this.facts.canUndo) this.#step(sdImageEditorHistoryUndo(history));
  }
  redo(): void {
    const { history } = this.#state.value;
    if (history && this.facts.canRedo) this.#step(sdImageEditorHistoryRedo(history));
  }
  reset(): void {
    const { loaded } = this.#state.value;
    if (!loaded || !this.facts.isInteractive) return;
    this.#commit(loaded.initial);
    this.fitToView();
  }

  operate(operation: SdImageEditorOrientationOp): void {
    this.#edit((edits, { info }, rules) => sdImageEditorOperate(edits, operation, info, rules));
    // A quarter turn has another shape, so an image that was moved could be out of sight.
    this.#set({ view: { ...this.#state.value.view, panX: 0, panY: 0 } });
  }
  setRatio(ratio: number | null): void {
    this.#edit((edits, { info }, rules) => sdImageEditorSetAspectRatio(edits, ratio, info, rules));
  }
  keepRatio(keep: boolean): void {
    this.#edit((edits) => sdImageEditorKeepRatio(edits, keep));
  }
  setCrop(field: keyof SdImageEditorRect, value: number): void {
    this.#edit((edits, { info }, rules) => {
      const { crop, aspectRatio: ratio } = edits;
      let next: SdImageEditorRect = { ...crop, [field]: Math.round(value) };
      if (ratio && (field === 'width' || field === 'height')) {
        const bounds = sdImageEditorBounds(edits, info);
        const width = field === 'width' ? next.width : next.height * ratio;
        const fitted = sdImageEditorFitRatio(clamp(width, 1, bounds.width), bounds.height, ratio);
        // The middle stays, as if two sides were dragged.
        const x = crop.x + (crop.width - fitted.width) / 2;
        next = { x, y: crop.y + (crop.height - fitted.height) / 2, ...fitted };
      }
      return sdImageEditorSetCrop(edits, next, info, rules);
    });
  }
  /** The other side follows. `null` takes the size of the crop area again. */
  setSize(size: { readonly side: 'width' | 'height'; readonly value: number } | null): void {
    let reducedTo: SdImageEditorSize | null = null;
    this.#edit((edits, _, rules) => {
      if (!size) return sdImageEditorSetResize(edits, null, rules);
      const ratio = edits.crop.width / edits.crop.height;
      const typed = Math.max(1, Math.round(size.value));
      const width = size.side === 'width' ? typed : typed * ratio;
      const clamped = sdImageEditorClampResize({ width, height: width / ratio }, edits.crop, rules);
      if (clamped.limited) reducedTo = clamped.size;
      return sdImageEditorSetResize(edits, clamped.size, rules);
    });
    this.#set({ reducedTo });
  }
  /** With the arrow keys, by whole pixels. */
  nudge(x: number, y: number, isResize: boolean): void {
    this.#edit(
      (edits, { info }, rules) => {
        const bounds = sdImageEditorBounds(edits, info);
        const crop = isResize
          ? sdImageEditorResizeRect(edits.crop, 'se', x, y, bounds, edits.aspectRatio, 1)
          : sdImageEditorMoveRect(edits.crop, x, y, bounds);
        return sdImageEditorSetCrop(edits, crop, info, rules);
      },
      isResize ? 'resize' : 'move',
    );
  }

  setOutput(output: Partial<Pick<ImageEditorState, 'format' | 'quality' | 'background'>>): void {
    this.#set({ ...output, error: null });
  }

  #edit(
    change: (
      edits: SdImageEditorEdits,
      loaded: LoadedImage,
      rules: ReturnType<typeof describe>['rules'],
    ) => SdImageEditorEdits,
    key?: string,
  ): void {
    const { loaded, history } = this.#state.value;
    const { isInteractive, rules } = this.facts;
    if (loaded && history && isInteractive) this.#commit(change(history.present, loaded, rules), key);
  }

  /** Steps with the same key that follow each other quickly become one. */
  #commit(next: SdImageEditorEdits, key?: string): void {
    const { history } = this.#state.value;
    if (!history) return;
    const now = Date.now();
    const last = this.#lastKey;
    const { past, present } = history;
    const isSame = !!key && last?.kind === key && now - last.at < SAME_STEP && past.length > 0;
    const limit = positive(this.#owner.option?.historyLimit) ?? 50;
    if (!isSame) this.#step(sdImageEditorHistoryCommit(history, next, limit, sdImageEditorSameEdits));
    else if (!sdImageEditorSameEdits(present, next)) this.#step({ past, present: next, future: [] });
    this.#lastKey = key ? { kind: key, at: now } : null;
  }
  #step(history: ImageEditorState['history']): void {
    this.#lastKey = null;
    this.#set({ history, draft: null, error: null, reducedTo: null });
  }

  // The stage.

  fitToView(): void {
    this.#set({ view: SD_IMAGE_EDITOR_FIT_VIEW });
  }
  zoom(direction: 'in' | 'out'): void {
    const { zoom } = this.#state.value.view;
    this.#zoomTo(direction === 'in' ? zoom * ZOOM_STEP : zoom / ZOOM_STEP);
  }
  /** Around the middle of the stage without an anchor, which is a point on it. */
  #zoomTo(zoom: number, anchor?: { readonly x: number; readonly y: number }): void {
    const { stage, view } = this.#state.value;
    const { bounds, isInteractive, maxZoom } = this.facts;
    if (!bounds || !isInteractive) return;
    const { x, y } = anchor ?? { x: stage.width / 2, y: stage.height / 2 };
    const next = clamp(zoom, MIN_ZOOM, maxZoom);
    const moved = sdImageEditorZoomAt(stage, bounds, view, STAGE_PADDING, next, x, y);
    const isFit = Math.abs(next - 1) < 1e-6;
    this.#set({
      view: isFit
        ? SD_IMAGE_EDITOR_FIT_VIEW
        : sdImageEditorClampPan(stage, bounds, moved, STAGE_PADDING, PAN_MARGIN),
    });
  }
  /** With Ctrl, which a browser also adds to two fingers on a touchpad. Else the page scrolls. */
  #wheel(event: WheelEvent): void {
    const stage = this.#stage;
    if (!stage || !this.facts.isInteractive || !(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    const { left, top } = stage.getBoundingClientRect();
    const drawn = drawnScale(stage);
    this.#zoomTo(this.#state.value.view.zoom * Math.exp(-event.deltaY * 0.002), {
      x: (event.clientX - left) / drawn,
      y: (event.clientY - top) / drawn,
    });
  }

  /** `true` when the drag has begun. */
  drag(event: PointerEvent, mode: DragMode, handle: SdImageEditorCropHandle = 'se'): boolean {
    const { loaded, history, view } = this.#state.value;
    const { viewport, bounds, isInteractive, rules } = this.facts;
    const stage = this.#stage;
    const edits = history?.present;
    if (!stage || !loaded || !edits || !viewport || !bounds) return false;
    if (!isInteractive || this.#stopDrag || event.button !== 0) return false;
    event.preventDefault();
    const drawn = drawnScale(stage);
    const { aspectRatio } = edits;
    const { scale } = viewport;
    const move = ({ clientX, clientY }: PointerEvent) => {
      const x = (clientX - event.clientX) / drawn;
      const y = (clientY - event.clientY) / drawn;
      if (mode === 'pan') {
        const next = { ...view, panX: view.panX + x, panY: view.panY + y };
        const size = this.#state.value.stage;
        this.#set({ view: sdImageEditorClampPan(size, bounds, next, STAGE_PADDING, PAN_MARGIN) });
        return;
      }
      const least = Math.ceil(MIN_CROP / scale);
      const crop =
        mode === 'move'
          ? sdImageEditorMoveRect(edits.crop, x / scale, y / scale, bounds)
          : sdImageEditorResizeRect(edits.crop, handle, x / scale, y / scale, bounds, aspectRatio, least);
      this.#set({ draft: sdImageEditorSetCrop(edits, crop, loaded.info, rules) });
    };
    const end = () => {
      this.#stopDrag = null;
      this.#set({ dragging: null, draft: null });
    };
    this.#stopDrag = watchPointer(event, {
      move,
      up: () => {
        const { draft } = this.#state.value;
        end();
        if (draft) this.#commit(draft);
      },
      cancel: () => {
        end();
        if (mode === 'pan') this.#set({ view });
      },
    });
    this.#set({ dragging: mode });
    return true;
  }

  // The result.

  getResult(): Promise<SdImageEditorResult> {
    if (this.#result) return this.#result;
    const { loaded } = this.#state.value;
    if (!loaded) return Promise.reject(this.#problem(new SdImageEditorFailure('not-ready'), 'export'));
    const result = this.#export(loaded).finally(() => {
      if (this.#result === result) this.#result = null;
    });
    return (this.#result = result);
  }
  async getBlob(): Promise<Blob> {
    return (await this.getResult()).blob;
  }
  async getFile(fileName?: string): Promise<File> {
    const result = await this.getResult();
    if (!fileName && result.file) return result.file;
    const name = fileName ? sdImageEditorFileName(fileName, result.mimeType) : result.fileName;
    return new File([result.blob], name, { type: result.mimeType });
  }

  async #export(loaded: LoadedImage): Promise<SdImageEditorResult> {
    const { quality, history } = this.#state.value;
    const { key, isLossy } = this.facts;
    const edits = history!.present;
    const output = describe({ ...this.#state.value, draft: null }, this.#owner.option).output!;
    const isCurrent = () => loaded.turn === this.#turn;
    this.#set({ isExporting: true, error: null });
    try {
      const { blob, format } =
        key && this.#encoded?.key === key ? this.#encoded : await this.#encode(loaded, edits, output);
      // The image was replaced meanwhile, so this is not what the application asks for now.
      if (!isCurrent()) throw new SdImageEditorFailure('not-ready');
      if (key) this.#encoded = { key, blob, format };
      const { fileName: wanted, resultType = 'auto' } = this.#owner.option?.output ?? {};
      const sourceName = loaded.blob instanceof File ? loaded.blob.name : undefined;
      const fileName = sdImageEditorFileName(wanted ?? sourceName, format);
      const isFile = resultType === 'file' || (resultType === 'auto' && sourceName !== undefined);
      const file = isFile ? new File([blob], fileName, { type: format }) : null;
      return {
        ...{ blob: file ?? blob, file, fileName, mimeType: format, size: blob.size, edits },
        ...{ width: output.width, height: output.height, sizeLimited: output.limited },
        quality: isLossy ? sdImageEditorClampQuality(quality) : null,
      };
    } catch (cause) {
      const error = this.#problem(cause, 'export');
      if (isCurrent()) this.#set({ error });
      throw error;
    } finally {
      if (isCurrent()) this.#set({ isExporting: false });
    }
  }
  #encode({ decoded: source }: LoadedImage, edits: SdImageEditorEdits, output: SdImageEditorSize) {
    const { format, quality, background } = this.#state.value;
    return sdImageEditorExport(document, { source, edits, output, format, quality, background });
  }

  /** Learns the size of what `key` names, a moment after the last change. */
  measure(key: string | null): void {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    const { output } = this.facts;
    if (!key || !output) return;
    if (this.#encoded?.key === key) return this.#set({ measured: { key, size: this.#encoded.blob.size } });
    const isLarge = output.width * output.height > MEASURE_PIXELS;
    this.#set({ measured: { key, size: isLarge ? 'skipped' : 'pending' } });
    if (!isLarge) this.#timer = setTimeout(() => void this.#measureNow(), MEASURE_DELAY);
  }
  /** One at a time. A newer one waits until the last one is done. */
  async #measureNow(): Promise<void> {
    this.#timer = undefined;
    if (this.#isMeasuring) {
      this.#measureAgain = true;
      return;
    }
    const { loaded } = this.#state.value;
    const { key, edits, output } = this.facts;
    if (!loaded || !key || !edits || !output || this.#encoded?.key === key) return this.measure(key);
    this.#isMeasuring = true;
    const encoded = await this.#encode(loaded, edits, output).catch(() => null);
    this.#isMeasuring = false;
    if (loaded.turn === this.#turn) {
      if (encoded) this.#encoded = { key, ...encoded };
      if (this.facts.key === key) this.#set({ measured: { key, size: encoded?.blob.size ?? 'failed' } });
    }
    if (!this.#measureAgain) return;
    this.#measureAgain = false;
    await this.#measureNow();
  }

  #set(state: Partial<ImageEditorState>): void {
    this.#state.next({ ...this.#state.value, ...state });
  }

  #problem(cause: unknown, stage: SdImageEditorError['stage']): SdImageEditorError {
    const failure = cause instanceof SdImageEditorFailure ? cause : null;
    const code = failure?.code ?? (stage === 'load' ? 'decode-failed' : 'encode-failed');
    return new ImageEditorError(code, stage, this.#message(code, failure?.detail), failure?.detail ?? cause);
  }
  #message(code: SdImageEditorErrorCode, detail: unknown): string {
    const { t, locale, option } = this.#owner;
    const { maxSourceSize, maxSourcePixels } = limitsOf(option);
    const say = (params?: Record<string, string | number>) =>
      t(('core.component.image-editor.error.' + code) as I18nKey, params);
    if (code === 'source-too-large')
      return say({
        size: sdImageEditorFormatBytes(typeof detail === 'number' ? detail : 0, locale),
        max: sdImageEditorFormatBytes(maxSourceSize, locale),
      });
    if (code === 'source-too-many-pixels') {
      const { width = 0, height = 0 } = { ...(detail as Partial<SdImageEditorSize>) };
      return say({ width, height, max: Math.round(maxSourcePixels / 100_000) / 10 });
    }
    if (code === 'format-unsupported') return say({ format: FORMAT_LABELS[this.#state.value.format] });
    return say();
  }
}

/** Pixels in the window for each CSS pixel of the stage. It is not 1 while a dialog opens. */
function drawnScale(stage: HTMLElement): number {
  const scale = stage.getBoundingClientRect().width / stage.clientWidth;
  return Number.isFinite(scale) && scale > 0 ? scale : 1;
}
