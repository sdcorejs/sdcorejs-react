import {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { theme } from 'antd';

export interface VirtualOptionsRef {
  keyDown(event: KeyboardEvent<HTMLDivElement>): void;
}

interface Row<T> {
  value: string;
  item: T;
  label: string;
  disabled: boolean;
  selected: boolean;
}

interface Options<T> {
  ref: Ref<VirtualOptionsRef>;
  inputId: string;
  rows: Row<T>[];
  itemSize?: number;
  renderItem?: (item: T) => ReactNode;
  choose: (item: T) => void;
  close: () => void;
}

const visibleRows = 6;
const buffer = 5;

/** Fixed-size list used in the public popupRender slot. Moving the window only rerenders this subtree. */
export function VirtualOptions<T>({
  ref,
  inputId,
  rows,
  itemSize = 36,
  renderItem,
  choose,
  close,
}: Options<T>) {
  const { token } = theme.useToken();
  const height = Number.isFinite(itemSize) && itemSize > 0 ? itemSize : 36;
  const list = useRef<HTMLDivElement>(null);
  const [first, setFirst] = useState(0);
  const [activeKey, setActiveKey] = useState<string>();
  const active = activeKey === undefined ? -1 : rows.findIndex((row) => row.value === activeKey);
  const top = Math.min(first, Math.max(0, rows.length - visibleRows));
  const start = Math.max(0, top - buffer);
  const end = Math.min(rows.length, top + visibleRows + buffer + 1);
  const optionId = (index: number) => inputId + '-option-' + index;

  // The combobox owns the portal via aria-controls. Reuse its public relationship without
  // assuming a vendor id format. A recycled option must never inherit a stale active id.
  useLayoutEffect(() => {
    const root = list.current;
    const input = root?.ownerDocument.getElementById(inputId);
    const controls = input?.getAttribute('aria-controls');
    if (!root || !input || !controls) return;
    root.id = controls;
    const id = optionId(active);
    if (active >= start && active < end) input.setAttribute('aria-activedescendant', id);
    else input.removeAttribute('aria-activedescendant');
    return () => {
      if (input.getAttribute('aria-activedescendant') === id) input.removeAttribute('aria-activedescendant');
    };
  });

  function activate(index: number) {
    const root = list.current;
    const row = rows[index];
    if (!root || !row) return;
    setActiveKey(row.value);
    const offset = index * height;
    const bottom = offset + height;
    const viewport = visibleRows * height;
    if (offset < root.scrollTop) root.scrollTop = offset;
    else if (bottom > root.scrollTop + viewport) root.scrollTop = bottom - viewport;
    setFirst(Math.floor(root.scrollTop / height));
  }

  useImperativeHandle(ref, () => ({
    keyDown(event) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const { key } = event;
      if (key === 'Escape') close();
      else if (key === 'Enter') {
        const row = rows[active];
        if (row && !row.disabled) choose(row.item);
      } else if (key === 'ArrowDown') activate((active + 1) % rows.length);
      else if (key === 'ArrowUp') activate(active <= 0 ? rows.length - 1 : active - 1);
      else return;
      event.preventDefault();
      event.stopPropagation();
    },
  }));

  return (
    <div
      role="listbox"
      ref={list}
      className="sd-selection__list"
      style={{ height: Math.min(rows.length, visibleRows) * height }}
      onMouseDown={(event) => event.preventDefault()}
      onScroll={(event) => setFirst(Math.floor(event.currentTarget.scrollTop / height))}
    >
      <div role="presentation" style={{ height: rows.length * height, position: 'relative' }}>
        {rows.slice(start, end).map((row, i) => {
          const index = start + i;
          return (
            <div
              role="option"
              key={row.value}
              id={optionId(index)}
              className="sd-selection__option"
              title={row.label}
              aria-selected={row.selected}
              aria-disabled={row.disabled}
              aria-posinset={index + 1}
              aria-setsize={rows.length}
              style={{
                top: index * height,
                height,
                lineHeight: height + 'px',
                color: row.disabled ? token.colorTextDisabled : token.colorText,
                background:
                  index === active
                    ? token.controlItemBgHover
                    : row.selected
                      ? token.controlItemBgActive
                      : undefined,
                outline: index === active ? '2px solid ' + token.colorPrimary : undefined,
                borderRadius: token.borderRadiusSM,
                fontWeight: row.selected ? token.fontWeightStrong : undefined,
              }}
              onMouseMove={() => setActiveKey(row.value)}
              onClick={() => {
                if (!row.disabled) choose(row.item);
              }}
            >
              {renderItem ? renderItem(row.item) : row.label}
            </div>
          );
        })}
      </div>
    </div>
  );
}
