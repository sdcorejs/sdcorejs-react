import { useEffect, useRef, useSyncExternalStore, type ImgHTMLAttributes, type RefObject } from 'react';

const followFullscreen = (changed: () => void) => {
  document.addEventListener('fullscreenchange', changed);
  return () => document.removeEventListener('fullscreenchange', changed);
};
/** Fullscreen of one element. `toggle` is missing where the browser has none, for example on an iPhone. */
export function useFullscreen(host: RefObject<HTMLElement | null>) {
  const active = useSyncExternalStore(
    followFullscreen,
    () => !!host.current && document.fullscreenElement === host.current,
    () => false,
  );
  const supported = useSyncExternalStore(
    followFullscreen,
    () => document.fullscreenEnabled === true,
    () => false,
  );
  // The browser can refuse, for example outside of a click.
  const ignore = () => {};
  const toggle = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(ignore);
    else host.current?.requestFullscreen().catch(ignore);
  };
  return { active, toggle: supported ? toggle : undefined };
}

/** Gives a file on the computer an address for as long as the element shows it. */
export function useMediaSource<E extends HTMLImageElement | HTMLVideoElement>(
  source: string | Blob | null | undefined,
) {
  const element = useRef<E>(null);
  useEffect(() => {
    const target = element.current;
    if (!target || !source) return;
    if (typeof source === 'string') {
      target.src = source;
      return;
    }
    const url = URL.createObjectURL(source);
    target.src = url;
    return () => {
      target.removeAttribute('src');
      URL.revokeObjectURL(url);
    };
  }, [source]);
  return element;
}

/** An image from an address or a file. */
export function Picture({
  source,
  alt,
  ...props
}: { source: string | Blob; alt: string } & Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'>) {
  const element = useMediaSource<HTMLImageElement>(source);
  return <img {...props} ref={element} alt={alt} draggable={false} />;
}

const units = ['B', 'KB', 'MB', 'GB'];
export function formatSize(bytes: number): string {
  if (!(bytes > 0)) return '';
  const step = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return (bytes / 1024 ** step).toFixed(step ? (step === 3 ? 2 : 1) : 0) + ' ' + units[step];
}
