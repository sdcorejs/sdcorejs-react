import type { Ref } from 'react';
import type { SdFormControl, SdFormControlOptions, SdLabelPlacement } from '../../models/index.js';
import type {
  SdScanFormat,
  SdScanCameraMode,
  SdScanDecoder,
  SdScanDuplicateMode,
  SdScanError,
  SdScanEvent,
  SdScanFeedback,
  SdScanInputSize,
  SdScanTerminator,
  SdScanValidator,
} from './scan-input.model.js';

export interface SdScanInputProps extends Omit<
  SdFormControlOptions<string>,
  'empty' | 'requiredMessage' | 'validationError'
> {
  ref?: Ref<SdScanInputRef>;
  id?: string;
  autoId?: string | null;
  label?: string | null;
  /** @deprecated React uses a separate label above the editor. Kept for compatibility. */
  labelPlacement?: SdLabelPlacement;
  placeholder?: string | null;
  helperText?: string | null;
  hideInlineError?: boolean;
  size?: SdScanInputSize;
  formats?: readonly SdScanFormat[] | null;
  terminators?: readonly SdScanTerminator[];
  wedgeInterval?: number;
  camera?: SdScanCameraMode;
  cameraContinuous?: boolean;
  /** A decoder for this field. Use null to turn camera decoding off. */
  decoder?: SdScanDecoder | null;
  keepFocus?: boolean;
  virtualKeyboard?: boolean;
  duplicate?: SdScanDuplicateMode;
  duplicateWindow?: number;
  validate?: SdScanValidator;
  queueSize?: number;
  historySize?: number;
  undoable?: boolean;
  feedback?: SdScanFeedback;
  onKeepFocusChange?: (keep: boolean) => void;
  onModelChange?: (code: string | null) => void;
  onSdChange?: (code: string | null) => void;
  onSdFocus?: () => void;
  onSdBlur?: (code: string | null) => void;
  onSdScan?: (event: SdScanEvent) => void;
  onSdScanError?: (error: SdScanError) => void;
  onSdUndo?: (event: SdScanEvent) => void;
}
export interface SdScanInputRef {
  readonly formControl: SdFormControl<string>;
  focus(): void;
  clear(): void;
  /** Check decoder support, then request video. Concurrent open calls share one attempt. */
  openCamera(): Promise<void>;
  /** Cancel pending access or stop active media, then restore focus to the field or camera trigger. */
  closeCamera(): void;
  reValidate(): void;
}
