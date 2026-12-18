import type { SdValueObserver } from '../subscription.js';
import {
  SD_VIEWPORT_DEFAULT_BREAKPOINTS,
  sdNormalizeViewportBreakpoints,
  type ISdViewportConfiguration,
  type SdViewport,
  type SdViewportBreakpoints,
  type SdViewportSnapshot,
} from './viewport.model.js';

/** Window size and breakpoint. It listens to the window only while something is subscribed. */
export class SdViewportService implements SdValueObserver<SdViewportSnapshot> {
  readonly breakpoints: Readonly<SdViewportBreakpoints>;
  readonly #viewport: SdViewport | null;
  readonly #listeners = new Set<(value: SdViewportSnapshot) => void>();
  #closed = false;
  #value?: SdViewportSnapshot;

  constructor({ breakpoints, viewport }: ISdViewportConfiguration = {}, document?: Document | null) {
    this.breakpoints = sdNormalizeViewportBreakpoints(breakpoints ?? SD_VIEWPORT_DEFAULT_BREAKPOINTS);
    const page = document === undefined ? globalThis.document : document;
    this.#viewport = viewport === undefined ? (page?.defaultView ?? null) : viewport;
  }
  get closed() {
    return this.#closed;
  }
  get value(): SdViewportSnapshot {
    const width = this.#viewport?.innerWidth ?? Number.MAX_SAFE_INTEGER;
    const height = this.#viewport?.innerHeight ?? Number.MAX_SAFE_INTEGER;
    // Readers compare by identity, so an unchanged size returns the same object.
    if (this.#value?.width !== width || this.#value.height !== height)
      this.#value = this.#measure(width, height);
    return this.#value;
  }
  /** What a server renders. The first browser render has to match it. */
  get serverValue(): SdViewportSnapshot {
    return serverSnapshot;
  }
  subscribe(listener: (value: SdViewportSnapshot) => void) {
    if (this.#closed) return () => {};
    const relay = (value: SdViewportSnapshot) => listener(value);
    if (!this.#listeners.size) this.#viewport?.addEventListener('resize', this.#resize);
    this.#listeners.add(relay);
    relay(this.value);
    return () => {
      if (this.#listeners.delete(relay) && !this.#listeners.size) this.#stop();
    };
  }
  destroy() {
    this.#closed = true;
    this.#listeners.clear();
    this.#stop();
  }

  readonly #resize = () => {
    const before = this.#value;
    const value = this.value;
    if (value !== before) for (const listener of [...this.#listeners]) listener(value);
  };
  #stop() {
    this.#viewport?.removeEventListener('resize', this.#resize);
  }
  #measure(width: number, height: number): SdViewportSnapshot {
    const { desktop, tablet } = this.breakpoints;
    return snapshot(width, height, width >= desktop ? 'desktop' : width >= tablet ? 'tablet' : 'mobile');
  }
}

function snapshot(
  width: number,
  height: number,
  currentBreakpoint: SdViewportSnapshot['currentBreakpoint'],
): SdViewportSnapshot {
  return Object.freeze({
    width,
    height,
    currentBreakpoint,
    isMobile: currentBreakpoint === 'mobile',
    isTablet: currentBreakpoint === 'tablet',
    isDesktop: currentBreakpoint === 'desktop',
  });
}
const serverSnapshot = snapshot(Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, 'desktop');
