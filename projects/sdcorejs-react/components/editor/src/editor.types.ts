// Adapted from SDCoreJS Angular v19 at 085d4788d (components/editor/src/models, components/editor/src/configurations), MIT.
import type { Ref } from 'react';
import type { SdForm, SdFormControl, SdFormControlOptions } from '../../../forms/models/index.js';
import type { SdEditorImportDiagnostic } from '../../editor-engine/src/engine/editor-engine.models.js';

/** What the backend says about one picture that it saved. */
export interface SdEditorUploadFileDetail {
  idOrKey: string;
  /** The address of the picture. */
  cdn: string;
  name?: string;
}
/** Saves the files and answers with one detail for each of them, in the same order. */
export type SdEditorUploadFileFuncUpload = (files: File[]) => Promise<SdEditorUploadFileDetail[]>;

/** How the editors of an application save pictures. */
export interface ISdEditorConfiguration {
  /** For applications with more than one. An editor names it with `configurationKey`. */
  key?: string;
  upload: SdEditorUploadFileFuncUpload;
}

/** Rules for a picture before it goes into the text. Sizes are in pixels. */
export interface SdEditorImageUploadValidation {
  minWidth?: number;
  minHeight?: number;
  maxWidth?: number;
  maxHeight?: number;
  maxSizeMB?: number;
  /** Extensions, with or without the dot. The content of the file decides, not its name. */
  allowedFormats?: string[];
}

export interface SdEditorImageConfig {
  /**
   * `deferred` keeps new pictures in the browser until `upload()` of the ref sends them. `immediate` sends them as soon
   * as they are in the text. Defaults to `deferred`.
   */
  uploadMode?: 'deferred' | 'immediate';
  /** Saves pictures of this editor. Without it the editor uses the configuration of `SdEditorProvider`. */
  uploadFn?: SdEditorUploadFileFuncUpload;
  validation?: SdEditorImageUploadValidation;
  /** Calls of `uploadFn` at the same time. Defaults to 2. */
  maxConcurrentUploads?: number;
  /** Files in one call of `uploadFn`. Defaults to 2. */
  batchSize?: number;
  /** Largest number of pictures that can be chosen at once. */
  maxImagesPerSelection?: number;
  /** Adds `loading="lazy"` to the pictures. Defaults to true. */
  lazyLoad?: boolean;
}
export interface SdEditorOption {
  imageConfig?: SdEditorImageConfig;
}

export interface SdEditorRef {
  readonly formControl: SdFormControl<string>;
  /** What of the content can not be shown or edited. */
  readonly importDiagnostics: readonly SdEditorImportDiagnostic[];
  /**
   * Sends the pictures that are only in the browser so far, and answers with the HTML that has their addresses. Fails
   * when one of them was not saved; a second call sends only those that are left.
   */
  upload(): Promise<string>;
  focusEditor(): void;
}

type Flag = boolean | '' | null;
export interface SdEditorProps extends Pick<SdFormControlOptions<string>, 'validator' | 'inlineError'> {
  ref?: Ref<SdEditorRef>;
  form?: SdForm | null;
  name?: string | null;
  autoId?: string | null;
  label?: string;
  helperText?: string;
  placeholder?: string;
  /** HTML. Another text than the one that the editor gave out last replaces the document. */
  model?: string | null;
  /** 100 ms after the last change. */
  onModelChange?: (model: string) => void;
  /** Fires after `onModelChange`. */
  onSdChange?: (model: string) => void;
  onSdFocus?: (event: FocusEvent) => void;
  onSdBlur?: (event: FocusEvent) => void;
  /** Gets an empty list when all of the content can be edited. */
  onImportWarning?: (diagnostics: readonly SdEditorImportDiagnostic[]) => void;
  option?: SdEditorOption;
  /** Picks one of the configurations of `SdEditorProvider`. */
  configurationKey?: string;
  /** Smallest height of the text. Defaults to 250px. */
  height?: string;
  /** The text scrolls from here on. Defaults to 250px. */
  maxHeight?: string;
  /** Counts the letters without tags and captions. A longer text is an error, and nothing is cut off. */
  maxlength?: number | null;
  required?: Flag;
  disabled?: Flag;
  readonly?: Flag;
  /** Shows the error as an icon with a tooltip, and no counter. */
  hideInlineError?: Flag;
}
