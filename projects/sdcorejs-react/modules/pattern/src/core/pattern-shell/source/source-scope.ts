import { PATTERN_CATALOG } from '../catalog/pattern-catalog.js';

/** Files of one scope: a feature folder, or the README and docs on the catalog page. */
export interface PatternSourceScope {
  readonly title: string;
  /** Beginnings of the paths below `modules/pattern/src/`, for example `features/product/`. */
  readonly prefixes: readonly string[];
}

const DOCS_SCOPE: PatternSourceScope = { title: 'README và docs', prefixes: ['README.md', 'docs/'] };

/** The files that belong to a path, or to the feature on the screen. */
export function sourceScope(path?: string, feature?: string): PatternSourceScope {
  const name = path ? /^features\/([^/]+)/.exec(path)?.[1] : feature;
  if (!name) return DOCS_SCOPE;
  const group = PATTERN_CATALOG.find((item) => item.key === name);
  return {
    title: `features/${name}${group ? ' · ' + group.title : ''}`,
    prefixes: [`features/${name}/`],
  };
}

/** The files of a scope, sorted, with their names inside the feature. */
export function sourceFiles(paths: readonly string[], { prefixes }: PatternSourceScope) {
  return paths
    .filter((path) => prefixes.some((prefix) => path.startsWith(prefix)))
    .sort((left, right) => left.localeCompare(right))
    .map((path) => {
      const folder = prefixes.find((prefix) => prefix.startsWith('features/') && path.startsWith(prefix));
      return { path, label: path.slice(folder?.length ?? 0) };
    });
}
