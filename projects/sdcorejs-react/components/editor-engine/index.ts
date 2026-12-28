/** The parts of the editors for own ones. This entry needs the tiptap packages, see components/editor/sd-editor.md in the repository. */
export { SdEditorEngine } from './src/engine/editor-engine.js';
export { SdEditorImportError } from './src/engine/editor-engine.models.js';
export type * from './src/engine/editor-engine.models.js';
export {
  SdEditorSurface,
  type SdEditorSurfaceProps,
  type SdEditorSurfaceRef,
} from './src/surface/editor-surface.component.js';
