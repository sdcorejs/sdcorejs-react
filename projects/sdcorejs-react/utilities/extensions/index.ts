export { ObjectUtilities } from '@sdcorejs/utils/fns';
export { SdUtilities } from './src/utilities.js';
export type { SdUploadOption } from './src/utilities.js';
export { sdFindHighlightRanges, sdNormalizeSearchText } from './src/text-search.js';
export type { SdHighlightRange } from './src/text-search.js';
export { sdSanitizeEditorHtml } from './src/html-sanitizer.js';
export {
  SD_NON_BROWSER_ORIGIN,
  sdIsAllowedOrigin,
  sdIsExternalHttpUrl,
  sdIsPathPrefix,
  sdIsSafeResourceUrl,
  sdMatchesSecureRoute,
  sdOpenExternal,
  sdParseUrl,
  sdResolveBaseOrigin,
} from './src/url-safety.js';
