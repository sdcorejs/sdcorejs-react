import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup, configure } from '@testing-library/react';
// One second is short for a busy computer. A missing element still fails before the test runs out of time.
configure({ asyncUtilTimeout: 4000 });
afterEach(cleanup);
if (typeof window !== 'undefined') {
  window.matchMedia ??= (query) => ({
    media: query,
    matches: false,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {
      return true;
    },
  });
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
