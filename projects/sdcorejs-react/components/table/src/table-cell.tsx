// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/components/desktop-cell), MIT.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Tooltip } from 'antd';
import { useSdI18n } from '../../../core/index.js';

const cut = (node: HTMLElement | null) => !!node && node.scrollWidth > node.clientWidth;

/** One line of text. The whole text shows in a tooltip while the line is cut. */
function CutWithTooltip({ children, silent }: { children: ReactNode; silent: boolean }) {
  const line = useRef<HTMLSpanElement>(null);
  const [long, setLong] = useState(false);
  return (
    <Tooltip title={long && !silent ? children : undefined}>
      <span
        ref={line}
        className="sd-table__cut"
        onMouseEnter={() => setLong(cut(line.current))}
        onFocus={() => setLong(cut(line.current))}
      >
        {children}
      </span>
    </Tooltip>
  );
}
/** One line of text, with a button for the rest while the line is cut. */
function CutWithButton({ children }: { children: ReactNode }) {
  const { t } = useSdI18n();
  const line = useRef<HTMLSpanElement>(null);
  const [long, setLong] = useState(false);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const node = line.current;
    if (!node || open) return;
    const measure = () => setLong(cut(node));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [open, children]);
  return (
    <span className="sd-table__more">
      <span ref={line} className={open ? undefined : 'sd-table__cut'}>
        {children}
      </span>
      {(open || long) && (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          {t(open ? 'core.component.form-builder.show-less' : 'core.component.form-builder.show-more')}
        </button>
      )}
    </span>
  );
}

export function CutText({
  type = 'tooltip',
  silent = false,
  children,
}: {
  type?: 'tooltip' | 'more';
  /** The cell has a hint of its own. */
  silent?: boolean;
  children: ReactNode;
}) {
  return type === 'more' ? (
    <CutWithButton>{children}</CutWithButton>
  ) : (
    <CutWithTooltip silent={silent}>{children}</CutWithTooltip>
  );
}
