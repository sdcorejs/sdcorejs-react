// Adapted from SDCoreJS Angular v19 at 085d4788d (components/autoid-inspector/src/services/autoid-audit.service.ts), MIT.
import type { AutoidAuditResult, AutoidMissing, AutoidScannedElement } from './autoid-inspector.model.js';

function selectorPath(node: HTMLElement): string {
  const parts: string[] = [];
  for (let el: HTMLElement | null = node; el && parts.length < 4; el = el.parentElement) {
    const tag = el.tagName.toLowerCase();
    if (el.id) {
      parts.unshift(`${tag}#${el.id}`);
      break;
    }
    parts.unshift([tag, ...[...el.classList].slice(0, 2)].join('.'));
  }
  return parts.join(' > ');
}

function shortHtml(node: HTMLElement): string {
  const html = node.outerHTML.replace(/\s+/gu, ' ');
  return html.length > 160 ? html.slice(0, 157) + '...' : html;
}

export function auditAutoids(rows: readonly AutoidScannedElement[]): AutoidAuditResult {
  const duplicates = new Map<string, number>();
  const missing: AutoidMissing[] = [];
  for (const { element, node } of rows) {
    if (element.duplicate) duplicates.set(element.autoid, (duplicates.get(element.autoid) ?? 0) + 1);
    if (element.missingAutoid)
      missing.push({
        tag: element.tag,
        selector: selectorPath(node),
        outerHtmlPreview: shortHtml(node),
        nameHint: element.name,
      });
  }
  return {
    total: rows.length,
    duplicates: Object.fromEntries(duplicates),
    duplicateCount: duplicates.size,
    missing,
    missingCount: missing.length,
  };
}
