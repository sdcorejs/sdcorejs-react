import { useImperativeHandle, useRef, type HTMLAttributes, type Ref } from 'react';

export interface SdScrollRef {
  readonly nativeElement: HTMLDivElement | null;
  /** Return to the first line. */
  scrollTop(): void;
}

export interface SdScrollProps extends HTMLAttributes<HTMLDivElement> {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdScrollRef>;
}

/**
 * Scroll area. With a mouse the horizontal bar appears while the pointer or the focus is inside. A touch
 * screen can always swipe. Give the area a height, and `tabIndex={0}` with a name when it has no controls.
 */
export function SdScroll({ ref, className, ...rest }: SdScrollProps) {
  const host = useRef<HTMLDivElement>(null);
  useImperativeHandle(
    ref,
    () => ({
      get nativeElement() {
        return host.current;
      },
      scrollTop() {
        if (host.current) host.current.scrollTop = 0;
      },
    }),
    [],
  );
  return <div {...rest} ref={host} className={['sd-scroll', className].filter(Boolean).join(' ')} />;
}
