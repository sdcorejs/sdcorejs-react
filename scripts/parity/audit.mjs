import { isDeepStrictEqual } from 'node:util';
import { existsSync, readFileSync, globSync, realpathSync, statSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { canonical } from './angular.mjs';

const sha = (value) => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value) && !/^0+$/.test(value);
const path = (value) =>
  typeof value === 'string' &&
  /^[\w./-]+$/.test(value) &&
  value.split('/').every((p) => p && p !== '.' && p !== '..');
const strings = (list) =>
  Array.isArray(list) &&
  list.every((v) => typeof v === 'string' && v.trim()) &&
  new Set(list).size === list.length;
const key = (s) => (s.angularPath ?? s.path) + '#' + s.name;
const level = ['Pending', 'Partial', 'Verified'];
// React drops the Sd prefix of events (sdCancel → onCancel), except where on<Name> is a DOM event (onSdChange).
// See docs/conventions/react-controls.md, Event names and icons.
const DOM_EVENTS = new Set([
  'sdChange',
  'sdFocus',
  'sdBlur',
  'sdKeydown',
  'sdPaste',
  'sdCompositionStart',
  'sdCompositionEnd',
]);
export function eventProp(name) {
  const bare = /^sd[A-Z]/.test(name) && !DOM_EVENTS.has(name) ? name.slice(2) : name;
  return 'on' + bare[0].toUpperCase() + bare.slice(1);
}
const mapped = ['Partial', 'Implemented', 'Verified'];
export function tasks(root) {
  const tasks = new Map();
  for (const file of globSync('docs/roadmap/PHASE-*.md', { cwd: root })) {
    for (const match of readFileSync(resolve(root, file), 'utf8').matchAll(
      /^- (P\d{2}-\d{3})\b(?: — Port and verify ([\w/-]+))?/gm,
    ))
      tasks.set(match[1], match[2]);
  }
  return tasks;
}
export function isSpec(base, file) {
  if (!path(file) || !file.match(/\.spec\.tsx?$/)) return false;
  const full = resolve(base, file);
  return (
    existsSync(full) &&
    statSync(full).isFile() &&
    !relative(realpathSync(base), realpathSync(full)).startsWith('..') &&
    !!readFileSync(full, 'utf8').trim()
  );
}
function bindings(row, source, react, fail) {
  for (const field of ['Properties', 'Events']) {
    const events = field === 'Events';
    const implemented = row['implemented' + field];
    const missing = row['missing' + field];
    // What React does without on purpose, each with its reason.
    const leftOut = row['leftOut' + field] ?? {};
    const names = (source[field.toLowerCase()] ?? []).map((p) => p.name);
    if (
      !strings(implemented) ||
      !strings(missing) ||
      !Object.values(leftOut).every((reason) => typeof reason === 'string' && reason.trim()) ||
      !isDeepStrictEqual([...implemented, ...missing, ...Object.keys(leftOut)].sort(), names.sort())
    ) {
      fail('invalid ' + field + ' partition');
      continue;
    }
    if (missing.length && row.apiParity === 'Verified') fail('verified with missing ' + field);
    if (implemented.length && !react) fail('claimed ' + field + ' without React export');
    if (!react) continue;
    for (const name of names) {
      const alias = row.reactProperties?.[name] ?? (events ? eventProp(name) : name);
      const prop = Object.hasOwn(react.props, alias) && react.props[alias];
      const present = !!prop && (!events || prop.callback);
      if (implemented.includes(name) !== present) fail('stale ' + field + ' mapping for ' + alias);
    }
  }
}
export function validate(angular, manifest, react, roadmap, hasSpec) {
  const errors = [];
  if (!sha(angular.sha) || angular.sha !== manifest.inventorySha || angular.canonical !== canonical)
    errors.push('Invalid inventory anchor');
  const symbols = new Map(angular.symbols.map((s) => [key(s), s]));
  if (!symbols.size || symbols.size !== angular.symbols.length) errors.push('Empty or duplicate inventory');
  for (const [entry, deps] of Object.entries(angular.dependencies)) {
    if (!strings(deps) || !deps.every((v) => Object.hasOwn(angular.dependencies, v)))
      errors.push('Invalid dependencies ' + entry);
  }
  for (const row of manifest.items) {
    const id = key(row);
    const fail = (message) => errors.push(id + ' ' + message);
    const source = symbols.get(id);
    if (!source || !path(row.angularPath)) {
      fail('unknown or duplicate mapping');
      continue;
    }
    symbols.delete(id);
    if (!roadmap.has(row.task)) fail('unknown task ' + row.task);
    const feature = roadmap.get(row.task);
    if (feature && !row.angularPath.startsWith(feature + '/')) fail('incorrect task for ' + feature);
    if (!source.entries.length || !source.entries.every((k) => Object.hasOwn(angular.dependencies, k)))
      fail('invalid entry');
    const status = row.implementationStatus;
    const active = mapped.includes(status);
    const verified = status === 'Verified';
    if (!active && !['Angular-only', 'Planned'].includes(status)) fail('invalid status');
    if (verified ? !sha(row.angularBaseline) : row.angularBaseline !== null)
      fail('invalid verified baseline');
    const detailed = ['Component', 'Directive', 'Injectable'].includes(source.kind);
    if (detailed || row.apiParity !== undefined || row.behaviorParity !== undefined || verified) {
      if (!level.includes(row.apiParity) || !level.includes(row.behaviorParity))
        fail('invalid parity status');
      if (verified && (row.apiParity !== 'Verified' || row.behaviorParity !== 'Verified'))
        fail('verified without API and behavior verification');
      if (!active && (row.apiParity !== 'Pending' || row.behaviorParity !== 'Pending'))
        fail('unimplemented parity claim');
    }
    if ((detailed || row.knownDifferences !== undefined) && !strings(row.knownDifferences))
      fail('invalid known differences');
    if (
      (detailed || active || row.verification !== undefined) &&
      (!strings(row.verification) || row.verification.some((file) => !hasSpec(file)))
    )
      fail('invalid verification evidence');
    let component;
    if (active) {
      if (!row.verification?.length) fail('missing tests');
      if (!path(row.reactPath)) fail('invalid React path');
      const name = row.reactName ?? row.name;
      const root = react['.']?.[name];
      component = react['./' + row.reactPath]?.[name];
      // A module with an optional package stays out of the root. Otherwise every application would need it.
      if (row.reactSubpathOnly ? !component?.path || root : !component?.path || component.path !== root?.path)
        fail('missing or inconsistent React export ' + name);
      if (source.kind === 'Component' && !component?.callable) fail('expected callable component');
    } else if (row.reactPath !== null || row.verification?.length)
      fail('unimplemented mapping has React path or evidence');
    if (detailed) bindings(row, source, component, fail);
  }
  for (const id of symbols.keys()) errors.push(id + ' missing mapping');
  return errors;
}

// Compare the scanned contract, including signatures with statically visible
// generic arguments, transforms, defaults and model-generated outputs.
export function drift(before, after) {
  const changes = [];
  const old = new Map(before.symbols.map((s) => [key(s), s]));
  for (const source of after.symbols) {
    const id = key(source);
    const previous = old.get(id);
    old.delete(id);
    if (!previous) {
      changes.push({ id, change: 'added' });
      continue;
    }
    for (const field of ['kind', 'entries', 'properties', 'events', 'methods', 'selector']) {
      if (!isDeepStrictEqual(previous[field], source[field]))
        changes.push({ id, field, before: previous[field], after: source[field] });
    }
  }
  for (const id of old.keys()) changes.push({ id, change: 'removed' });
  for (const field of ['dependencies', 'assets', 'patterns'])
    if (!isDeepStrictEqual(before[field], after[field])) changes.push({ field, change: 'changed' });
  return changes;
}
