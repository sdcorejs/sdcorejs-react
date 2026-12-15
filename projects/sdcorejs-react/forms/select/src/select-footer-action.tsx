import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { SdSelectFooterActionContext, SdSelectFooterActionWhen } from './select.types.js';

function sameRows<T>(a: T[], b: T[]) {
  return a === b || (a.length === b.length && a.every((item, index) => Object.is(item, b[index])));
}

export interface SdSelectFooterActionProps<T = unknown> {
  context: SdSelectFooterActionContext<T>;
  when?: SdSelectFooterActionWhen<T>;
  children: ReactNode | ((context: SdSelectFooterActionContext<T>) => ReactNode);
}

/** Project one action into renderFooter. Wait for the current predicate before exposing its content. */
export function SdSelectFooterAction<T = unknown>({
  context,
  when = 'always',
  children,
}: SdSelectFooterActionProps<T>) {
  // Ant recreates popup props when focus moves. Remounting an unchanged action would lose focus.
  const [snapshot, setSnapshot] = useState(context);
  if (
    typeof when === 'function' &&
    (snapshot.searchText !== context.searchText ||
      !sameRows(snapshot.filteredItems, context.filteredItems) ||
      !sameRows(snapshot.selectedItems, context.selectedItems))
  )
    setSnapshot(context);
  const request = useMemo(
    () => (typeof when === 'function' ? { when, context: snapshot } : undefined),
    [when, snapshot],
  );
  const [allowed, approve] = useState<typeof request>();
  useEffect(() => {
    if (!request) return;
    let current = true;
    async function evaluate() {
      if (!current || !request) return;
      try {
        const visible = await request.when(request.context);
        if (current && visible) approve(request);
      } catch {
        // Hidden actions stay unavailable when their condition fails.
      }
    }
    void Promise.resolve().then(evaluate);
    return () => {
      current = false;
    };
  }, [request]);
  const visible =
    when === 'always' ||
    (when === 'empty' && context.searchText.trim().length > 0 && context.filteredItems.length === 0) ||
    (when === 'has-result' && context.filteredItems.length > 0) ||
    (request !== undefined && request === allowed);
  if (!visible) return null;
  return (
    <div className="sd-selection__action">
      {typeof children === 'function' ? children(context) : children}
    </div>
  );
}
