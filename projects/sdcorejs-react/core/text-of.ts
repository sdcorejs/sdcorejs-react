import { Children, isValidElement, type ReactNode } from 'react';

/** The plain text of a node, for a name or an announcement. A component that renders its own text has none. */
export function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return Array.isArray(node) ? Children.toArray(node).map(textOf).join('') : '';
}
