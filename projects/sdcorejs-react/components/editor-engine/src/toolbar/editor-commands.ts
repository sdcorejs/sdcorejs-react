// Adapted from SDCoreJS Angular v19 at 085d4788d (components/editor-engine/src/toolbar/editor-toolbar.component), MIT.
import type { ChainedCommands } from '@tiptap/core';
import type { Mark, Node as DocumentNode } from '@tiptap/pm/model';
import { NodeSelection, type SelectionBookmark, type Transaction } from '@tiptap/pm/state';
import type { SdEditorEngine } from '../engine/editor-engine.js';

export const MARKS = ['bold', 'italic', 'underline'] as const;
export const MORE_MARKS = ['strike', 'code', 'subscript', 'superscript'] as const;
export const LISTS = ['bullet', 'ordered'] as const;
export const ALIGNMENTS = ['left', 'center', 'right', 'justify'] as const;
export const HEADINGS = [1, 2, 3, 4, 5, 6] as const;
/** In px. */
export const SIZES = [10, 11, 12, 14, 16, 18, 20] as const;
export const TABLE_ACTIONS = [
  'insert-table',
  'row-before',
  'row-after',
  'delete-row',
  'column-before',
  'column-after',
  'delete-column',
  'merge-cells',
  'split-cell',
  'delete-table',
] as const;
export const IMAGE_WIDTHS = ['25%', '50%', '75%', '100%'] as const;
export const IMAGE_ALIGNMENTS = ['left', 'center', 'right'] as const;

export type Toggle = (typeof MARKS)[number] | (typeof MORE_MARKS)[number] | (typeof LISTS)[number];
export type Action =
  | Toggle
  | (typeof ALIGNMENTS)[number]
  | (typeof TABLE_ACTIONS)[number]
  | 'undo'
  | 'redo'
  | 'paragraph'
  | `heading-${(typeof HEADINGS)[number]}`;
/** What a small form asks for. */
export type StyleKind = 'link' | 'color' | 'font';
type TextStyle = 'fontSize' | 'fontFamily' | 'color';

const IMAGES = ['image', 'inlineImage'];
const LIST_NODES: Partial<Record<Toggle, string>> = { bullet: 'bulletList', ordered: 'orderedList' };

function command(chain: ChainedCommands, action: Action): ChainedCommands {
  switch (action) {
    case 'bold':
      return chain.toggleBold();
    case 'italic':
      return chain.toggleItalic();
    case 'underline':
      return chain.toggleUnderline();
    case 'strike':
      return chain.toggleStrike();
    case 'code':
      return chain.toggleCode();
    case 'subscript':
      return chain.toggleSubscript();
    case 'superscript':
      return chain.toggleSuperscript();
    case 'undo':
      return chain.undo();
    case 'redo':
      return chain.redo();
    case 'paragraph':
      return chain.setParagraph();
    case 'bullet':
      return chain.toggleBulletList();
    case 'ordered':
      return chain.toggleOrderedList();
    case 'left':
    case 'center':
    case 'right':
    case 'justify':
      return chain.setTextAlign(action);
    case 'insert-table':
      return chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true });
    case 'row-before':
      return chain.addRowBefore();
    case 'row-after':
      return chain.addRowAfter();
    case 'delete-row':
      return chain.deleteRow();
    case 'column-before':
      return chain.addColumnBefore();
    case 'column-after':
      return chain.addColumnAfter();
    case 'delete-column':
      return chain.deleteColumn();
    case 'merge-cells':
      return chain.mergeCells();
    case 'split-cell':
      return chain.splitCell();
    case 'delete-table':
      return chain.deleteTable();
    default:
      return chain.toggleHeading({ level: Number(action.slice(-1)) as (typeof HEADINGS)[number] });
  }
}

/** The address with a protocol, or null when it is not one that a link may have. */
function linkAddress(text: string): string | null {
  const address = /^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`;
  try {
    return ['https:', 'http:', 'mailto:', 'tel:'].includes(new URL(address).protocol) ? address : null;
  } catch {
    return null;
  }
}
const isFont = (text: string) => /^[\p{L}\p{N}\s,'".-]+$/u.test(text);
/** Only names and hex values. */
const isColor = (text: string) =>
  typeof CSS !== 'undefined' && CSS.supports('color', text) && !/[();@\\]|url|var\s*\(/i.test(text);

interface Kept {
  bookmark: SelectionBookmark;
  marks: readonly Mark[] | null;
  from: number;
  to: number;
  generation: number;
}

/**
 * The commands of the toolbar. A press on the toolbar takes the focus from the text, so the selection is kept before,
 * and each command puts it back.
 */
export class EditorCommands {
  #kept: Kept | null = null;

  constructor(readonly engine: SdEditorEngine) {}

  get #editor() {
    return this.engine.editor;
  }
  get available(): boolean {
    return this.#editor.isEditable && !this.#editor.view.composing;
  }

  /** Moves the kept selection along with changes of the document. `onLost` tells that its text is gone. */
  follow(onLost: () => void): () => void {
    const follow = ({ transaction: { docChanged, mapping } }: { transaction: Transaction }) => {
      const kept = this.#kept;
      if (!kept || !docChanged) return;
      const from = mapping.mapResult(kept.from, 1);
      const to = mapping.mapResult(kept.to, -1);
      if (from.deletedAcross || to.deletedAcross) {
        this.forget();
        onLost();
      } else this.#kept = { ...kept, bookmark: kept.bookmark.map(mapping), from: from.pos, to: to.pos };
    };
    const editor = this.#editor;
    editor.on('transaction', follow);
    return () => void editor.off('transaction', follow);
  }
  keep() {
    if (!this.#editor.isEditable) return;
    const { selection, storedMarks } = this.#editor.state;
    this.#kept = {
      bookmark: selection.getBookmark(),
      marks: storedMarks,
      from: selection.from,
      to: selection.to,
      generation: this.engine.generation,
    };
  }
  forget() {
    this.#kept = null;
  }
  /** Selects what was kept. Not when the document has been replaced since. */
  #restore(): boolean {
    const kept = this.#kept;
    this.#kept = null;
    if (!this.available) return false;
    if (!kept) return true;
    if (kept.generation !== this.engine.generation) return false;
    const { state, view } = this.#editor;
    try {
      view.dispatch(state.tr.setSelection(kept.bookmark.resolve(state.doc)).setStoredMarks(kept.marks));
      return true;
    } catch {
      return false;
    }
  }

  isActive(toggle: Toggle): boolean | 'mixed' {
    const editor = this.#editor;
    const name = LIST_NODES[toggle] ?? toggle;
    if (editor.isActive(name)) return true;
    const { selection, doc } = editor.state;
    if (selection.empty || LIST_NODES[toggle]) return false;
    let some = false;
    let all = true;
    doc.nodesBetween(selection.from, selection.to, (node) => {
      if (!node.isText) return;
      if (node.marks.some((mark) => mark.type.name === name)) some = true;
      else all = false;
    });
    return some && !all ? 'mixed' : false;
  }
  can(action: Action): boolean {
    if (!this.available) return false;
    try {
      return command(this.#editor.can().chain(), action).run();
    } catch {
      return false;
    }
  }
  run(action: Action) {
    if (this.can(action) && this.#restore()) command(this.#editor.chain().focus(), action).run();
  }
  get alignment() {
    return ALIGNMENTS.find((textAlign) => this.#editor.isActive({ textAlign })) ?? 'left';
  }

  canStyle(kind: StyleKind): boolean {
    if (!this.available) return false;
    const chain = this.#editor.can().chain();
    if (kind === 'link') return chain.setLink({ href: 'https://example.invalid' }).run();
    return kind === 'font' ? chain.setFontFamily('serif').run() : chain.setColor('black').run();
  }
  /** Of the selected text. `null` when it has several. */
  textStyle(name: TextStyle): string | null {
    const editor = this.#editor;
    const { selection, doc } = editor.state;
    const values = new Set<string>();
    if (!selection.empty)
      doc.nodesBetween(selection.from, selection.to, (node) => {
        const style = node.marks.find((mark) => mark.type.name === 'textStyle');
        if (node.isText) values.add(String(style?.attrs[name] ?? ''));
      });
    return values.size > 1 ? null : String(editor.getAttributes('textStyle')[name] ?? '');
  }
  styleValue(kind: StyleKind): string {
    if (kind === 'link') return String(this.#editor.getAttributes('link').href ?? '');
    return String(this.#editor.getAttributes('textStyle')[kind === 'font' ? 'fontFamily' : 'color'] ?? '');
  }
  /** Styles the kept selection. An empty text takes the style away. Tells what is wrong with the text. */
  setStyle(kind: StyleKind, text: string): 'invalid-link' | 'invalid-style' | undefined {
    let value: string | null = text.trim();
    if (value && kind === 'link') {
      value = linkAddress(value);
      if (!value) return 'invalid-link';
    } else if (value && !(kind === 'font' ? isFont(value) : isColor(value))) return 'invalid-style';
    if (!this.#restore()) return undefined;
    const chain = this.#editor.chain().focus();
    if (kind === 'link') {
      if (this.#editor.isActive('link')) chain.extendMarkRange('link');
      if (value) chain.setLink({ href: value, target: '_blank', rel: 'noopener noreferrer' });
      else chain.unsetLink();
    } else if (kind === 'font') {
      if (value) chain.setFontFamily(value);
      else chain.unsetFontFamily();
    } else if (value) chain.setColor(value);
    else chain.unsetColor();
    chain.run();
    return undefined;
  }
  canSize(size: number): boolean {
    return this.available && this.#editor.can().setFontSize(`${size}px`);
  }
  setSize(size: number) {
    if (this.canSize(size) && this.#restore()) this.#editor.chain().focus().setFontSize(`${size}px`).run();
  }
  /** Before the user picks files, so that the pictures go to where the text was selected. */
  prepareFiles(): boolean {
    return this.#restore();
  }

  get hasImage(): boolean {
    const { selection } = this.#editor.state;
    return selection instanceof NodeSelection && IMAGES.includes(selection.node.type.name);
  }
  /** `null` is the size of the picture itself. */
  resizeImage(width: (typeof IMAGE_WIDTHS)[number] | null): boolean {
    return this.#styleImage((image, attributes, figure) => {
      if (width) {
        image.width = figure ? '100%' : width;
        image.height = 'auto';
      } else {
        image.removeProperty('width');
        image.removeProperty('height');
        delete attributes.width;
        delete attributes.height;
      }
      if (!figure) return;
      figure.width = width ?? 'fit-content';
      figure.maxWidth = '100%';
    }, !width);
  }
  alignImage(alignment: (typeof IMAGE_ALIGNMENTS)[number]): boolean {
    return this.#styleImage((image, _attributes, figure) => {
      const style = figure ?? image;
      style.display = 'block';
      style.cssFloat = 'none';
      style.marginLeft = alignment === 'left' ? '0' : 'auto';
      style.marginRight = alignment === 'right' ? '0' : 'auto';
    });
  }
  #styleImage(
    change: (
      image: CSSStyleDeclaration,
      attributes: Record<string, string>,
      figure: CSSStyleDeclaration | null,
    ) => void,
    resetSize = false,
  ): boolean {
    if (!this.#restore() || !this.hasImage) return false;
    const { state, view } = this.#editor;
    const { node, $from, from } = state.selection as NodeSelection;
    const image = styled(node);
    const figure = holdsOnlyImage($from.parent) ? styled($from.parent) : null;
    change(image.style, image.attributes, figure?.style ?? null);
    const attrs: Record<string, unknown> = { ...node.attrs, sdAttributes: image.result() };
    // The schema of a picture can have its own size next to the attributes of the source.
    if (resetSize) for (const key of ['width', 'height']) if (key in attrs) attrs[key] = null;
    const transaction = state.tr.setNodeMarkup(from, undefined, attrs);
    if (figure)
      transaction.setNodeMarkup($from.before(), undefined, {
        ...$from.parent.attrs,
        sdAttributes: figure.result(),
      });
    transaction.setSelection(NodeSelection.create(transaction.doc, from));
    view.dispatch(transaction);
    // The engine refuses a change that its format can not hold.
    const applied = this.#editor.state.doc.eq(transaction.doc);
    if (applied) this.engine.focus();
    return applied;
  }
}

/** A figure around one picture, with or without a caption. */
function holdsOnlyImage(node: DocumentNode): boolean {
  if (node.type.name !== 'figure') return false;
  const names = node.children.map((child) => child.type.name).filter((name) => name !== 'figcaption');
  return names.length === 1 && names[0] === 'image';
}
/** The attributes that a node keeps of its source, and its style to change. */
function styled(node: DocumentNode) {
  const attributes = { ...(node.attrs.sdAttributes as Record<string, string>) };
  const { style } = document.createElement('span');
  style.cssText = attributes.style ?? '';
  return {
    attributes,
    style,
    result() {
      if (style.cssText) attributes.style = style.cssText;
      else delete attributes.style;
      return attributes;
    },
  };
}
