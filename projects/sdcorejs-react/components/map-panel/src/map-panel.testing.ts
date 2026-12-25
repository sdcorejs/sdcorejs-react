// Adapted from SDCoreJS Angular v19 at 085d4788d (components/map-panel), MIT.
import type {
  SdMapPanelAdapter,
  SdMapPanelContext,
  SdMapPanelHandle,
  SdMapPanelItem,
  SdMapPanelMarker,
} from './map-panel.model.js';

type Method = 'mount' | 'setItems' | 'highlight' | 'focus' | 'fitBounds' | 'resize' | 'destroy';

/** An adapter for the tests. It writes down what the panel asked, for example `['focus', '02']`. */
export class FakeMapAdapter implements SdMapPanelAdapter {
  readonly calls: [Method, ...unknown[]][] = [];
  /** What `mount` answers: a map, an error, or nothing until `answer()`. */
  mode: 'map' | 'error' | 'wait' = 'map';
  /** The method that throws. */
  broken?: Method;
  context!: SdMapPanelContext;
  host!: HTMLElement;
  markers: readonly SdMapPanelMarker<unknown>[] = [];
  answer: () => void = () => undefined;

  async mount<T>(host: HTMLElement, context: SdMapPanelContext): Promise<SdMapPanelHandle<T>> {
    this.calls.push(['mount']);
    this.host = host;
    this.context = context;
    if (this.mode === 'error') throw new Error('no map');
    if (this.mode === 'wait') await new Promise<void>((resolve) => (this.answer = resolve));
    const note = (method: Method, ...args: unknown[]) => {
      this.calls.push([method, ...args]);
      if (method === this.broken) throw new Error(method + ' failed');
    };
    return {
      setItems: (markers) => {
        this.markers = markers;
        note(
          'setItems',
          markers.map(({ id }) => id),
        );
      },
      highlight: (id) => note('highlight', id),
      focus: (id) => note('focus', id),
      fitBounds: (ids) => note('fitBounds', ids),
      resize: () => note('resize'),
      destroy: () => note('destroy'),
    };
  }

  of(method: Method): unknown[] {
    return this.calls.filter(([name]) => name === method).map(([, first]) => first);
  }
}

export interface Unit {
  readonly code: string;
}

/** Nine items in three layers. 03 has no position and 09 no layer. */
export function sampleItems(now = Date.now()): SdMapPanelItem<Unit>[] {
  const at = (minutes: number) => new Date(now - minutes * 60_000);
  const item = (
    id: string,
    kind: 'vehicle' | 'drop' | 'depot',
    position: [number, number] | null,
    more: Partial<SdMapPanelItem<Unit>> = {},
  ): SdMapPanelItem<Unit> => ({
    id,
    title: { vehicle: 'Xe ', drop: 'Drop ', depot: 'Depot ' }[kind] + id,
    label: id,
    color: ({ vehicle: 'primary', drop: 'success', depot: 'warning' } as const)[kind],
    layer: kind,
    position: position && { lat: position[0], lng: position[1] },
    data: { code: kind[0]!.toUpperCase() + id },
    ...more,
  });
  return [
    item('01', 'vehicle', [10.78, 106.7], { subtitle: 'Team A', updatedAt: at(1) }),
    item('02', 'vehicle', [10.8, 106.66], { subtitle: 'Team A', updatedAt: at(2) }),
    item('03', 'vehicle', null, { subtitle: 'Team B' }),
    item('04', 'drop', [10.76, 106.68]),
    item('05', 'drop', [10.75, 106.71]),
    item('06', 'drop', [10.82, 106.62]),
    item('07', 'depot', [10.85, 106.75], { label: 'K7' }),
    item('08', 'depot', [10.73, 106.6], { label: 'K8' }),
    {
      id: '09',
      title: 'Meeting point 09',
      label: '09',
      color: 'info',
      position: { lat: 10.79, lng: 106.69 },
      data: { code: 'P09' },
    },
  ];
}

export const SAMPLE_LAYERS = [
  { id: 'vehicle', label: 'Vehicles', color: 'primary' },
  { id: 'drop', label: 'Drops', color: 'success' },
  { id: 'depot', label: 'Depots', color: 'warning' },
] as const;
