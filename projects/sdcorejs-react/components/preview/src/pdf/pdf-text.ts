// Adapted from SDCoreJS Angular v19 at 085d4788d (components/preview/src/preview-pdf/preview-pdf.text-layer.ts), MIT.
// PDF.js gives the text of a page as small runs that can start or stop in the middle of a word, and some files store
// Vietnamese letters in decomposed form. A search reads one composed (NFC) text per page, and every place in it leads
// back to the run on screen.

/** A base letter with its marks, or the parts of one Korean syllable: the units that NFC can compose. */
const composable = /[ᄀ-ᄒ][ᅡ-ᅵ][ᆨ-ᇂ]?|\P{M}\p{M}*|\p{M}+/gsu;

export interface PdfText {
  /** Page text in NFC. A line break counts as one space. */
  readonly text: string;
  /** Start of each run in the original text, in the order of the text layer. */
  readonly runs: readonly number[];
  readonly rawLength: number;
  /** Place in `text` → place in the original text. Missing when both are the same. */
  readonly toRaw?: readonly number[];
}
export interface PdfMatch {
  readonly start: number;
  readonly end: number;
}

export function mapPdfText(items: readonly unknown[]): PdfText {
  const runs: number[] = [];
  let raw = '';
  for (const item of items as readonly { str?: unknown; hasEOL?: boolean }[]) {
    if (typeof item?.str !== 'string') continue;
    runs.push(raw.length);
    raw += item.str;
    // PDF.js gives every visible space. Only a line break has no character of its own.
    if (item.hasEOL) raw += ' ';
  }
  if (raw.normalize('NFC') === raw) return { text: raw, runs, rawLength: raw.length };
  let text = '';
  const toRaw: number[] = [];
  for (const unit of raw.matchAll(composable)) {
    const composed = unit[0].normalize('NFC');
    for (let index = 0; index < composed.length; index++) toRaw.push(unit.index);
    text += composed;
  }
  return { text, runs, rawLength: raw.length, toRaw };
}

/** Undefined when there is nothing to look for. */
export function searchPattern(term: string, caseSensitive: boolean, wholeWord: boolean): RegExp | undefined {
  const words = term.normalize('NFC').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return undefined;
  const source = words.map((word) => word.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&')).join('\\s+');
  const letter = '[\\p{L}\\p{N}\\p{M}_]';
  return new RegExp(
    wholeWord ? `(?<!${letter})${source}(?!${letter})` : source,
    caseSensitive ? 'gu' : 'giu',
  );
}
export function findPdfMatches(text: string, pattern: RegExp, limit: number): PdfMatch[] {
  const matches: PdfMatch[] = [];
  for (const match of text.matchAll(pattern)) {
    if (matches.length >= limit) break;
    matches.push({ start: match.index, end: match.index + match[0].length });
  }
  return matches;
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
/** Runs of one line touch or leave a small gap. Joined, a match reads as one box. */
function addToLine(lines: Box[], rect: DOMRect) {
  const line = lines.at(-1);
  if (line) {
    const height = Math.min(line.bottom - line.top, rect.height);
    const overlap = Math.min(line.bottom, rect.bottom) - Math.max(line.top, rect.top);
    const gap = Math.max(rect.left - line.right, line.left - rect.right);
    if (overlap > height / 2 && gap < height) {
      line.left = Math.min(line.left, rect.left);
      line.top = Math.min(line.top, rect.top);
      line.right = Math.max(line.right, rect.right);
      line.bottom = Math.max(line.bottom, rect.bottom);
      return;
    }
  }
  const { left, top, right, bottom } = rect;
  lines.push({ left, top, right, bottom });
}
/** The boxes of one match on screen, one per line. */
function measure(map: PdfText, match: PdfMatch, elements: readonly HTMLElement[]): Box[] {
  const rawAt = (index: number) => (map.toRaw ? (map.toRaw[index] ?? map.rawLength) : index);
  const start = rawAt(match.start);
  const end = rawAt(match.end);
  const lines: Box[] = [];
  // The last run that starts at or before the match.
  let low = 0;
  let high = map.runs.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (map.runs[middle]! <= start) low = middle;
    else high = middle - 1;
  }
  for (let index = low; index < map.runs.length && map.runs[index]! < end; index++) {
    const node = elements[index]?.firstChild;
    if (!node?.isConnected) continue;
    const from = Math.max(0, start - map.runs[index]!);
    const to = Math.min(node.textContent?.length ?? 0, end - map.runs[index]!);
    if (from >= to) continue;
    const range = document.createRange();
    range.setStart(node, from);
    range.setEnd(node, to);
    for (const rect of range.getClientRects()) if (rect.width > 0 && rect.height > 0) addToLine(lines, rect);
  }
  return lines;
}
/** Draws the matches over the text. Percentages keep them in place while the page changes its size. */
export function drawPdfMatches(
  layer: HTMLElement,
  map: PdfText,
  matches: readonly (PdfMatch & { active: boolean })[],
  elements: readonly HTMLElement[],
) {
  const page = layer.getBoundingClientRect();
  const boxes = matches.flatMap((match) =>
    measure(map, match, elements).map((box) => {
      const mark = document.createElement('div');
      if (match.active) mark.dataset.active = '';
      mark.style.left = ((box.left - page.left) / page.width) * 100 + '%';
      mark.style.top = ((box.top - page.top) / page.height) * 100 + '%';
      mark.style.width = ((box.right - box.left) / page.width) * 100 + '%';
      mark.style.height = ((box.bottom - box.top) / page.height) * 100 + '%';
      return mark;
    }),
  );
  layer.replaceChildren(...(page.width && page.height ? boxes : []));
}

const layers = '.sd-preview-pdf__text';
/**
 * The runs lie freely on the page, so a drag over an empty place would select everything up to the end of the page. As in
 * the viewer of PDF.js, a filler behind the last selected run stops the selection there.
 */
export function steadySelection(stage: HTMLElement): () => void {
  const listeners = new AbortController();
  const { signal } = listeners;
  let down = false;
  let previous: Range | undefined;
  const fillerOf = (layer: Element) => layer.querySelector<HTMLElement>('.sd-preview-pdf__filler');
  const reset = (layer: Element) => {
    const filler = fillerOf(layer);
    if (filler) layer.append(filler);
    layer.removeAttribute('data-selecting');
  };
  const release = () => {
    down = false;
    previous = undefined;
    stage.querySelectorAll('[data-selecting]').forEach(reset);
  };
  stage.addEventListener(
    'pointerdown',
    ({ target }) => {
      down = true;
      (target as Element).closest(layers)?.setAttribute('data-selecting', '');
    },
    { signal },
  );
  document.addEventListener('pointerup', release, { signal });
  document.addEventListener('pointercancel', release, { signal });
  window.addEventListener('blur', release, { signal });
  document.addEventListener(
    'selectionchange',
    () => {
      const selection = document.getSelection();
      if (!down || !selection?.rangeCount) return;
      const range = selection.getRangeAt(0);
      for (const layer of stage.querySelectorAll(layers)) {
        if (range.intersectsNode(layer)) layer.setAttribute('data-selecting', '');
        else reset(layer);
      }
      const movesStart =
        !!previous &&
        (range.compareBoundaryPoints(Range.END_TO_END, previous) === 0 ||
          range.compareBoundaryPoints(Range.START_TO_END, previous) === 0);
      const edge = movesStart ? range.startContainer : range.endContainer;
      const run = edge instanceof Element ? edge : edge.parentElement;
      const layer = run?.parentElement?.closest(layers);
      const filler = layer && fillerOf(layer);
      if (run && filler && run !== filler)
        run.parentElement!.insertBefore(filler, movesStart ? run : run.nextSibling);
      previous = range.cloneRange();
    },
    { signal },
  );
  return () => listeners.abort();
}
/** First and last page of the selected text. The pages between them stay, or the selection would lose its ends. */
export function selectedPages(stage: HTMLElement): readonly [number, number] | undefined {
  const selection = document.getSelection();
  if (!selection || selection.isCollapsed) return undefined;
  const pageOf = (node: Node | null) => {
    const layer = (node instanceof Element ? node : node?.parentElement)?.closest<HTMLElement>(layers);
    return layer && stage.contains(layer) ? Number(layer.dataset.page) : NaN;
  };
  const ends = [pageOf(selection.anchorNode), pageOf(selection.focusNode)] as const;
  return ends.some(Number.isNaN) ? undefined : [Math.min(...ends), Math.max(...ends)];
}
