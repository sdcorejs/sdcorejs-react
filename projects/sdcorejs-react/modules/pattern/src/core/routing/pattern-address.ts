/** Values of the parts of an address that start with a colon. */
export type PatternParams = Readonly<Record<string, string>>;

const parts = (path: string) => path.split('/').filter(Boolean);

/** The path of an address, without query and fragment. */
export const pathOf = (url: string): string => url.split(/[?#]/)[0]!;

/** The query of an address. */
export const queryOf = (url: string): URLSearchParams =>
  new URLSearchParams(url.split('#')[0]!.split(/\?(.*)/s)[1] ?? '');

/** The decoded parts of an address below `basePath`, or null for an address outside it. */
export function patternSegments(url: string, basePath = ''): string[] | null {
  const path = parts(pathOf(url));
  const base = parts(basePath);
  if (base.some((part, index) => part !== path[index])) return null;
  try {
    return path.slice(base.length).map(decodeURIComponent);
  } catch {
    // `%` that stands for nothing.
    return null;
  }
}

/** Compares the parts of an address with `:id/detail`. Null when they differ. */
export function matchPath(pattern: string, segments: readonly string[]): PatternParams | null {
  const expected = parts(pattern);
  if (expected.length !== segments.length) return null;
  const params: Record<string, string> = {};
  for (const [index, part] of expected.entries()) {
    const value = segments[index]!;
    if (part.startsWith(':')) params[part.slice(1)] = value;
    else if (part !== value) return null;
  }
  return params;
}

/** An address below `basePath`, with its query. Empty values of the query are left out. */
export function patternHref(
  basePath: string,
  segments: readonly string[],
  query: Readonly<Record<string, string | number | null | undefined>> = {},
): string {
  const path = '/' + [...parts(basePath), ...segments.map(encodeURIComponent)].join('/');
  const search = new URLSearchParams(
    Object.entries(query).flatMap(([key, value]) =>
      value === null || value === undefined || value === '' ? [] : [[key, String(value)]],
    ),
  ).toString();
  return path + (search && '?' + search);
}

/** The same address with other values in its query. An empty value takes the name out. */
export function withQuery(
  url: string,
  change: Readonly<Record<string, string | number | null | undefined>>,
): string {
  const query = queryOf(url);
  for (const [key, value] of Object.entries(change))
    if (value === null || value === undefined || value === '') query.delete(key);
    else query.set(key, String(value));
  const search = query.toString();
  const fragment = url.split(/#(.*)/s)[1];
  return pathOf(url) + (search && '?' + search) + (fragment ? '#' + fragment : '');
}
