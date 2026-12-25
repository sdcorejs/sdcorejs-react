// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/components/page: table of contents), MIT.
import type { SdSectionRegistry } from '../../../../components/section/src/section-registry.js';
import { ValueChannel } from '../../../../services/subscription.js';

export interface PageTocItem {
  readonly title: string;
  readonly element: HTMLElement;
}
interface Entry {
  readonly title?: string | null;
  readonly element: HTMLElement;
}
/** A section whose top edge is this close to the top of the scroll area has reached it. */
const TOLERANCE = 8;
/** Without a scroll event for this long, the scrolling a click started is over. */
const IDLE = 150;

/** `#/orders#stock`: the router keeps the route in the first fragment. */
const routeHash = () =>
  window.location.hash.startsWith('#/') ? '#' + window.location.hash.split('#', 2)[1]! : '';
function linkedSection() {
  const hash = window.location.hash.slice(1);
  try {
    return decodeURIComponent(routeHash() ? (hash.split('#')[1] ?? '') : hash);
  } catch {
    return '';
  }
}

/** The sections of a page, the one being read, and scrolling to another one. */
export class PageToc implements SdSectionRegistry {
  readonly items = new ValueChannel<readonly PageTocItem[]>([]);
  readonly active = new ValueChannel(0);
  #entries: readonly Entry[] = [];
  #area: HTMLElement | null = null;
  #content: HTMLElement | null = null;
  #resize: ResizeObserver | null = null;
  // Smooth scrolling passes the sections in between. The chosen one stays marked until it ends. An element, because the
  // list can change on the way.
  #clicked: HTMLElement | null = null;
  #timer: ReturnType<typeof setTimeout> | undefined;
  // The section of the address stays in view while the content above it loads. Empty once the reader takes over.
  #linked: string | undefined;
  #linkedTop = 0;

  register(section: { readonly title?: string | null }, element: HTMLElement) {
    const entry = { title: section.title, element };
    this.#entries = [...this.#entries, entry];
    this.#collect();
    return () => {
      this.#entries = this.#entries.filter((other) => other !== entry);
      this.#collect();
    };
  }

  /** Follow a scroll area and the sections in its content. */
  attach(area: HTMLElement, content: HTMLElement) {
    this.#area = area;
    this.#content = content;
    const onScroll = () => {
      if (this.#linked && area.scrollTop !== this.#linkedTop) this.#release();
      if (this.#clicked) this.#wait();
      this.#sync();
    };
    const onScrollEnd = () => this.#clicked && this.#arrive();
    area.addEventListener('scroll', onScroll, { passive: true });
    area.addEventListener('scrollend', onScrollEnd);
    this.#collect();
    return () => {
      area.removeEventListener('scroll', onScroll);
      area.removeEventListener('scrollend', onScrollEnd);
      this.#resize?.disconnect();
      this.#resize = null;
      clearTimeout(this.#timer);
      this.#area = this.#content = this.#clicked = null;
    };
  }

  open(index: number) {
    const item = this.items.value[index];
    if (!item) return;
    this.#release();
    this.#mark(index);
    this.#clicked = item.element;
    this.#wait();
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.#scrollTo(item.element, calm ? 'instant' : 'smooth');
    const { id } = item.element;
    if (!id) return;
    const { pathname, search } = window.location;
    // The section replaces the one in the address, so Back leaves the page.
    const address = pathname + search + routeHash() + '#' + encodeURIComponent(id);
    window.history.replaceState(window.history.state, '', address);
  }

  /** Go to the section of the address. Call it when the list is on the page, because it takes room. */
  restore() {
    this.#linked ??= linkedSection();
    if (!this.#linked || !this.#area) return;
    const target = this.items.value.find(({ element }) => element.id === this.#linked);
    if (!target) return;
    this.#area.dataset.linked = 'true';
    this.#scrollTo(target.element, 'instant');
    this.#linkedTop = this.#area.scrollTop;
  }

  #scrollTo(element: HTMLElement, behavior: ScrollBehavior) {
    const area = this.#area;
    if (!area) return;
    const top =
      area.scrollTop +
      element.getBoundingClientRect().top -
      area.getBoundingClientRect().top -
      area.clientTop;
    area.scrollTo({ top, behavior });
  }
  #release() {
    this.#linked = '';
    delete this.#area?.dataset.linked;
  }
  #mark(index: number) {
    if (index !== this.active.value) this.active.next(index);
  }

  #collect() {
    const content = this.#content;
    if (!content) return;
    const items = this.#entries
      .filter((entry): entry is PageTocItem => !!entry.title && content.contains(entry.element))
      .sort((left, right) =>
        left.element.compareDocumentPosition(right.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
      );
    const before = this.items.value;
    if (items.length !== before.length || items.some((item, index) => item !== before[index])) {
      this.items.next(items);
      this.#observe();
    }
    // A section that came or went moves the others without a scroll event.
    this.#sync();
  }

  // A table that loaded or a section that folded moves the others too.
  #observe() {
    this.#resize?.disconnect();
    if (!this.#area || !this.items.value.length || typeof ResizeObserver === 'undefined') return;
    this.#resize ??= new ResizeObserver(() => {
      if (this.#linked) this.restore();
      this.#sync();
    });
    this.#resize.observe(this.#area);
    for (const { element } of this.items.value) this.#resize.observe(element);
  }

  // Not every browser has `scrollend`, and nothing scrolls when the section is already there.
  #wait() {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.#arrive(), IDLE);
  }
  #arrive() {
    clearTimeout(this.#timer);
    const target = this.#clicked;
    this.#clicked = null;
    if (!target || !this.#area) return;
    const index = this.items.value.findIndex(({ element }) => element === target);
    const area = this.#area.getBoundingClientRect();
    const { top } = target.getBoundingClientRect();
    // A section near the end cannot reach the top. It stays marked while it is in view.
    if (index >= 0 && top >= area.top - TOLERANCE && top < area.bottom) this.#mark(index);
    else this.#sync();
  }

  #sync() {
    const items = this.items.value;
    const area = this.#area;
    if (!items.length || !area) return;
    if (this.#clicked) {
      const clicked = items.findIndex(({ element }) => element === this.#clicked);
      if (clicked >= 0) return this.#mark(clicked);
      this.#clicked = null;
      clearTimeout(this.#timer);
    }
    // At the end of the page the last section is being read, also when it never reaches the top. A page that shows
    // everything at once has no end to scroll to.
    if (area.scrollTop > 0 && area.scrollTop + area.clientHeight >= area.scrollHeight - 1)
      return this.#mark(items.length - 1);
    const top = area.getBoundingClientRect().top + TOLERANCE;
    let reading = 0;
    for (const [index, { element }] of items.entries())
      if (element.getBoundingClientRect().top <= top) reading = index;
    this.#mark(reading);
  }
}
