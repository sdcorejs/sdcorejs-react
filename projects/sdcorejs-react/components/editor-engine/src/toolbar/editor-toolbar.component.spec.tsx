import { createRef } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';
import { SdCoreProvider } from '../../../../core/index.js';
import {
  SdEditorSurface,
  type SdEditorSurfaceProps,
  type SdEditorSurfaceRef,
} from '../surface/editor-surface.component.js';
import { fillBrowser } from '../surface/editor.testing.js';

beforeAll(fillBrowser);

async function show(content = '<p>Hello world</p>', props: SdEditorSurfaceProps = {}) {
  const ref = createRef<SdEditorSurfaceRef>();
  const page = (more: SdEditorSurfaceProps = {}, language: 'en' | 'vi' = 'en') => (
    <SdCoreProvider configuration={{ language }}>
      <SdEditorSurface ref={ref} content={content} {...props} {...more} />
    </SdCoreProvider>
  );
  const view = render(page());
  // The editor library loads with the first editor.
  await waitFor(() => expect(ref.current!.engine).not.toBeNull(), { timeout: 15_000 });
  const engine = ref.current!.engine!;
  return {
    ...{ engine, editor: engine.editor },
    update: (more?: SdEditorSurfaceProps, language?: 'en' | 'vi') => view.rerender(page(more, language)),
    select: (from: number, to = from) =>
      act(() => void engine.editor.commands.setTextSelection({ from, to })),
    selectImage() {
      let place = -1;
      engine.editor.state.doc.descendants((node, position) => {
        if (node.type.name === 'image') place = position;
      });
      act(() => void engine.editor.commands.setNodeSelection(place));
    },
    parsed: () => new DOMParser().parseFromString(engine.getHtml(), 'text/html'),
  };
}
const control = (name: string) =>
  document.querySelector<HTMLButtonElement>(`button[data-editor-control=${name}]`)!;
async function choose(menu: string, name: string) {
  fireEvent.pointerDown(control(menu));
  fireEvent.click(control(menu));
  fireEvent.click(await screen.findByRole('menuitem', { name }));
}
const form = () => screen.queryByRole('dialog');
function openForm(name: string) {
  fireEvent.pointerDown(control(name));
  fireEvent.click(control(name));
  return within(form()!).getByRole('textbox');
}

describe('EditorToolbar', () => {
  it('names each control in the language of the page', async () => {
    const { update } = await show(undefined, { uploadEnabled: true });
    const names = () =>
      [...document.querySelectorAll('button[data-editor-control]')].map((button) => [
        button.getAttribute('data-editor-control'),
        button.getAttribute('aria-label'),
      ]);
    expect(names()).toEqual([
      ['bold', 'Bold'],
      ['italic', 'Italic'],
      ['underline', 'Underline'],
      ['heading', 'Text style'],
      ['font', 'Font family'],
      ['size', 'Text size'],
      ['color', 'Text color'],
      ['alignment', 'Alignment'],
      ['bullet', 'Bulleted list'],
      ['ordered', 'Numbered list'],
      ['link', 'Link'],
      ['table', 'Table'],
      ['image', 'Insert image'],
      ['more', 'More'],
    ]);
    const english = names();
    update({ uploadEnabled: true }, 'vi');
    for (const [index, [, name]] of names().entries()) expect(name).not.toBe(english[index]![1]);
    update({ variant: 'compact' });
    expect(names().map(([id]) => id)).toEqual([
      ...['bold', 'italic', 'underline', 'bullet', 'ordered', 'link', 'more'],
    ]);
  });

  it('does not lose a table that the short toolbar has no command for', async () => {
    const { engine, update } = await show(
      '<p>Hello</p><table><tbody><tr><td><p>Cell</p></td></tr></tbody></table>',
    );
    const { schema } = engine.editor;
    update({ variant: 'compact' });
    expect(engine.editor.schema).toBe(schema);
    expect(engine.getHtml()).toContain('<table');
  });

  it('formats the selected text, and takes it back', async () => {
    const { editor, select } = await show();
    select(1, 6);
    const bold = control('bold');
    fireEvent.pointerDown(bold);
    act(() => bold.focus());
    fireEvent.click(bold);
    expect(editor.getHTML()).toContain('<strong>Hello</strong>');
    expect(bold).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(bold);
    expect(editor.getHTML()).not.toContain('<strong>');
  });

  it('says when only a part of the selection is bold', async () => {
    const { select } = await show('<p><strong>Hello</strong> world</p>');
    select(1, 12);
    expect(control('bold')).toHaveAttribute('aria-pressed', 'mixed');
  });

  it('is one tab stop, and the arrow keys go through it', async () => {
    await show();
    act(() => control('bold').focus());
    fireEvent.keyDown(control('bold'), { key: 'ArrowRight' });
    expect(control('italic')).toHaveFocus();
    fireEvent.keyDown(control('italic'), { key: 'End' });
    expect(control('more')).toHaveFocus();
    fireEvent.keyDown(control('more'), { key: 'ArrowRight' });
    expect(control('bold')).toHaveFocus();
    expect(document.querySelectorAll('button[data-editor-control][tabindex="0"]')).toHaveLength(1);
  });

  it('shows and changes the alignment', async () => {
    const { editor, select } = await show('<p style="text-align:center">Hello</p>');
    select(2);
    expect(control('alignment').querySelector('.sd-glyph--text-align-center')).not.toBeNull();
    await choose('alignment', 'Align right');
    expect(editor.getAttributes('paragraph')['textAlign']).toBe('right');
    expect(control('alignment').querySelector('.sd-glyph--text-align-end')).not.toBeNull();
  });

  it('makes a link of the text that was selected', async () => {
    const { editor, select } = await show();
    select(1, 6);
    const input = openForm('link');
    expect(input).toHaveFocus();
    fireEvent.change(input, { target: { value: 'javascript:alert(1)' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(within(form()!).getByRole('alert')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: 'example.com' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(editor.getHTML()).toContain('href="https://example.com"');
    expect(editor.getText()).toBe('Hello world');
    expect(form()).toBeNull();
  });

  it('gives the focus back after Escape, and leaves it alone after a click elsewhere', async () => {
    await show();
    const outside = document.createElement('button');
    document.body.append(outside);
    fireEvent.keyDown(openForm('link'), { key: 'Escape' });
    expect(form()).toBeNull();
    expect(control('link')).toHaveFocus();
    openForm('link');
    act(() => outside.focus());
    fireEvent.pointerDown(outside);
    expect(form()).toBeNull();
    expect(outside).toHaveFocus();
    outside.remove();
  });

  it('leaves Escape to an input method', async () => {
    await show();
    fireEvent.keyDown(openForm('link'), { key: 'Escape', isComposing: true });
    expect(form()).not.toBeNull();
  });

  it('closes an open form when the document is replaced or may not be edited', async () => {
    const { engine, update } = await show();
    openForm('link');
    act(() => engine.setContent('<p>New document</p>'));
    expect(form()).toBeNull();
    openForm('link');
    update({ editable: false });
    expect(form()).toBeNull();
    expect(control('bold')).toBeDisabled();
    expect(engine.getContent()).toBe('<p>New document</p>');
  });

  it('changes size, color and font, and keeps the rest of the text', async () => {
    const { select, parsed } = await show(
      '<p style="text-align: left"><span data-note="keep" style="color: red; font-size: 12px; font-family: Arial">Hello</span></p>',
    );
    select(1, 6);
    expect(control('size')).toHaveTextContent('12px');
    await choose('size', '18px');
    for (const [name, value] of [
      ['color', 'blue'],
      ['font', 'serif'],
    ] as const) {
      const input = openForm(name);
      fireEvent.change(input, { target: { value } });
      fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    }
    const span = parsed().querySelector('span')!;
    expect(span.style).toMatchObject({ fontSize: '18px', color: 'blue', fontFamily: 'serif' });
    expect(span.dataset.note).toBe('keep');
  });

  it('resizes and aligns a picture without its own menu', async () => {
    const { selectImage, parsed } = await show(
      '<figure><img src="https://example.test/photo.png" alt="Photo" width="320" data-id="asset" style="margin-top: 8px"><figcaption>Caption</figcaption></figure>',
    );
    selectImage();
    await choose('more', '25%');
    expect(parsed().querySelector('figure')!.style.width).toBe('25%');
    const image = parsed().querySelector('img')!;
    expect(image.style).toMatchObject({ width: '100%', marginTop: '8px' });
    expect(image.alt).toBe('Photo');
    expect(image.dataset.id).toBe('asset');
    expect(parsed().querySelector('figcaption')!.textContent).toBe('Caption');
    // The browser of the tests can not keep a picture selected while the text has the focus.
    selectImage();
    await choose('more', 'Original size');
    expect(parsed().querySelector('img')!.hasAttribute('width')).toBe(false);
    expect(parsed().querySelector('figure')!.style.width).toBe('fit-content');
  });

  it('centers a picture that stands alone', async () => {
    const { selectImage, parsed } = await show(
      '<p>Before</p><img src="https://example.test/photo.png" alt="Photo" style="margin-top: 8px">',
    );
    selectImage();
    await choose('more', 'Center image');
    expect(parsed().querySelector('img')!.style).toMatchObject({
      ...{ display: 'block', marginLeft: 'auto', marginRight: 'auto', marginTop: '8px' },
    });
  });
});
