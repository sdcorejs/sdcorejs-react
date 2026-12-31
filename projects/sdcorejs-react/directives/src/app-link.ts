import type { MouseEvent } from 'react';
import { useCreateHref, useNavigate } from '../../core/navigation.js';
import { plainClick } from './href.js';

/** Where a component with a `link` leads. */
export interface AppLink {
  link?: string | readonly unknown[] | null;
  queryParams?: Readonly<Record<string, unknown>> | null;
  target?: string | null;
}

/** The address of a `link`. The segments of a list are escaped, except for the first one. */
export function linkAddress({ link, queryParams }: AppLink): string | undefined {
  if (link == null) return undefined;
  const url =
    typeof link === 'string'
      ? link
      : link.map((segment, i) => (i ? encodeURIComponent(String(segment)) : String(segment))).join('/');
  const params = new URLSearchParams();
  for (const [key, entry] of Object.entries(queryParams ?? {})) {
    for (const item of Array.isArray(entry) ? entry : [entry])
      if (item != null) params.append(key, String(item));
  }
  const [path = '', hash] = url.split(/#(.*)/s);
  return (
    path +
    (params.size ? (path.includes('?') ? '&' : '?') + params.toString() : '') +
    (hash == null ? '' : '#' + hash)
  );
}

/** A `link` belongs to the application, so its router opens it. Another tab or window is left to the browser. */
export function useAppLink(props: AppLink) {
  const navigate = useNavigate();
  const createHref = useCreateHref();
  const address = linkAddress(props);
  const here = !props.target || props.target === '_self';
  return {
    href: address === undefined ? undefined : createHref(address),
    /** Call it after the `onClick` of the application, which can keep the click with `preventDefault`. */
    open(event: MouseEvent) {
      if (address === undefined || !navigate || !here) return;
      if (event.nativeEvent.defaultPrevented || !plainClick(event)) return;
      event.preventDefault();
      navigate(address);
    },
  };
}
