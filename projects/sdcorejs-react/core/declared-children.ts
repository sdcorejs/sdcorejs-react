import { Children, Fragment, isValidElement, type ReactNode } from 'react';

// Owners build element ids from the key, and a list of ids is split at spaces.
const idPart = (key: unknown) =>
  String(key).replace(/[^\w.$:=-]|_/g, (char) => '_' + char.codePointAt(0)!.toString(16) + '_');

/** Collect the direct children that declare one item, also inside fragments and lists. */
export function declaredChildren<P extends object>(
  children: ReactNode,
  type: (props: P) => ReactNode,
  prefix = '',
): { key: string; props: P }[] {
  return Children.toArray(children).flatMap((child) => {
    if (!isValidElement<P & { children?: ReactNode }>(child)) return [];
    const key = prefix + idPart(child.key);
    if (child.type === Fragment) return declaredChildren(child.props.children, type, key);
    return child.type === type ? [{ key, props: child.props }] : [];
  });
}
