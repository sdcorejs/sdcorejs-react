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
import { nextRow, useTypeahead } from './virtual-navigation.js';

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
  mode?: 'autocomplete' | 'single' | 'multiple';
  searchable?: boolean;
  initialValue?: string;
  choose: (item: T, value: string) => void;
  close: () => void;
}

const visibleRows = 6;
const buffer = 5;

/** Fixed-size list used in the public popupRender slot. Moving the window only rerenders this subtree. */
export function VirtualOptions<T>({
  ref,
  inputId,
  rows,
  mode = 'autocomplete',
  searchable = true,
  initialValue,
  itemSize = 36,
  renderItem,
  choose,
  close,
}: Options<T>) {
  const { token } = theme.useToken();
  const height = Number.isFinite(itemSize) && itemSize > 0 ? itemSize : 36;
  const list = useRef<HTMLDivElement>(null);
  const [first, setFirst] = useState(0);
  const autocomplete = mode === 'autocomplete';
  const typeahead = useTypeahead();
  const [activeKey, setActiveKey] = useState<string>();
  const current = activeKey ?? initialValue;
  const active = current === undefined ? -1 : rows.findIndex((row) => row.value === current);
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

  // Selection can pin the active option to a new position. Move the viewport with that
  // option, without moving it back on a manual scroll that leaves the active key unchanged.
  useLayoutEffect(() => {
    const root = list.current;
    if (!root || active < 0) return;
    const offset = active * height;
    const last = offset + height - visibleRows * height;
    const next = Math.max(last, Math.min(offset, root.scrollTop));
    if (next === root.scrollTop) return;
    root.scrollTop = next;
    setFirst(Math.floor(root.scrollTop / height));
  }, [active, height]);

  function activate(index: number) {
    const row = rows[index];
    if (row) setActiveKey(row.value);
  }

  function commit(index: number) {
    const row = rows[index];
    if (!row || row.disabled) return;
    setActiveKey(row.value);
    choose(row.item, row.value);
  }

  useImperativeHandle(ref, () => ({
    keyDown(event) {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        (autocomplete && event.shiftKey)
      )
        return;
      const { key } = event;
      const next = nextRow(key, active, rows.length, autocomplete);
      if (key === 'Escape') close();
      else if (key === 'Enter' || (key === ' ' && !searchable)) commit(active);
      else if (next !== undefined) {
        activate(next);
        if (mode === 'multiple' && event.shiftKey && key.startsWith('Arrow') && next !== active) commit(next);
      } else if (!searchable && key.length === 1) {
        activate(typeahead(rows, active, key, false));
      } else return;
      event.preventDefault();
      event.stopPropagation();
    },
  }));

  return (
    <div
      role="listbox"
      aria-multiselectable={mode === 'multiple' || undefined}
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
              onClick={() => commit(index)}
            >
              {renderItem ? renderItem(row.item) : row.label}
            </div>
          );
        })}
      </div>
    </div>
  );
}
