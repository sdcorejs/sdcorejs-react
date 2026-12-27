import { useEffect, useRef, type RefObject } from 'react';
import type { SdTableRef } from '../../../../components/table/index.js';
import { useSdPageList } from '../../../layout/index.js';
import { ValueChannel, type SdValueObserver } from '../../../../services/subscription.js';
import { useObserved } from '../../../../services/use-observed.js';

/** Counts what an API service saved, so a list knows that it is old. */
export class RecordChanges {
  readonly #count = new ValueChannel(0);

  get count(): SdValueObserver<number> {
    return this.#count;
  }

  /** Something was created, updated or deleted. */
  readonly add = (): void => this.#count.next(this.#count.value + 1);
}

export interface ReloadAfterChangesProps<T> {
  changes: RecordChanges;
  table: RefObject<SdTableRef<T> | null>;
  /** Something lies over the list, for example a drawer. The list reads once it is gone. */
  waits?: boolean;
}

/**
 * Reads the table again after a change, on the same page with the same filters. While the page of a record is open the
 * list waits: it reads once when the user comes back. Render it inside `SdPageList`.
 */
export function ReloadAfterChanges<T>({ changes, table, waits = false }: ReloadAfterChangesProps<T>) {
  const count = useObserved(changes.count);
  const covered = useSdPageList()?.childActive || waits;
  const seen = useRef(count);
  useEffect(() => {
    if (covered || seen.current === count) return;
    seen.current = count;
    table.current?.reload();
  }, [covered, count, table]);
  return null;
}
