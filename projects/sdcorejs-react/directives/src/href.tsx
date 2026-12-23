import type { AnchorHTMLAttributes, MouseEvent } from 'react';
import { useCreateHref, useNavigate } from '../../core/navigation.js';
import {
  SD_NON_BROWSER_ORIGIN,
  sdIsExternalHttpUrl,
  sdParseUrl,
} from '../../utilities/extensions/src/url-safety.js';

/** Where an internal link leads, split for a router. */
export interface SdHrefTarget {
  readonly url: string;
  readonly path: string;
  readonly queryParams: Readonly<Record<string, string>>;
  readonly fragment?: string;
}

export interface SdHrefProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  /** An external http(s) address opens in a new tab. Every other address belongs to the application. */
  url?: string | null;
  /** Open an internal link yourself. Without it SdNavigationProvider opens it, or the browser loads the page. */
  onNavigate?: (target: SdHrefTarget) => void;
}

function targetOf(url: string): SdHrefTarget {
  const [address = '', fragment] = url.split(/#(.*)/s);
  const [path = '', query] = address.split(/\?(.*)/s);
  return { url, path, queryParams: Object.fromEntries(new URLSearchParams(query)), fragment };
}
/** Not a click for a new tab, a new window or a download. */
export const plainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/**
 * What an address from data leads to: another site, a page of the application, or a mail or phone program. `//host` and
 * `/\host` look relative but are a `site`. Nothing for a script, a file and an address that hides its real host behind a
 * user name.
 */
export function linkKind(address: string): 'external' | 'internal' | 'contact' | 'site' | undefined {
  if (!address) return undefined;
  if (sdIsExternalHttpUrl(address)) return 'external';
  const absolute = sdParseUrl(address);
  if (absolute)
    return absolute.protocol === 'mailto:' || absolute.protocol === 'tel:' ? 'contact' : undefined;
  const inside = sdParseUrl(address, SD_NON_BROWSER_ORIGIN)?.origin === SD_NON_BROWSER_ORIGIN;
  return inside ? 'internal' : 'site';
}

/** Link for an address from data. An empty or unsafe address keeps the link but goes nowhere. */
export function SdHref({ url, onNavigate, onClick, ...rest }: SdHrefProps) {
  const navigate = useNavigate();
  const createHref = useCreateHref();
  const address = url?.trim() ?? '';
  const kind = linkKind(address);
  const internal = kind === 'internal';
  return (
    <a
      {...rest}
      href={!kind ? '#' : internal ? createHref(address) : address}
      {...(kind === 'external' && { target: '_blank', rel: 'noopener noreferrer' })}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        if (!kind) event.preventDefault();
        else if (internal && (onNavigate ?? navigate) && plainClick(event)) {
          event.preventDefault();
          if (onNavigate) onNavigate(targetOf(address));
          else navigate?.(address);
        }
      }}
    />
  );
}
