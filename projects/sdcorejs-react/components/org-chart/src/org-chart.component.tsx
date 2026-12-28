// Adapted from SDCoreJS Angular v19 at 085d4788d (components/org-chart), MIT.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { fieldFlag, type FieldFlag } from '../../../forms/models/src/field-flag.js';
import { GlyphChevronDown, GlyphChevronRight } from '../../icon/src/lucide.js';
import type { SdOrgChartItem, SdOrgChartItemContext, SdOrgChartOption } from './org-chart.model.js';
import { ariaName } from '../../../core/aria-name.js';

export interface SdOrgChartProps<T extends SdOrgChartItem = SdOrgChartItem> extends Partial<
  Omit<SdOrgChartOption<T>, 'collapsible'>
> {
  /** All settings in one object, like SdTable. What it holds wins over the single properties. */
  option?: SdOrgChartOption<T>;
  collapsible?: FieldFlag;
  /** Name of the chart for a screen reader, when no heading above it says what it shows. */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string;
}

const childrenOf = <T extends SdOrgChartItem>(item: T): readonly T[] => (item.children ?? []) as T[];

/** A tree of people, teams or departments, drawn from the top down with lines between the cards. */
export function SdOrgChart<T extends SdOrgChartItem = SdOrgChartItem>({
  option,
  ...props
}: SdOrgChartProps<T>) {
  const { t } = useSdI18n();
  const items = option?.items ?? props.items ?? [];
  const label = ariaName(props);
  const itemTemplate = option?.itemTemplate ?? props.itemTemplate;
  const collapsible = option?.collapsible ?? fieldFlag(props.collapsible, true);
  const onToggle = option?.onToggle ?? props.onToggle;
  const scope = option?.autoId ?? props.autoId;
  const autoId = scope ? 'components-org-chart-' + scope : undefined;

  /** What the user opened and closed. The cards move then, so it also says which button was where. */
  const [chosen, setChosen] = useState<{ of: Record<string, boolean>; button?: Element; left?: number }>({
    of: {},
  });
  const area = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);

  const empty = !items.length;
  useLayoutEffect(() => {
    const node = area.current;
    if (!node || empty) return;
    // The top of the chart is in the middle, which a phone would not show.
    node.scrollLeft = (node.scrollWidth - node.clientWidth) / 2;
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setScrolls(node.scrollWidth > node.clientWidth));
    observer.observe(node);
    observer.observe(node.firstElementChild!);
    return () => observer.disconnect();
  }, [empty]);
  useLayoutEffect(() => {
    const { button, left } = chosen;
    if (button && left !== undefined && area.current)
      area.current.scrollLeft += button.getBoundingClientRect().left - left;
  }, [chosen]);

  const isExpanded = (item: T) => !collapsible || (chosen.of[item.id] ?? item.expanded ?? true);
  const toggle = (item: T, button?: Element) => {
    if (!collapsible || !childrenOf(item).length) return;
    const expanded = !isExpanded(item);
    const left = button?.getBoundingClientRect().left;
    setChosen(({ of }) => ({ of: { ...of, [item.id]: expanded }, button, left }));
    onToggle?.({ item, expanded });
  };

  const card = (context: SdOrgChartItemContext<T>, idOf: (part: string) => string | undefined): ReactNode => {
    if (itemTemplate) return itemTemplate(context);
    const { image, title, description } = context.item;
    return (
      <>
        {/* The title below says who it is. */}
        {image && <img className="sd-org-chart__image" src={image} alt="" data-autoid={idOf('image')} />}
        <div className="sd-org-chart__title" data-autoid={idOf('title')}>
          {title}
        </div>
        {description && (
          <div className="sd-org-chart__description" data-autoid={idOf('description')}>
            {description}
          </div>
        )}
      </>
    );
  };
  const node = (item: T, depth: number, parent: T | null): ReactNode => {
    const children = childrenOf(item);
    const hasChildren = children.length > 0;
    const expanded = isExpanded(item);
    const idOf = (part: string) =>
      autoId && `${autoId}-${part}-${String(item.id).replace(/[^a-zA-Z0-9_-]/g, '-')}`;
    return (
      <li key={item.id} className="sd-org-chart__node">
        <div className="sd-org-chart__shell">
          <div
            className="sd-org-chart__card"
            data-size={item.image ? 'full' : item.description ? 'text' : 'compact'}
            data-colored={!!item.color}
            data-node-id={item.id}
            data-depth={depth}
            data-autoid={idOf('node')}
            style={item.color ? ({ '--sd-org-chart-color': item.color } as CSSProperties) : undefined}
          >
            {card(
              {
                item,
                depth,
                parent,
                expanded,
                hasChildren,
                isLeaf: !hasChildren,
                toggle: () => toggle(item),
              },
              idOf,
            )}
          </div>
          {hasChildren && collapsible && (
            <button
              type="button"
              className="sd-org-chart__toggle"
              aria-label={t(expanded ? 'core.component.section.collapse' : 'core.component.section.expand', {
                title: item.title,
              })}
              aria-expanded={expanded}
              data-autoid={idOf('toggle')}
              onClick={(event) => {
                event.stopPropagation();
                toggle(item, event.currentTarget);
              }}
            >
              {expanded ? <GlyphChevronDown aria-hidden="true" /> : <GlyphChevronRight aria-hidden="true" />}
            </button>
          )}
        </div>
        {hasChildren && expanded && (
          <ul className="sd-org-chart__children" role="list">
            {children.map((child) => node(child, depth + 1, item))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <div
      ref={area}
      className="sd-org-chart"
      data-autoid={autoId}
      role={label || scrolls ? 'group' : undefined}
      aria-label={label}
      // Without a button in it, the keyboard could not scroll the chart.
      tabIndex={scrolls ? 0 : undefined}
    >
      <ul className="sd-org-chart__tree" role="list">
        {items.map((item) => node(item, 0, null))}
      </ul>
    </div>
  );
}
