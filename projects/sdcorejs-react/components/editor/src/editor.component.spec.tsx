import { createRef, useState } from 'react';
import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SdCoreProvider } from '../../../core/index.js';
import { useSdForm } from '../../../forms/models/index.js';
import { SdServicesProvider } from '../../../services/index.js';
import type { SdEditorEngine } from '../../editor-engine/src/engine/editor-engine.js';
import type {
  SdEditorImageAttributes,
  SdEditorImportDiagnostic,
} from '../../editor-engine/src/engine/editor-engine.models.js';
import type { SdEditorSurfaceProps } from '../../editor-engine/src/surface/editor-surface.component.js';
import { SdEditor } from './editor.component.js';
import { SdEditorProvider } from './editor.configuration.js';
import { drawPictures, png } from './editor.testing.js';
import type { SdEditorProps, SdEditorRef } from './editor.types.js';

const shown = vi.hoisted(() => ({ props: {} as SdEditorSurfaceProps }));
vi.mock('../../editor-engine/src/surface/editor-surface.component.js', () => ({
  SdEditorSurface(props: SdEditorSurfaceProps) {
    shown.props = props;
    return null;
  },
}));
const surface = () => shown.props;

function engineOf(value = '') {
  const sources = new Set<string>();
  const engine = {
    value,
    getHtml: vi.fn(() => engine.value),
    setContent: vi.fn((next: string) => void (engine.value = next)),
    focus: vi.fn(),
    destroy: vi.fn(),
    activeImageSources: () => sources,
    insertImage: vi.fn(({ src }: SdEditorImageAttributes) => void sources.add(src)),
    replaceImage: vi.fn((source: string, { src }: SdEditorImageAttributes) => {
      sources.delete(source);
      sources.add(src);
      return true;
    }),
  };
  return engine;
}
const ready = (engine: ReturnType<typeof engineOf>) =>
  act(() => surface().onEngineReady!(engine as unknown as SdEditorEngine));
const type = (html: string) => act(() => surface().onChange!(html));
const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

/** A page that keeps the value, as applications do. */
function Page({ model = '', ...props }: SdEditorProps) {
  const [value, setValue] = useState(model);
  const [start, setStart] = useState(model);
  if (start !== model) {
    setStart(model);
    setValue(model);
  }
  return (
    <SdCoreProvider configuration={{ language: 'en' }}>
      <SdServicesProvider>
        <SdEditor
          {...props}
          model={value}
          onModelChange={(next) => {
            setValue(next);
            props.onModelChange?.(next);
          }}
        />
        <output>{value}</output>
      </SdServicesProvider>
    </SdCoreProvider>
  );
}
/** Not the one of the notifications. */
const alert = () => document.querySelector<HTMLElement>('.sd-editor [role=alert]');

describe('SdEditor', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('starts with an empty text of 250px and no pictures', () => {
    const { container } = render(<Page />);
    expect(surface()).toMatchObject({
      content: '',
      height: '250px',
      maxHeight: '250px',
      disabled: false,
      readonly: false,
      invalid: false,
      uploadEnabled: false,
    });
    expect(container.querySelector('.sd-editor')).toHaveAttribute('data-empty', 'true');
  });

  it('passes its settings on', () => {
    const { container } = render(
      <Page
        autoId="message"
        label="Message"
        helperText="Please explain"
        placeholder="Enter"
        height="300px"
        maxHeight="600px"
        disabled=""
        model="  "
      />,
    );
    const root = container.querySelector('.sd-editor');
    expect(root).toHaveAttribute('data-autoid', 'components-editor-message');
    expect(root).toHaveAttribute('data-disabled', 'true');
    expect(root).toHaveAttribute('data-empty', 'false');
    expect(surface()).toMatchObject({
      label: 'Message',
      placeholder: 'Enter',
      height: '300px',
      maxHeight: '600px',
      disabled: true,
    });
    expect(container.querySelector('#' + CSS.escape(surface().describedBy!))).toHaveTextContent(
      'Please explain',
    );
  });

  it('gives out the text 100 ms after the last change', () => {
    const onModelChange = vi.fn();
    const onSdChange = vi.fn();
    render(<Page onModelChange={onModelChange} onSdChange={onSdChange} />);
    ready(engineOf());
    type('<p>first</p>');
    tick(50);
    type('<p>latest</p>');
    tick(99);
    expect(onModelChange).not.toHaveBeenCalled();
    tick(1);
    expect(onModelChange).toHaveBeenCalledExactlyOnceWith('<p>latest</p>');
    expect(onSdChange).toHaveBeenCalledExactlyOnceWith('<p>latest</p>');
  });

  it('gives out only what is safe', () => {
    const onModelChange = vi.fn();
    render(<Page onModelChange={onModelChange} />);
    ready(engineOf());
    type('<p onclick="x()">Unsafe <a href="javascript:x()">link</a></p>');
    tick(100);
    expect(onModelChange).toHaveBeenCalledWith('<p>Unsafe <a>link</a></p>');
  });

  it('does not write its own text back, and takes one of the application', () => {
    const onModelChange = vi.fn();
    const { rerender } = render(<Page onModelChange={onModelChange} />);
    const engine = engineOf();
    ready(engine);
    engine.setContent.mockClear();
    type('<p>User</p>');
    tick(100);
    expect(document.querySelector('output')).toHaveTextContent('<p>User</p>');
    expect(engine.setContent).not.toHaveBeenCalled();
    expect(surface().content).toBe('');

    rerender(<Page model="<p>Server</p>" onModelChange={onModelChange} />);
    expect(surface().content).toBe('<p>Server</p>');
    expect(engine.setContent).toHaveBeenLastCalledWith('<p>Server</p>');
    expect(onModelChange).toHaveBeenCalledOnce();
  });

  it('empties the document when the application empties the value again', () => {
    function Reset() {
      const [value, setValue] = useState('');
      return (
        <>
          <SdEditor model={value} onModelChange={setValue} />
          <button onClick={() => setValue('')}>Reset</button>
        </>
      );
    }
    render(<Reset />);
    const engine = engineOf();
    ready(engine);
    type('<p>User</p>');
    tick(100);
    engine.setContent.mockClear();
    act(() => screen.getByRole('button', { name: 'Reset' }).click());
    expect(engine.setContent).toHaveBeenCalledExactlyOnceWith('');
  });

  it('forgets a change when the document was replaced or may not be edited', () => {
    const onModelChange = vi.fn();
    const { rerender } = render(<Page onModelChange={onModelChange} />);
    ready(engineOf());
    type('stale');
    act(() => surface().onSourceChange!('source'));
    tick(100);
    type('stale');
    rerender(<Page readonly onModelChange={onModelChange} />);
    tick(100);
    type('readonly');
    tick(100);
    rerender(<Page disabled onModelChange={onModelChange} />);
    type('disabled');
    tick(100);
    expect(onModelChange).not.toHaveBeenCalled();
  });

  it('is required, counts the letters and shows an error after leaving the text', () => {
    const { container, rerender } = render(
      <Page required maxlength={3} model={'<figure>caption</figure><img src="/x">'} />,
    );
    expect(container.querySelector('.sd-input__counter')).toHaveTextContent('0/3');
    expect(alert()).toBeNull();
    const onSdBlur = vi.fn();
    rerender(<Page required maxlength={3} model="<p></p>" onSdBlur={onSdBlur} />);
    const event = new FocusEvent('blur');
    act(() => surface().onBlur!(event));
    expect(onSdBlur).toHaveBeenCalledExactlyOnceWith(event);
    const error = alert()!;
    expect(error).toHaveTextContent('Please enter content');
    expect(surface()).toMatchObject({ invalid: true, describedBy: error.id });

    rerender(<Page required maxlength={3} model="<p>A😀B</p>" />);
    expect(container.querySelector('.sd-input__counter')).toHaveTextContent('4/3');
    expect(container.querySelector('.sd-input__counter')).toHaveAttribute('data-exceeded', 'true');
    expect(alert()!).toHaveTextContent('3');
    rerender(<Page required maxlength={3} hideInlineError model="<p>A😀B</p>" />);
    expect(container.querySelector('.sd-input__counter')).toBeNull();
    expect(alert()!).toHaveClass('sd-input__hidden');
  });

  it('is a field of its form', () => {
    const form = renderHook(() => useSdForm()).result.current;
    const ref = createRef<SdEditorRef>();
    render(<Page ref={ref} form={form} name="body" required inlineError="From the server" />);
    ready(engineOf());
    expect(ref.current!.formControl).toMatchObject({ dirty: false, touched: false, invalid: true });
    type('<p>User</p>');
    tick(100);
    expect(ref.current!.formControl).toMatchObject({
      dirty: true,
      value: '<p>User</p>',
      errorMessage: 'From the server',
    });
  });

  it('says what of the content it can not hold', () => {
    const ref = createRef<SdEditorRef>();
    const onImportWarning = vi.fn();
    render(<Page ref={ref} model="<dl></dl>" onImportWarning={onImportWarning} />);
    const diagnostics: SdEditorImportDiagnostic[] = [
      { code: 'unsupported-html', path: '/dl', detail: 'Unsupported structure' },
    ];
    act(() => surface().onDiagnostics!(diagnostics));
    expect(onImportWarning).toHaveBeenCalledExactlyOnceWith(diagnostics);
    expect(ref.current!.importDiagnostics).toBe(diagnostics);
  });

  it('takes the focus unless it is disabled', () => {
    const ref = createRef<SdEditorRef>();
    const { rerender, unmount } = render(<Page ref={ref} readonly />);
    const engine = engineOf();
    ready(engine);
    ref.current!.focusEditor();
    expect(engine.focus).toHaveBeenCalledOnce();
    rerender(<Page ref={ref} disabled />);
    ref.current!.focusEditor();
    expect(engine.focus).toHaveBeenCalledOnce();
    unmount();
    expect(engine.destroy).not.toHaveBeenCalled();
  });

  it('sends nothing after it is gone', () => {
    const onModelChange = vi.fn();
    const { unmount } = render(<Page onModelChange={onModelChange} />);
    ready(engineOf());
    type('stale');
    unmount();
    vi.advanceTimersByTime(1000);
    expect(onModelChange).not.toHaveBeenCalled();
  });

  describe('with pictures', () => {
    const uploaded = [{ cdn: '/uploaded.png', idOrKey: 'uploaded' }];

    it('needs a function to save them', async () => {
      const ref = createRef<SdEditorRef>();
      render(<Page ref={ref} />);
      await expect(ref.current!.upload()).rejects.toThrow('There is no function to save pictures');
    });

    it('answers with the text at once when pictures go immediately', async () => {
      const ref = createRef<SdEditorRef>();
      const option = { imageConfig: { uploadMode: 'immediate' as const } };
      render(<Page ref={ref} option={option} model="<p>Value</p>" />);
      await expect(ref.current!.upload()).resolves.toBe('<p>Value</p>');
      ready(engineOf('<p>Safe</p>'));
      await expect(ref.current!.upload()).resolves.toBe('<p>Value</p>');
    });

    it('picks the configuration by its key, and prefers the own function', () => {
      const upload = vi.fn(async () => []);
      const show = (props: SdEditorProps) => (
        <SdEditorProvider configuration={[{ key: 'a', upload }]}>
          <Page {...props} />
        </SdEditorProvider>
      );
      const { rerender } = render(show({ configurationKey: 'a' }));
      expect(surface().uploadEnabled).toBe(true);
      rerender(show({ configurationKey: 'missing' }));
      expect(surface().uploadEnabled).toBe(false);
      rerender(show({ option: { imageConfig: { uploadFn: upload } } }));
      expect(surface().uploadEnabled).toBe(true);
    });

    it('sends them with upload(), also after a while without the right to edit', async () => {
      vi.useRealTimers();
      drawPictures();
      const ref = createRef<SdEditorRef>();
      const file = png();
      const uploadFn = vi.fn(async () => uploaded);
      const option = { imageConfig: { uploadFn } };
      const order: string[] = [];
      const onModelChange = (html: string) => void order.push('told ' + html);
      const { rerender } = render(<Page ref={ref} option={option} />);
      const engine = engineOf();
      ready(engine);
      act(() => surface().onFilesSelected!([file]));
      await vi.waitFor(() => expect(engine.insertImage).toHaveBeenCalledOnce());
      rerender(<Page ref={ref} option={option} readonly />);
      act(() => surface().onSourceChange!('source'));
      rerender(<Page ref={ref} option={option} onModelChange={onModelChange} />);
      engine.value = '<p><img src="/uploaded.png"></p>';
      engine.replaceImage.mockImplementation(() => {
        type(engine.value);
        return true;
      });
      order.push('saved ' + (await act(() => ref.current!.upload())));
      expect(order).toEqual(['told ' + engine.value, 'saved ' + engine.value]);
      expect(uploadFn).toHaveBeenCalledExactlyOnceWith([file]);
      expect(engine.replaceImage).toHaveBeenCalledOnce();
    });

    it('tells the user why a file is refused', async () => {
      vi.useRealTimers();
      drawPictures();
      render(<Page option={{ imageConfig: { uploadFn: async () => uploaded } }} />);
      const engine = engineOf();
      ready(engine);
      act(() => surface().onFilesSelected!([new File(['text'], 'fake.png')]));
      expect((await screen.findAllByText(/jpg, png, webp/)).length).toBeGreaterThan(0);
      expect(engine.insertImage).not.toHaveBeenCalled();
    });
  });
});
