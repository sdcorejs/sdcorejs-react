import { StrictMode, createRef } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../../core/index.js';
import type { SdEditorImportDiagnostic } from '../engine/editor-engine.models.js';
import {
  SdEditorSurface,
  type SdEditorSurfaceProps,
  type SdEditorSurfaceRef,
} from './editor-surface.component.js';
import { fillBrowser } from './editor.testing.js';

beforeAll(fillBrowser);

const page = (props: SdEditorSurfaceProps) => (
  <SdCoreProvider configuration={{ language: 'en' }}>
    <SdEditorSurface {...props} />
  </SdCoreProvider>
);
async function show(props: SdEditorSurfaceProps = {}) {
  const ref = createRef<SdEditorSurfaceRef>();
  const given = { ref, content: '<p>Hello</p>', ...props };
  const view = render(page(given));
  // The editor library loads with the first editor.
  await waitFor(() => expect(ref.current!.engine).not.toBeNull(), { timeout: 15_000 });
  const engine = ref.current!.engine!;
  return {
    ...{ ...view, ref, engine, text: engine.editor.view.dom },
    update: (more: SdEditorSurfaceProps) => view.rerender(page({ ...given, ...more })),
  };
}
const control = (name: string) =>
  document.querySelector<HTMLButtonElement>(`button[data-editor-control=${name}]`)!;

describe('SdEditorSurface', () => {
  it('keeps one engine through other settings, and says nothing about a change', async () => {
    const onEngineReady = vi.fn();
    const onChange = vi.fn();
    const { ref, engine, text, update } = await show({ onEngineReady, onChange });
    update({ onEngineReady, onChange, variant: 'compact', placeholder: 'Type' });
    expect(ref.current!.engine).toBe(engine);
    expect(onEngineReady).toHaveBeenCalledExactlyOnceWith(engine);
    expect(onChange).not.toHaveBeenCalled();
    expect(text).toHaveAttribute('data-placeholder', 'Type');
  });

  it('describes the text for assistive technology', async () => {
    const { text, update } = await show();
    expect(screen.getByRole('textbox', { name: 'Rich text content' })).toBe(text);
    update({
      ...{ label: 'Product description', describedBy: 'help', invalid: true, id: 'body' },
      ...{ height: '240px', maxHeight: '360px' },
    });
    expect(text).toHaveAccessibleName('Product description');
    expect(text).toHaveAttribute('aria-describedby', 'help');
    expect(text).toHaveAttribute('aria-invalid', 'true');
    expect(text).toHaveAttribute('id', 'body');
    expect(text).toHaveStyle({ minHeight: '240px', maxHeight: '360px' });
    update({ disabled: true });
    expect(text).toHaveAttribute('aria-disabled', 'true');
    expect(text).toHaveAttribute('tabindex', '-1');
    expect(text).not.toHaveAttribute('id');
    update({ readonly: true });
    expect(text).toHaveAttribute('aria-readonly', 'true');
    expect(text).toHaveAttribute('contenteditable', 'false');
    for (const button of document.querySelectorAll('button[data-editor-control]'))
      expect(button).toBeDisabled();
  });

  it('passes the focus of the text on, and not that of the toolbar', async () => {
    const onFocus = vi.fn();
    const onBlur = vi.fn();
    const { text } = await show({ onFocus, onBlur });
    act(() => control('bold').focus());
    expect(onFocus).not.toHaveBeenCalled();
    const focus = new FocusEvent('focus');
    const blur = new FocusEvent('blur');
    act(() => {
      text.dispatchEvent(focus);
      text.dispatchEvent(blur);
    });
    expect(onFocus).toHaveBeenCalledWith(focus);
    expect(onBlur).toHaveBeenCalledWith(blur);
  });

  it('replaces the document for another content only', async () => {
    const onChange = vi.fn();
    const onSourceChange = vi.fn();
    const { engine, update } = await show({ onChange, onSourceChange });
    onSourceChange.mockClear();
    act(() => void engine.editor.commands.setTextSelection(3));
    update({ content: '<p>Hello</p>' });
    expect(engine.editor.state.selection.from).toBe(3);
    expect(onSourceChange).not.toHaveBeenCalled();
    update({ content: '<p>Replacement</p>' });
    expect(engine.getContent()).toBe('<p>Replacement</p>');
    expect(onSourceChange).toHaveBeenCalledWith('source');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('gives out the text and its new format', async () => {
    const onChange = vi.fn();
    const onFormatChange = vi.fn();
    const { engine, update } = await show({ onChange, onFormatChange });
    act(() => {
      engine.editor.commands.setTextSelection(6);
      engine.editor.commands.insertContent('!');
    });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('<p>Hello!</p>');
    update({ format: 'markdown', onChange, onFormatChange });
    expect(onFormatChange).toHaveBeenCalledExactlyOnceWith('Hello!');
  });

  it('shows what it can not edit, and leaves the text as it is', async () => {
    const onDiagnostics = vi.fn<(diagnostics: readonly SdEditorImportDiagnostic[]) => void>();
    const content = '<dl><dt>Term</dt><dd>Definition</dd></dl>';
    const { engine, update } = await show({ content, onDiagnostics });
    expect(engine.getContent()).toBe(content);
    expect(engine.editor.isEditable).toBe(false);
    expect(onDiagnostics.mock.lastCall![0]).not.toHaveLength(0);
    expect(document.querySelector('.sd-editor-surface__warning')).toHaveTextContent(
      'Some content is unsupported',
    );
    expect(control('bold')).toBeDisabled();
    update({ content: '<p>Fine</p>', onDiagnostics });
    expect(onDiagnostics).toHaveBeenLastCalledWith([]);
    expect(document.querySelector('.sd-editor-surface__warning')).toBeNull();
    expect(control('bold')).toBeEnabled();
  });

  it('waits for an input method before it takes another document', async () => {
    const calls: unknown[] = [];
    const { engine, text, update } = await show({
      onCompositionChange: (composing) => calls.push(composing),
      onChange: () => calls.push('change'),
    });
    act(() => void text.dispatchEvent(new CompositionEvent('compositionstart')));
    act(() => {
      engine.editor.commands.setTextSelection(6);
      engine.editor.commands.insertContent('é');
    });
    expect(calls).toEqual([true]);
    act(() => void text.dispatchEvent(new CompositionEvent('compositionend')));
    expect(calls).toEqual([true, 'change', false]);

    act(() => void text.dispatchEvent(new CompositionEvent('compositionstart')));
    update({ content: '<p>Authoritative</p>' });
    expect(engine.editor.isEditable).toBe(false);
    act(() => void text.dispatchEvent(new CompositionEvent('compositionend')));
    expect(engine.getContent()).toBe('<p>Authoritative</p>');
  });

  it('hands over the files that the user chooses', async () => {
    const onFilesSelected = vi.fn();
    const onChange = vi.fn();
    const { container, update } = await show({ uploadEnabled: true, onFilesSelected, onChange });
    const picker = container.querySelector<HTMLInputElement>('input[type=file]')!;
    const click = vi.spyOn(picker, 'click').mockImplementation(() => undefined);
    fireEvent.click(control('image'));
    expect(click).toHaveBeenCalledOnce();
    const photo = new File(['image'], 'photo.png', { type: 'image/png' });
    fireEvent.change(picker, { target: { files: [photo] } });
    expect(onFilesSelected).toHaveBeenCalledExactlyOnceWith([photo]);
    expect(onChange).not.toHaveBeenCalled();
    update({ uploadEnabled: false });
    expect(control('image')).toBeNull();
    expect(picker).toBeDisabled();
  });

  it('keeps the feeds of an owner that writes them anew with each render', async () => {
    const { engine, update } = await show({ mentionFeeds: [{ marker: '@', feed: ['Lan'] }] });
    const setFeeds = vi.spyOn(engine, 'setMentionFeeds');
    update({ mentionFeeds: [{ marker: '@', feed: () => ['Minh'] }] });
    expect(setFeeds).not.toHaveBeenCalled();
    update({ mentionFeeds: [{ marker: '#', feed: ['Minh'] }] });
    expect(setFeeds).toHaveBeenCalledOnce();
    update({ mentionFeeds: undefined });
    expect(setFeeds).toHaveBeenLastCalledWith(undefined);
  });

  it('destroys each engine once, also in strict mode', async () => {
    const engines = new Set<unknown>();
    const onBlur = vi.fn();
    const ref = createRef<SdEditorSurfaceRef>();
    const { unmount, container } = render(
      <StrictMode>
        <SdEditorSurface ref={ref} onEngineReady={(engine) => engines.add(engine)} onBlur={onBlur} />
      </StrictMode>,
    );
    await waitFor(() => expect(ref.current!.engine).not.toBeNull(), { timeout: 15_000 });
    expect(container.querySelectorAll('.tiptap')).toHaveLength(1);
    const { engine } = ref.current!;
    const text = engine!.editor.view.dom;
    const destroy = vi.spyOn(engine!, 'destroy');
    unmount();
    text.dispatchEvent(new FocusEvent('blur'));
    expect(destroy).toHaveBeenCalledOnce();
    expect(onBlur).not.toHaveBeenCalled();
  });

  it('shows the text as it is written on a server', () => {
    const onEngineReady = vi.fn();
    const source = '<img src=x onerror=alert(1)><script>alert(2)</script>';
    const host = document.createElement('div');
    host.innerHTML = renderToString(<SdEditorSurface content={source} onEngineReady={onEngineReady} />);
    expect(host.querySelector('.sd-editor-surface__source')).toHaveTextContent(source);
    expect(host.querySelector('img, script')).toBeNull();
    expect(onEngineReady).not.toHaveBeenCalled();
  });
});
