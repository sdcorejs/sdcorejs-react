// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/core/mock-api/mock-backend.factory), MIT.
import { PatternMockBackend } from './mock-backend.js';
import { PATTERN_MOCK_RESOURCES } from './resources/index.js';

/** Loaded on the first mock request (see `PatternMockApiState.backend()`). */
export function createPatternMockBackend(storage: 'session' | 'none'): PatternMockBackend {
  return new PatternMockBackend(PATTERN_MOCK_RESOURCES, storage);
}
