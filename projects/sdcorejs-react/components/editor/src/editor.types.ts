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
  /** The value and the state of the field, such as `invalid` and `touched`. */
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
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdEditorRef>;
  /** The form from `useSdForm()` that reads and checks the field. The field needs a `name` in it. */
  form?: SdForm | null;
  /** The key of the field in `form.value`. */
  name?: string | null;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** The label of the field. It also names the field for a screen reader. */
  label?: string;
  /** A hint under the field. An error takes its place. */
  helperText?: string;
  /** Shown while the field is empty. It does not replace the `label`. */
  placeholder?: string;
  /** HTML. Another text than the one that the editor gave out last replaces the document. */
  model?: string | null;
  /** 100 ms after the last change. */
  onModelChange?: (model: string) => void;
  /** Fires after `onModelChange`. */
  onSdChange?: (model: string) => void;
  /** The field got the focus. */
  onSdFocus?: (event: FocusEvent) => void;
  /** The focus left the field. */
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
  /** The field needs a value. The message shows after the field was used or the form was submitted. */
  required?: Flag;
  /** Locks it. */
  disabled?: Flag;
  /** Shows the value in the field without editing. It stays in `form.value`. */
  readonly?: Flag;
  /** Shows the error as an icon with a tooltip, and no counter. */
  hideInlineError?: Flag;
}
