import type { Ref } from 'react';

/** The heading of a generic screen. A change of the screen moves the focus to it. The text is never HTML. */
export function GenericHeading({ ref, children }: { ref?: Ref<HTMLDivElement>; children: string }) {
  return (
    <div ref={ref} className="sd-page__title sd-generic__title" role="heading" aria-level={1} tabIndex={-1}>
      {children}
    </div>
  );
}
