import { keyedConfiguration } from '../../../core/keyed-configuration.js';
import type { ISdEditorConfiguration } from './editor.types.js';

/** Tells every editor below how to save pictures. An inner provider adds to the outer one. */
export const [SdEditorProvider, useEditorConfiguration] =
  keyedConfiguration<ISdEditorConfiguration>('SdEditorProvider');
