// Adapted from SDCoreJS Angular v19 at 085d4788d (components/image-editor/src/image-editor.component), MIT.
import { sdImageEditorClampQuality } from './image-editor.export.js';
import {
  SD_IMAGE_EDITOR_FIT_VIEW,
  sdImageEditorFitScale,
  sdImageEditorViewport,
  type SdImageEditorView,
} from './image-editor.geometry.js';
import type {
  SdImageEditorEdits,
  SdImageEditorError,
  SdImageEditorFormat,
  SdImageEditorOption,
  SdImageEditorSize,
  SdImageEditorSourceInfo,
  SdImageEditorState,
  SdImageEditorStatus,
} from './image-editor.model.js';
import {
  SD_IMAGE_EDITOR_EDITABLE_FORMATS,
  sdImageEditorIsEditableFormat,
  type SdImageEditorDecoded,
} from './image-editor.source.js';
import {
  sdImageEditorBounds,
  sdImageEditorOutputSize,
  sdImageEditorSameEdits,
  type SdImageEditorHistory,
  type SdImageEditorOutputRules,
} from './image-editor.state.js';

export const DEFAULT_QUALITY = 0.92;
/** Between the image and the edge of the stage, in CSS pixels. */
export const STAGE_PADDING = 24;
/** CSS pixels for each pixel of the image, at most. */
const MAX_SCALE = 8;
/** Relative to the size that fits. */
export const MIN_ZOOM = 0.5;

/** An image that can be edited. */
export interface LoadedImage {
  /** Tells one load from another. */
  readonly turn: number;
  readonly blob: Blob;
  readonly decoded: SdImageEditorDecoded;
  readonly info: SdImageEditorSourceInfo;
  readonly initial: SdImageEditorEdits;
}
export type DragMode = 'move' | 'resize' | 'pan';

export interface ImageEditorState {
  readonly phase: 'empty' | 'loading' | 'ready' | 'error';
  readonly loaded: LoadedImage | null;
  readonly history: SdImageEditorHistory<SdImageEditorEdits> | null;
  /** The edits while the crop area is dragged. The history gets them at the end. */
  readonly draft: SdImageEditorEdits | null;
  readonly dragging: DragMode | null;
  readonly view: SdImageEditorView;
  readonly stage: SdImageEditorSize;
  /** Of the copy on the stage, in its own pixels. */
  readonly preview: SdImageEditorSize;
  /** What this browser can write. */
  readonly encodable: ReadonlySet<SdImageEditorFormat> | null;
  readonly format: SdImageEditorFormat;
  readonly quality: number;
  readonly background: string;
  readonly isExporting: boolean;
  readonly error: SdImageEditorError | null;
  /** What a typed size was reduced to. */
  readonly reducedTo: SdImageEditorSize | null;
  /** The bytes of the result, which are known after it was encoded once. */
  readonly measured: {
    readonly key: string;
    readonly size: number | 'pending' | 'skipped' | 'failed';
  } | null;
}
export const EMPTY: ImageEditorState = {
  ...{ phase: 'empty', loaded: null, history: null, draft: null, dragging: null, error: null },
  ...{ view: SD_IMAGE_EDITOR_FIT_VIEW, stage: { width: 0, height: 0 }, preview: { width: 1, height: 1 } },
  ...{ encodable: null, format: 'image/png', quality: DEFAULT_QUALITY, background: 'white' },
  ...{ isExporting: false, reducedTo: null, measured: null },
};

type Option = SdImageEditorOption | null | undefined;

export const positive = (value: number | null | undefined) =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;

export const limitsOf = (option: Option) => ({
  maxSourceSize: positive(option?.limits?.maxSourceSize) ?? 40 * 1024 * 1024,
  maxSourcePixels: positive(option?.limits?.maxSourcePixels) ?? 40_000_000,
  maxOutputPixels: positive(option?.limits?.maxOutputPixels) ?? 16_777_216,
  maxOutputSide: positive(option?.limits?.maxOutputSide) ?? 16_384,
});

export function rulesOf(option: Option): SdImageEditorOutputRules {
  const { maxOutputPixels, maxOutputSide } = limitsOf(option);
  return {
    targetWidth: positive(option?.output?.width),
    targetHeight: positive(option?.output?.height),
    allowUpscale: !!option?.output?.allowUpscale,
    maxPixels: maxOutputPixels,
    maxSide: maxOutputSide,
  };
}

export function formatsOf(option: Option): readonly SdImageEditorFormat[] {
  const formats = option?.output?.formats?.filter(sdImageEditorIsEditableFormat);
  return formats?.length ? [...new Set(formats)] : SD_IMAGE_EDITOR_EDITABLE_FORMATS;
}

/** The format of the application, else the one of the image, else PNG for transparent images and JPEG for others. */
export function startFormat(
  info: SdImageEditorSourceInfo,
  option: Option,
  encodable: ReadonlySet<SdImageEditorFormat>,
): SdImageEditorFormat {
  const formats = formatsOf(option);
  const wanted = option?.output?.format;
  // It stays when the browser can not write it. The panel and the result say so, and nothing else is written.
  if (wanted && formats.includes(wanted)) return wanted;
  const usable = formats.filter((format) => encodable.has(format));
  const choices = [info.mimeType, info.hasAlpha ? 'image/png' : 'image/jpeg'] as const;
  return choices.find((format) => usable.includes(format)) ?? usable[0] ?? formats[0]!;
}

/** Everything that follows from the state and the settings of the application. */
export function describe(state: ImageEditorState, option: Option) {
  const { phase, loaded, history, draft, isExporting, view, stage, format } = state;
  const edits = draft ?? history?.present ?? null;
  const rules = rulesOf(option);
  const status: SdImageEditorStatus = phase === 'ready' && isExporting ? 'exporting' : phase;
  const isInteractive = status === 'ready';
  const isLossy = format !== 'image/png';
  const bounds = edits && loaded && sdImageEditorBounds(edits, loaded.info);
  const output = edits && sdImageEditorOutputSize(edits, rules);
  return {
    ...{ edits, rules, status, isInteractive, isLossy, bounds, output },
    isDirty: !!edits && !!loaded && !sdImageEditorSameEdits(edits, loaded.initial),
    canUndo: isInteractive && !!history?.past.length,
    canRedo: isInteractive && !!history?.future.length,
    viewport: bounds && sdImageEditorViewport(stage, bounds, view, STAGE_PADDING),
    maxZoom: bounds ? Math.max(1, MAX_SCALE / sdImageEditorFitScale(stage, bounds, STAGE_PADDING)) : 1,
    /** Names what would be written. There is none during a drag, so nothing is encoded then. */
    key:
      phase === 'ready' && loaded && edits && output && !draft
        ? JSON.stringify([
            ...[loaded.turn, edits, output.width, output.height, format],
            isLossy && sdImageEditorClampQuality(state.quality),
            format === 'image/jpeg' && state.background,
          ])
        : null,
  };
}

/** What the application hears of the editor. */
export function publicState(state: ImageEditorState, option: Option): SdImageEditorState {
  const { status, edits, isDirty: dirty, canUndo, canRedo } = describe(state, option);
  const { error, loaded } = state;
  return { status, dirty, edits, sourceInfo: loaded?.info ?? null, error, canUndo, canRedo };
}
