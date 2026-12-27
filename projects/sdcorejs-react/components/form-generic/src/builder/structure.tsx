// Adapted from SDCoreJS Angular v19 at 085d4788d (components/form-generic/src/components/form-builder/palette/structure), MIT.
import { useRef, type KeyboardEvent } from 'react';
import { glyph } from '../../../icon/src/glyph.js';
import { GlyphChevronDown, GlyphChevronRight, GlyphEyeOff, GlyphZap } from '../../../icon/src/lucide.js';
import { useBuilder, useBuilderText, useBuilderValue } from './state/builder-context.js';
import { isGroup, type BuilderItem } from './state/builder-document.js';
import { itemIcon, itemLabel } from './state/builder-palette.js';

interface Node {
  readonly item: BuilderItem;
  readonly parentId?: string;
  /** Of a group only. */
  readonly expanded?: boolean;
}
interface Shape {
  readonly key?: string;
  readonly hidden?: boolean;
  readonly rules?: Record<string, unknown>;
}

function nodesOf(elements: readonly BuilderItem[], collapsed: ReadonlySet<string>): Node[] {
  return elements.flatMap((item): Node[] => {
    if (!isGroup(item)) return [{ item }];
    const expanded = !collapsed.has(item.id);
    const inner = expanded ? (item.elements ?? []) : [];
    return [{ item, expanded }, ...inner.map((child): Node => ({ item: child, parentId: item.id }))];
  });
}

/** The elements of the page as a tree. Choosing one selects it on the canvas and moves the focus there. */
export function Structure() {
  const { store } = useBuilder();
  const { t, tx } = useBuilderText();
  const elements = useBuilderValue((s) => s.doc.elements);
  const collapsed = useBuilderValue((s) => s.state.collapsed);
  const selectedId = useBuilderValue((s) => s.state.selectedId);
  const tree = useRef<HTMLDivElement>(null);
  const nodes = nodesOf(elements, collapsed);
  if (!nodes.length) return <div className="sd-form-builder__none">{tx('structure.empty')}</div>;
  const stop = nodes.some(({ item }) => item.id === selectedId) ? selectedId : nodes[0]?.item.id;

  function choose({ item }: Node) {
    store.select(item.id);
    store.revealItem(item.id);
    store.requestFocus(item.id);
  }
  function onKeyDown(event: KeyboardEvent, node: Node, position: number) {
    const { key } = event;
    const focus = (index: number) => {
      const items = tree.current?.querySelectorAll<HTMLElement>('[role="treeitem"]');
      items?.[Math.max(0, Math.min(nodes.length - 1, index))]?.focus();
    };
    if (key === 'ArrowDown') focus(position + 1);
    else if (key === 'ArrowUp') focus(position - 1);
    else if (key === 'Home') focus(0);
    else if (key === 'End') focus(nodes.length - 1);
    else if (key === 'ArrowRight') {
      if (node.expanded === false) store.toggleCollapsed(node.item.id, false);
      else if (node.expanded && nodes[position + 1]?.parentId) focus(position + 1);
    } else if (key === 'ArrowLeft') {
      if (node.expanded) store.toggleCollapsed(node.item.id, true);
      else if (node.parentId) focus(nodes.findIndex(({ item }) => item.id === node.parentId));
    } else if (key === 'Enter' || key === ' ') choose(node);
    else return;
    event.preventDefault();
  }

  return (
    <div className="sd-form-builder__scroll">
      <div ref={tree} role="tree" aria-label={tx('tab.structure')}>
        {nodes.map((node, position) => {
          const { item, parentId, expanded } = node;
          const { key, hidden, rules } = item as unknown as Shape;
          const conditional = !!(
            rules?.['visible'] ||
            rules?.['hidden'] ||
            rules?.['disabled'] ||
            rules?.['required']
          );
          const detail = isGroup(item) ? tx('group-fields', { count: item.elements?.length ?? 0 }) : key;
          return (
            <div
              key={item.id}
              className="sd-form-builder__node"
              role="treeitem"
              data-tree-id={item.id}
              data-child={!!parentId || undefined}
              data-hidden={hidden || undefined}
              aria-level={parentId ? 2 : 1}
              aria-selected={item.id === selectedId}
              aria-expanded={expanded}
              tabIndex={item.id === stop ? 0 : -1}
              onClick={() => choose(node)}
              onKeyDown={(event) => onKeyDown(event, node, position)}
            >
              <span
                className="sd-form-builder__twisty"
                aria-hidden="true"
                onClick={(event) => {
                  if (expanded === undefined) return;
                  event.stopPropagation();
                  store.toggleCollapsed(item.id);
                }}
              >
                {expanded !== undefined && (expanded ? <GlyphChevronDown /> : <GlyphChevronRight />)}
              </span>
              {glyph(itemIcon(item))}
              <span className="sd-form-builder__node-text">
                <span>{itemLabel(item, t)}</span>{' '}
                {detail && <span data-detail={key ? 'key' : ''}>{detail}</span>}
              </span>
              {hidden && (
                <span role="img" aria-label={tx('hidden')} title={tx('hidden')}>
                  <GlyphEyeOff />
                </span>
              )}
              {conditional && (
                <span role="img" aria-label={tx('conditional')} title={tx('conditional')}>
                  <GlyphZap />
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
