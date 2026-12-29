// Adapted from SDCoreJS Angular v19 at 085d4788d (components/upload-file/src), MIT.
import type { ReactNode, Ref } from 'react';
import type { SdForm, SdFormControl } from '../../../forms/models/index.js';

/** An id of the server, an address, or the temporary key of a file that is not sent yet. */
export type SdUploadFileKey = string | number;
/** Sends the files and returns one id for each, in the same order. */
export type SdUploadFileFuncUpload<TArgs = unknown> = (files: File[], args?: TArgs) => Promise<string[]>;
/** Reads names, sizes and addresses for ids of the server. */
export type SdUploadFileFuncDetails<TArgs = unknown> = (
  idOrKeys: SdUploadFileKey[],
  args?: TArgs,
) => Promise<SdUploadFileDetail[]>;
/** Saves a file of the server on the computer. */
export type SdUploadFileFuncDownload<TArgs = unknown> = (
  idOrKey: SdUploadFileKey,
  args?: TArgs,
) => Promise<void> | void;

export interface SdUploadFileDetail {
  idOrKey: SdUploadFileKey;
  /** Address of the file. Without one the field shows the name only. */
  cdn?: string | null;
  name?: string | null;
  extension?: string | null;
  /** In bytes. */
  size?: number | null;
}

export interface ISdUploadFileConfiguration<TArgs = unknown> {
  /** Tells several configurations apart. A field picks one with `configurationKey`. */
  key?: string;
  upload: SdUploadFileFuncUpload<TArgs>;
  details?: SdUploadFileFuncDetails<TArgs>;
  download?: SdUploadFileFuncDownload<TArgs>;
}

/** A file as the field shows it. */
export interface SdUploadFileItem {
  key: SdUploadFileKey;
  /** The file on the computer, as long as it is not sent. */
  file?: File;
  /** Address of a file of the server. */
  url?: string;
  name: string;
  extension: string;
  size?: number;
  isImage: boolean;
  /** The details are still on their way. */
  loading?: boolean;
  /** `uploading`: on its way to the server. `failed`: did not arrive, and stays to try again. */
  status?: 'uploading' | 'failed';
}
/** A file that was refused, with the reason. It is not part of the value. */
export interface SdUploadFileFailure {
  id: number;
  file: File;
  fileName: string;
  reason: string;
}

export interface SdUploadFileRef {
  /** The value and the state of the field, such as `invalid` and `touched`. */
  readonly formControl: SdFormControl<readonly SdUploadFileKey[]>;
  readonly items: readonly SdUploadFileItem[];
  readonly failures: readonly SdUploadFileFailure[];
  /**
   * Sends the new files and puts their ids in the value. Call it before the value is saved, and save the list it returns:
   * the state of the page changes with the next render only. Calls at the same time share one request. Rejects when a
   * file did not arrive.
   */
  upload(): Promise<readonly SdUploadFileKey[]>;
  /** The files that are not sent yet. */
  getFiles(): File[];
  /** Adds files with the same checks as the picker. */
  add(files: readonly File[]): Promise<void>;
  /** Opens the file picker. */
  browse(): void;
  /** Opens the viewer, at this file or the first one. */
  preview(key?: SdUploadFileKey): void;
  /** Moves the focus to the field. */
  focus(): void;
}

export interface SdUploadFileProps<TArgs = unknown> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdUploadFileRef>;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** The form from `useSdForm()` that reads and checks the field. The field needs a `name` in it. */
  form?: SdForm | null;
  /** The key of the field in `form.value`. */
  name?: string | null;
  /** The label of the field. It also names the field for a screen reader. */
  label?: string | null;
  /** Name of the field for assistive technology, in place of the label. */
  'aria-label'?: string;
  /** Your own label in place of `label`. */
  renderLabel?: () => ReactNode;
  /** Text under the label. Defaults to the allowed formats and size. */
  description?: string | null;
  /** Text behind an information mark at the label. */
  helperText?: string;
  /** The value. The parent owns it and passes the new one after `onModelChange`. */
  model?: readonly SdUploadFileKey[] | null;
  /** Every change by the user. Store the value here and pass it back as `model`. A write by the parent does not call it. */
  onModelChange?: (model: SdUploadFileKey[]) => void;
  /** The files behind the value after a change: new files as they are, others by id or address. */
  onFilesChanged?: (files: (File | SdUploadFileKey)[]) => void;
  /** `image`: tiles. `document`: rows. `file`: both. */
  type?: 'image' | 'document' | 'file' | null;
  /** `inline` is one line for a table cell. */
  variant?: 'default' | 'inline';
  align?: 'left' | 'center';
  previewWidth?: string;
  previewHeight?: string;
  /** Largest number of files. Defaults to 10. */
  max?: number | null;
  /** Images on show in a disabled field, and files on show in an inline field. Defaults to 3. */
  maxOfImage?: number | null;
  /** Allowed extensions, with or without the dot. */
  extensions?: readonly string[] | null;
  /** Largest size of one file in MB. */
  maxSize?: number | null;
  /** Largest width of an image in pixels, for `type="image"`. */
  maxWidth?: number | null;
  maxHeight?: number | null;
  /** Makes larger images smaller, down to this number of pixels. */
  scaleToPixel?: number | null;
  /** Returns a message to refuse an image. For `type="image"`. */
  imageValidator?: (image: HTMLImageElement) => string | null | undefined;
  /** The field needs a value. The message shows after the field was used or the form was submitted. */
  required?: boolean | '' | null;
  /** Locks the field and leaves it out of `form.value`. */
  disabled?: boolean | '' | null;
  /** An error from outside, such as from the server. The field is not valid as long as it is set. */
  inlineError?: string | null;
  /** Shows an icon instead of the message under the field. */
  hideInlineError?: boolean;
  /** Picks one of the configurations of `SdUploadFileProvider`. */
  configurationKey?: string;
  upload?: SdUploadFileFuncUpload<TArgs>;
  details?: SdUploadFileFuncDetails<TArgs>;
  download?: SdUploadFileFuncDownload<TArgs>;
  /** Goes to `upload`, `details` and `download`. */
  args?: TArgs;
}
