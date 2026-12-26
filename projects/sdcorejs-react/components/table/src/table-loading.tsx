// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/services/table-loading), MIT.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { SdTableColumnNormal, SdTableOptionLoading } from './table.types.js';

export type LoadingSettings = Required<Omit<SdTableOptionLoading, 'skeletonRows'>> & {
  skeletonRows?: number;
};
const maxRows = 20;

/** The first value that makes sense: of the table, then of the configuration, then the default. */
export function loadingSettings(...sources: (SdTableOptionLoading | null | undefined)[]): LoadingSettings {
  const flag = (field: 'skeleton' | 'dim') =>
    sources.map((source) => source?.[field]).find((value) => typeof value === 'boolean') ?? true;
  const count = (field: 'skeletonRows' | 'showDelay' | 'minDuration') =>
    sources
      .map((source) => source?.[field])
      .find((value) => typeof value === 'number' && Number.isFinite(value) && value >= 0);
  const rows = count('skeletonRows');
  return {
    skeleton: flag('skeleton'),
    skeletonRows: rows === undefined ? undefined : Math.min(maxRows, Math.max(1, Math.floor(rows))),
    showDelay: count('showDelay') ?? 300,
    minDuration: count('minDuration') ?? 400,
    dim: flag('dim'),
  };
}

/** Rows to draw while there are none. A box with a fixed height is filled, its end is cut off. */
export const skeletonRows = (settings: LoadingSettings, pageSize: number, fill: boolean) =>
  settings.skeletonRows ?? Math.min(fill ? maxRows : 5, pageSize);

/**
 * `skeleton`: no rows yet. `refresh`: the rows stay and a bar shows, only when a read takes longer than `showDelay`.
 * `none`: nothing to show, also in the first moments of a read.
 */
export type LoadingView = 'none' | 'skeleton' | 'refresh';
export function useLoadingView(busy: boolean, rows: boolean, settings: LoadingSettings) {
  const { skeleton, showDelay, minDuration } = settings;
  const [bar, setBar] = useState(false);
  const since = useRef(0);
  const refreshing = busy && rows;
  useEffect(() => {
    if (refreshing === bar) return;
    const wait = refreshing ? showDelay : rows ? since.current + minDuration - Date.now() : 0;
    const timer = setTimeout(
      () => {
        since.current = Date.now();
        setBar(refreshing);
      },
      Math.max(0, wait),
    );
    return () => clearTimeout(timer);
  }, [refreshing, bar, rows, showDelay, minDuration]);
  // An empty or failed result takes the rows away, and the bar with them.
  const view: LoadingView =
    busy && !rows ? (skeleton ? 'skeleton' : 'none') : bar && rows ? 'refresh' : 'none';
  // A result is told only after the reader heard that the table was reading.
  const [told, setTold] = useState(false);
  const telling = view !== 'none' || (busy && !rows);
  if (telling && !told) setTold(true);
  if (told && busy && !telling) setTold(false);
  return { view, told: telling ? ('loading' as const) : told ? ('loaded' as const) : undefined };
}

const texts = [72, 54, 84, 62, 46];
const numbers = [64, 48, 80, 56, 72];
const fixed: Readonly<Record<string, string>> = {
  date: '76px',
  datetime: '116px',
  time: '44px',
  boolean: '40px',
};
/** A grey shape as wide as the values of a column usually are. */
function boneStyle<T>(column: SdTableColumnNormal<T>, step: number): CSSProperties {
  if (column.useBadge) return { width: '64px', height: '20px', borderRadius: '10px' };
  if (!column.cell?.templateRef) {
    if (column.type === 'number') return { width: numbers[step % 5] + '%', maxWidth: '120px' };
    const width = fixed[column.type];
    if (width) return { width, maxWidth: '100%' };
  }
  return { width: texts[step % 5] + '%', maxWidth: '240px' };
}
/** The cell of a row that is not there yet. */
export function SkeletonCell<T>({
  name,
  column,
  row,
  position,
}: {
  /** The key of the table column. */
  name: string;
  column?: SdTableColumnNormal<T>;
  row: number;
  /** Which data column it is. */
  position: number;
}) {
  if (column) return <span className="sd-table__bone" style={boneStyle(column, row + position)} />;
  if (name === 'selection')
    return <span className="sd-table__bone" style={{ width: '16px', height: '16px' }} />;
  if (name === 'index') return <span className="sd-table__bone" style={{ width: '16px' }} />;
  return null;
}
/** Phone cards that are not there yet. */
export function SkeletonCards({ count }: { count: number }) {
  return (
    <ul className="sd-table__cards" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <li key={index} className="sd-table__card">
          <div className="sd-table__card-body">
            {[62, 46, 84].map((width) => (
              <span key={width} className="sd-table__bone" style={{ width: width + '%' }} />
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}
