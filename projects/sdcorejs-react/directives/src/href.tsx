import type { AnchorHTMLAttributes, MouseEvent } from 'react';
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
  /** Open an internal link with the router. Without it the browser loads the page. */
  onNavigate?: (target: SdHrefTarget) => void;
}

function targetOf(url: string): SdHrefTarget {
  const [address = '', fragment] = url.split(/#(.*)/s);
  const [path = '', query] = address.split(/\?(.*)/s);
  return { url, path, queryParams: Object.fromEntries(new URLSearchParams(query)), fragment };
}
const plainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/** Link for an address from data. An empty or unsafe address keeps the link but goes nowhere. */
export function SdHref({ url, onNavigate, onClick, ...rest }: SdHrefProps) {
  const address = url?.trim() ?? '';
  const absolute = sdParseUrl(address);
  const external = sdIsExternalHttpUrl(address);
  const contact = absolute?.protocol === 'mailto:' || absolute?.protocol === 'tel:';
  // This leaves out scripts, files and an address that hides its real host behind a user name.
  const href = address && (!absolute || external || contact) ? address : undefined;
  // `//host` and `/\host` look relative but lead to another site.
  const internal = !absolute && sdParseUrl(address, SD_NON_BROWSER_ORIGIN)?.origin === SD_NON_BROWSER_ORIGIN;
  return (
    <a
      {...rest}
      href={href ?? '#'}
      {...(external && { target: '_blank', rel: 'noopener noreferrer' })}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        if (!href) event.preventDefault();
        else if (internal && onNavigate && plainClick(event)) {
          event.preventDefault();
          onNavigate(targetOf(href));
        }
      }}
    />
  );
}
