// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/generic/src/routes), MIT.
// Angular has route objects. Here the address itself says which screen to show, so any router fits.
import type { SdGenericAction, SdGenericFormAction } from '../models/index.js';

export interface SdGenericRoute {
  module: string;
  entity: string;
  action: Extract<SdGenericAction, 'list' | 'configuration'> | SdGenericFormAction;
  /** The record of `detail` and `update`. */
  id?: string;
}

/**
 * Module and entity names an address may carry: letters, digits, `_` and `-`, with single dots between parts. It keeps a
 * decoded `/`, `..` and other separators away from permission codes and adapter calls.
 */
const NAME = /^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/;

const trimEnd = (path: string) => path.replace(/\/+$/, '');

const decode = (part: string): string | null => {
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
};

/** The generic screen of an address below `<basePath>/generic`, or null when the address is none. */
export function sdGenericRoute(url: string, basePath = ''): SdGenericRoute | null {
  const path = trimEnd(url.split(/[?#]/, 1)[0]!);
  const root = trimEnd(basePath) + '/generic/';
  if (!path.startsWith(root)) return null;
  const [module, entity, ...rest] = path.slice(root.length).split('/').map(decode);
  if (!module || !entity || !NAME.test(module) || !NAME.test(entity)) return null;
  const [first, second] = rest;
  if (!rest.length) return { module, entity, action: 'list' };
  if (rest.length === 1 && (first === 'create' || first === 'configuration'))
    return { module, entity, action: first };
  if (rest.length === 2 && first && (second === 'detail' || second === 'update'))
    return { module, entity, action: second, id: first };
  return null;
}

/** The address of a generic screen. The id of a record can hold any text. */
export function sdGenericUrl({ module, entity, action, id }: SdGenericRoute, basePath = ''): string {
  const list = `${trimEnd(basePath)}/generic/${encodeURIComponent(module)}/${encodeURIComponent(entity)}`;
  if (action === 'list') return list;
  return list + (id === undefined ? '' : '/' + encodeURIComponent(id)) + '/' + action;
}
