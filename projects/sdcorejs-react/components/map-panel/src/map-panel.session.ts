// Adapted from SDCoreJS Angular v19 at 085d4788d (components/map-panel), MIT.
import type { SdMapPanelAdapter, SdMapPanelHandle, SdMapPanelMarker } from './map-panel.model.js';

export type MapPanelStatus = 'idle' | 'loading' | 'ready' | 'error';
export interface MapPanelListener {
  /** The user picked a marker. */
  select(id: string): void;
  error(error: unknown): void;
}

/** Calls its action once in the next frame, however often it is asked. */
class Frame {
  #id = 0;
  ask(action: () => void): void {
    this.#id ||= requestAnimationFrame(() => {
      this.#id = 0;
      action();
    });
  }
  cancel(): void {
    if (this.#id) cancelAnimationFrame(this.#id);
    this.#id = 0;
  }
}

/** The map of one panel: at most one adapter is mounted, and nothing of an older one is heard. */
export class MapPanelSession<T> {
  readonly #listeners = new Set<() => void>();
  readonly #highlight = new Frame();
  readonly #resize = new Frame();
  #status: MapPanelStatus = 'idle';
  #on: MapPanelListener = { select: () => undefined, error: () => undefined };
  /** The adapter that is mounted, is being mounted or failed. */
  #adapter: SdMapPanelAdapter | null = null;
  #handle: SdMapPanelHandle<T> | null = null;
  /** Counts mounts and removals, to tell a late answer from a current one. */
  #turn = 0;
  #markers: readonly SdMapPanelMarker<T>[] = [];
  #sent: readonly SdMapPanelMarker<T>[] | null = null;
  #selected: string | null = null;
  /** The marker that the map was last moved to, so a selection moves it once. */
  #panned: string | null = null;
  #hovered: string | null = null;
  #focused: string | null = null;
  #highlighted: string | null = null;

  readonly snapshot = () => this.#status;
  readonly subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };
  listen(on: MapPanelListener): void {
    this.#on = on;
  }

  /** Mounts in `host`. Without a host, which means that the map is hidden, a new adapter waits. */
  use(adapter: SdMapPanelAdapter | null, host: HTMLElement | null): void {
    if (adapter !== this.#adapter) this.stop();
    if (adapter && host && !this.#adapter) this.#mount(adapter, host);
  }

  stop(): void {
    this.#clear();
    this.#adapter = null;
    this.#set('idle');
  }

  /** The adapter only hears of another list. */
  show(markers: readonly SdMapPanelMarker<T>[]): void {
    this.#markers = markers;
    this.#send();
  }

  /** Moves the map to the marker, unless the user picked it there. */
  select(id: string | null): void {
    this.#selected = id;
    if (id === null) this.#panned = null;
    else if (id !== this.#panned) this.pan(id);
  }

  pan(id: string): void {
    if (this.#status !== 'ready' || !this.#markers.some((marker) => marker.id === id)) return;
    this.#panned = id;
    this.#call((handle) => handle.focus(id));
  }

  hover(id: string | null): void {
    this.#hovered = id;
    this.#point();
  }
  focus(id: string | null): void {
    this.#focused = id;
    this.#point();
  }

  fit(): void {
    const ids = this.#markers.map((marker) => marker.id);
    this.#call((handle) => handle.fitBounds(ids));
  }

  resize(): void {
    if (this.#handle) this.#resize.ask(() => this.#call((handle) => handle.resize?.()));
  }

  #mount(adapter: SdMapPanelAdapter, host: HTMLElement): void {
    this.#adapter = adapter;
    const turn = ++this.#turn;
    const current = () => turn === this.#turn;
    this.#set('loading');
    let pending: Promise<SdMapPanelHandle<T>>;
    try {
      pending = adapter.mount<T>(host, {
        select: (id) => {
          if (!current()) return;
          // The user looks at the marker already.
          this.#panned = String(id);
          this.#on.select(String(id));
        },
        reportError: (error) => {
          if (current()) this.#fail(error);
        },
      });
    } catch (error) {
      this.#fail(error);
      return;
    }
    Promise.resolve(pending).then(
      (handle) => {
        if (current()) this.#ready(handle);
        else this.#destroy(handle);
      },
      (error: unknown) => {
        if (current()) this.#fail(error);
      },
    );
  }

  #ready(handle: SdMapPanelHandle<T>): void {
    this.#handle = handle;
    this.#panned = null;
    this.#send();
    // The first list can fail too.
    if (this.#handle !== handle) return;
    this.#set('ready');
    this.select(this.#selected);
    this.#point();
  }

  #send(): void {
    if (!this.#handle || this.#markers === this.#sent) return;
    const markers = (this.#sent = this.#markers);
    this.#call((handle) => handle.setItems(markers));
  }

  /** At most one `highlight` in a frame, and only for another marker. */
  #point(): void {
    if (!this.#handle) return;
    this.#highlight.ask(() => {
      const target = this.#hovered ?? this.#focused;
      if (target === this.#highlighted) return;
      this.#highlighted = target;
      this.#call((handle) => handle.highlight(target));
    });
  }

  #call(action: (handle: SdMapPanelHandle<T>) => void): void {
    if (!this.#handle) return;
    try {
      action(this.#handle);
    } catch (error) {
      this.#fail(error);
    }
  }

  #fail(error: unknown): void {
    this.#clear();
    this.#set('error');
    this.#on.error(error);
  }

  #clear(): void {
    ++this.#turn;
    this.#highlight.cancel();
    this.#resize.cancel();
    const handle = this.#handle;
    this.#handle = this.#sent = this.#highlighted = null;
    if (handle) this.#destroy(handle);
  }

  #destroy(handle: SdMapPanelHandle<T>): void {
    try {
      handle.destroy();
    } catch {
      // It is gone either way.
    }
  }

  #set(status: MapPanelStatus): void {
    if (status === this.#status) return;
    this.#status = status;
    for (const listener of [...this.#listeners]) listener();
  }
}
