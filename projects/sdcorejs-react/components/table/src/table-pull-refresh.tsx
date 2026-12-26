// Adapted from SDCoreJS Angular v19 at 085d4788d (components/table/src/components/mobile-toolbar), MIT.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { GlyphRefreshCw } from '../../icon/src/lucide.js';

/** A pull this far reloads when the finger leaves. */
const enough = 64;
const most = 96;

/** The list and everything it scrolls in are at their top. */
function atTop(target: HTMLElement) {
  for (let node: HTMLElement | null = target; node; node = node.parentElement)
    if (node.scrollTop > 0) return false;
  return (target.ownerDocument.scrollingElement?.scrollTop ?? 0) <= 0;
}
const dialogOpen = (target: HTMLElement) =>
  [...target.ownerDocument.querySelectorAll<HTMLElement>('.ant-drawer-open, .ant-modal-wrap')].some(
    (dialog) => dialog.style.display !== 'none' && !dialog.contains(target),
  );

/** Pull the cards down to read them again. A wheel shows how far the pull is, then that the table reads. */
export function PullRefresh({
  target,
  busy,
  onRefresh,
}: {
  target: RefObject<HTMLElement | null>;
  busy: boolean;
  onRefresh: () => void;
}) {
  const { t } = useSdI18n();
  const [distance, setDistance] = useState(0);
  const [asked, setAsked] = useState(false);
  // The wheel turns until the read it asked for is done.
  const [read, setRead] = useState(false);
  if (asked && busy && !read) setRead(true);
  if (asked && !busy && read) {
    setAsked(false);
    setRead(false);
  }
  const latest = useRef({ asked, onRefresh });
  useLayoutEffect(() => {
    latest.current = { asked, onRefresh };
  });
  useEffect(() => {
    if (!asked) return;
    // A read that never starts must not leave the wheel behind.
    const timer = setTimeout(() => setRead(true), 300);
    return () => clearTimeout(timer);
  }, [asked]);
  useEffect(() => {
    const list = target.current;
    if (!list) return;
    const page = list.ownerDocument.documentElement;
    let start: number | undefined;
    let pulled = 0;
    let before: string | undefined;
    // The browser has a pull to refresh of its own, which loads the whole page.
    const hold = () => {
      before ??= page.style.overscrollBehaviorY;
      page.style.overscrollBehaviorY = 'contain';
    };
    const free = () => {
      if (before !== undefined) page.style.overscrollBehaviorY = before;
      before = undefined;
    };
    const set = (next: number) => {
      pulled = next;
      setDistance(next);
    };
    const onStart = (event: TouchEvent) => {
      const handle = (event.target as Element | null)?.closest('.sd-table__handle');
      const pull = !handle && event.touches.length === 1 && atTop(list) && !dialogOpen(list);
      start = pull ? event.touches[0]!.clientY : undefined;
      if (pull) hold();
    };
    const onMove = (event: TouchEvent) => {
      if (start === undefined || latest.current.asked) return;
      const far = event.touches[0]!.clientY - start;
      set(far > 0 && atTop(list) ? Math.min(far, most) : 0);
    };
    const onEnd = () => {
      const ready = pulled >= enough;
      onCancel();
      if (!ready) return;
      setAsked(true);
      latest.current.onRefresh();
    };
    const onCancel = () => {
      start = undefined;
      set(0);
      free();
    };
    const passive = { passive: true };
    list.addEventListener('touchstart', onStart, passive);
    list.addEventListener('touchmove', onMove, passive);
    list.addEventListener('touchend', onEnd, passive);
    list.addEventListener('touchcancel', onCancel, passive);
    return () => {
      free();
      list.removeEventListener('touchstart', onStart);
      list.removeEventListener('touchmove', onMove);
      list.removeEventListener('touchend', onEnd);
      list.removeEventListener('touchcancel', onCancel);
    };
  }, [target]);
  if (!asked && !distance) return null;
  const ready = distance >= enough;
  return (
    <div className="sd-table__pull" data-ready={ready || undefined} data-busy={asked || undefined}>
      <span
        role="status"
        aria-label={t(
          ready || asked
            ? 'core.component.table.mobile.refresh-release'
            : 'core.component.table.mobile.refresh-pull',
        )}
        style={{ translate: `-50% ${(asked ? enough : distance) / 2}px` }}
      >
        <GlyphRefreshCw aria-hidden="true" style={asked ? undefined : { rotate: distance * 4 + 'deg' }} />
      </span>
    </div>
  );
}
