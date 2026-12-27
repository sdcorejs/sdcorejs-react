import { createRef } from 'react';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SdEditorEngine } from '../../editor-engine/src/engine/editor-engine.js';
import type { SdEditorImportDiagnostic } from '../../editor-engine/src/engine/editor-engine.models.js';
import type { SdEditorSurfaceProps } from '../../editor-engine/src/surface/editor-surface.component.js';
import { SdMiniEditor } from './mini-editor.component.js';
import type { SdMiniEditorOption, SdMiniEditorRef } from './mini-editor.types.js';

const shown = vi.hoisted(() => ({ props: {} as SdEditorSurfaceProps }));
vi.mock('../../editor-engine/src/surface/editor-surface.component.js', () => ({
  SdEditorSurface(props: SdEditorSurfaceProps) {
    shown.props = props;
    return null;
  },
}));
const surface = () => shown.props;

const people = [{ marker: '#', feed: ['Lan', 'Minh'] }];
function engineOf(value = '') {
  const engine = {
    value,
    getContent: vi.fn(() => engine.value),
    getHtml: vi.fn(() => `<p>${engine.value}</p>`),
    setContent: vi.fn((next: string) => void (engine.value = next)),
    focus: vi.fn(),
    destroy: vi.fn(),
    insertMention: vi.fn(),
    getMentions: vi.fn(() => [{ id: '1', name: 'Lan', marker: '#' }]),
  };
  return engine;
}
const ready = (engine: ReturnType<typeof engineOf>) => {
  act(() => surface().onEngineReady!(engine as unknown as SdEditorEngine));
  engine.setContent.mockClear();
};
const type = (content: string) => act(() => surface().onChange!(content));
const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('SdMiniEditor', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it('is a compact editor for HTML', () => {
    const { rerender } = render(<SdMiniEditor />);
    expect(surface()).toMatchObject({
      variant: 'compact',
      format: 'html',
      content: '',
      disabled: false,
      mentionFeeds: undefined,
    });
    const option: SdMiniEditorOption = {
      ...{ placeholder: 'Write', height: '80px', maxHeight: '200px', outputFormat: 'markdown' },
      mentionConfig: { feeds: people },
    };
    rerender(<SdMiniEditor option={option} ariaLabel="Comment" value={null} />);
    expect(surface()).toMatchObject({
      ...{ placeholder: 'Write', height: '80px', maxHeight: '200px', format: 'markdown' },
      ...{ label: 'Comment', content: '', mentionFeeds: undefined },
    });
    rerender(<SdMiniEditor option={{ ...option, enableMention: true }} />);
    expect(surface().mentionFeeds).toBe(people);
  });

  it('gives out the first change at once and then the last one of every 500 ms', () => {
    const calls: string[] = [];
    const option = { onChange: (content: string) => calls.push('option ' + content) };
    render(<SdMiniEditor option={option} onValueChange={(content) => calls.push(content)} />);
    ready(engineOf());
    type('first');
    expect(calls).toEqual(['first', 'option first']);
    type('second');
    type('third');
    tick(499);
    expect(calls).toHaveLength(2);
    tick(1);
    expect(calls.slice(2)).toEqual(['third', 'option third']);
  });

  it('uses the callback and the option of the latest render', () => {
    const before = vi.fn();
    const after = vi.fn();
    const { rerender } = render(<SdMiniEditor onValueChange={before} />);
    ready(engineOf());
    type('leading');
    type('final');
    rerender(<SdMiniEditor onValueChange={after} option={{ placeholder: 'New' }} />);
    tick(500);
    expect(before).toHaveBeenCalledExactlyOnceWith('leading');
    expect(after).toHaveBeenCalledExactlyOnceWith('final');
  });

  it('does not write its own text back, and takes one of the application', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<SdMiniEditor value="" onValueChange={onValueChange} />);
    const engine = engineOf();
    ready(engine);
    type('user');
    type('user 2');
    rerender(<SdMiniEditor value="user" onValueChange={onValueChange} />);
    expect(engine.setContent).not.toHaveBeenCalled();
    rerender(<SdMiniEditor value="server" onValueChange={onValueChange} />);
    expect(surface().content).toBe('server');
    expect(engine.setContent).toHaveBeenCalledExactlyOnceWith('server', 'html');
  });

  it('gives out the text in a new format', () => {
    const onValueChange = vi.fn();
    render(<SdMiniEditor onValueChange={onValueChange} />);
    ready(engineOf());
    type('<p>Leading</p>');
    type('<p>Final</p>');
    act(() => {
      surface().onSourceChange!('format');
      surface().onFormatChange!('Final');
    });
    expect(onValueChange).toHaveBeenCalledOnce();
    tick(500);
    expect(onValueChange).toHaveBeenLastCalledWith('Final');
    tick(500);
    act(() => {
      surface().onSourceChange!('format');
      surface().onFormatChange!('<p>Final</p>');
    });
    expect(onValueChange).toHaveBeenLastCalledWith('<p>Final</p>');
    expect(onValueChange).toHaveBeenCalledTimes(3);
  });

  it('keeps quiet while it is disabled', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<SdMiniEditor onValueChange={onValueChange} />);
    const engine = engineOf();
    ready(engine);
    type('first');
    type('stale');
    rerender(<SdMiniEditor disabled onValueChange={onValueChange} />);
    tick(500);
    type('disabled');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('first');
  });

  it('sends nothing after it is gone, and leaves the engine to its surface', () => {
    const onValueChange = vi.fn();
    const { unmount } = render(<SdMiniEditor onValueChange={onValueChange} />);
    const engine = engineOf();
    ready(engine);
    type('first');
    type('stale');
    unmount();
    vi.advanceTimersByTime(1000);
    expect(onValueChange).toHaveBeenCalledOnce();
    expect(engine.destroy).not.toHaveBeenCalled();
  });

  it('passes the focus and the warnings on', () => {
    const calls: unknown[] = [];
    const option: SdMiniEditorOption = {
      onFocus: (event) => calls.push(event),
      onBlur: (event) => calls.push(event),
    };
    const onImportWarning = vi.fn();
    const ref = createRef<SdMiniEditorRef>();
    render(
      <SdMiniEditor
        ref={ref}
        option={option}
        onFocus={(event) => calls.push(event)}
        onBlur={(event) => calls.push(event)}
        onImportWarning={onImportWarning}
      />,
    );
    const focus = new FocusEvent('focus');
    const blur = new FocusEvent('blur');
    act(() => {
      surface().onFocus!(focus);
      surface().onBlur!(blur);
    });
    expect(calls).toEqual([focus, focus, blur, blur]);
    const diagnostics: SdEditorImportDiagnostic[] = [
      { code: 'unsupported-html', path: '/dl', detail: 'Unsupported structure' },
    ];
    act(() => surface().onDiagnostics!(diagnostics));
    expect(onImportWarning).toHaveBeenCalledExactlyOnceWith(diagnostics);
    expect(ref.current!.importDiagnostics).toBe(diagnostics);
  });

  it('can be used through its ref', () => {
    const ref = createRef<SdMiniEditorRef>();
    const onMentionSelect = vi.fn();
    const option: SdMiniEditorOption = {
      ...{ enableMention: true, onMentionSelect },
      mentionConfig: { feeds: people },
    };
    const { rerender } = render(<SdMiniEditor ref={ref} option={option} value="start" />);
    expect(ref.current!.getContent()).toBe('start');
    expect(ref.current!.getMentions()).toEqual([]);
    const engine = engineOf('start');
    ready(engine);
    act(() => ref.current!.setContent('text'));
    expect(engine.setContent).toHaveBeenCalledWith('text', 'html');
    expect(ref.current!.getContent()).toBe('text');
    expect(ref.current!.getHtmlContent()).toBe('<p>text</p>');
    expect(ref.current!.getMentions()).toEqual([{ id: '1', name: 'Lan', marker: '#' }]);

    ref.current!.insertMention({ id: '1', name: 'Lan' });
    expect(engine.insertMention).toHaveBeenCalledWith({ id: '1', name: 'Lan', marker: '#' });
    expect(onMentionSelect).toHaveBeenCalledWith({ id: '1', name: 'Lan', text: '#Lan' });
    ref.current!.focusEditor();
    expect(engine.focus).toHaveBeenCalledOnce();

    rerender(<SdMiniEditor ref={ref} option={option} value="start" disabled />);
    ref.current!.insertMention({ id: '2', name: 'Minh' });
    ref.current!.focusEditor();
    rerender(<SdMiniEditor ref={ref} option={{ ...option, enableMention: false }} value="start" />);
    ref.current!.insertMention({ id: '2', name: 'Minh' });
    expect(engine.insertMention).toHaveBeenCalledOnce();
    expect(engine.focus).toHaveBeenCalledOnce();
  });
});
