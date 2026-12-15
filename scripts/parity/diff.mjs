import { canonical, git, revision } from './angular.mjs';

// NUL delimiters preserve spaces, tabs and non-ASCII filenames. Include both
// sides of a rename so that consumers of the previous entry are still found.
export function filesChanged(data) {
  const parts = data.split('\0');
  const files = [];
  for (let i = 0; i < parts.length && parts[i];) {
    const status = parts[i++];
    const oldPath = /^[RC]/.test(status) ? parts[i++] : undefined;
    const path = parts[i++];
    const kind = /\.(spec|test)\.[cm]?[jt]sx?$/.test(path)
      ? 'test'
      : /\.md$/i.test(path)
        ? 'documentation'
        : 'source';
    files.push({ status, oldPath, path, kind });
  }
  return files;
}

export function impact(graph, files, rows) {
  const entries = Object.keys(graph).sort((a, b) => b.length - a.length);
  const owner = (path) => entries.find((entry) => path.startsWith(entry + '/')) ?? '.';
  const affected = new Set();
  for (const file of files) {
    for (const path of [file.path, file.oldPath].filter(Boolean)) {
      if (path.startsWith(canonical + '/')) affected.add(owner(path.slice(canonical.length + 1)));
      else if (path === 'AGENTS.md' || /^versions\/v19\/(package(-lock)?\.json|tsconfig.*\.json)$/.test(path))
        affected.add('.');
    }
  }
  // A change owned directly by the primary entry (e.g. shared assets) needs
  // broad review. A re-export chain reaching the primary is not such a change.
  const global = affected.has('.');
  const direct = [...affected];
  for (const entry of affected)
    for (const [consumer, deps] of Object.entries(graph)) {
      if (global || deps.includes(entry)) affected.add(consumer);
    }
  const impacted = rows.filter((row) => affected.has(owner(row.angularPath)));
  return {
    direct,
    affected: [...affected],
    tasks: [...new Set(impacted.map((row) => row.task))].sort(),
    symbols: impacted.map((row) => row.angularPath + '#' + row.name),
    verification: [...new Set(impacted.flatMap((row) => row.verification ?? []))],
  };
}

export function comparisonGroups(manifest) {
  const groups = new Map();
  for (const row of manifest.items) {
    const verified = row.implementationStatus === 'Verified';
    if (verified ? !row.angularBaseline : row.angularBaseline !== null)
      throw Error('Invalid verified baseline for ' + row.name);
    const base = verified ? row.angularBaseline : manifest.inventorySha;
    const source = verified ? 'verified' : 'inventory-only';
    const key = base + '/' + source;
    if (!groups.has(key)) groups.set(key, { base, source, rows: [] });
    groups.get(key).rows.push(row);
  }
  return [...groups.values()];
}

export function compare(repo, inventory, manifest, ref) {
  if (inventory.sha !== manifest.inventorySha) throw Error('Inventory and manifest anchors do not match');
  const target = revision(repo, ref);
  const ranges = [];
  for (const { base, source, rows } of comparisonGroups(manifest)) {
    if (!/^[a-f0-9]{40}$/.test(base) || revision(repo, base) !== base)
      throw Error('Invalid Angular base ' + base);
    const files = filesChanged(
      git(repo, 'diff', '--find-renames', '--name-status', '-z', base, target, '--'),
    );
    ranges.push({
      base,
      source,
      rowCount: rows.length,
      files,
      ...impact(inventory.dependencies, files, rows),
    });
  }
  return { mode: 'live', target, ranges };
}
