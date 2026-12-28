// Adapted from SDCoreJS Angular v19 at 085d4788d (components/autoid-inspector/src/autoid-inspector.component.ts and .html), MIT.
import { useContext, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { themeStyle } from '../../../assets/theme.js';
import { useSdCore } from '../../../core/index.js';
import { useBrowser } from '../../../core/use-browser.js';
import { useObserved } from '../../../services/use-observed.js';
import { GlyphTag, GlyphX } from '../../icon/src/lucide.js';
import { SD_AUTOID_INSPECTOR_CONFIGURATION } from './autoid-inspector.configuration.js';
import type { SdAutoidInspectorConfiguration } from './autoid-inspector.configuration.js';
import type {
  AutoidAuditResult,
  AutoidElement,
  AutoidExportFormat,
  AutoidStep,
} from './autoid-inspector.model.js';
import { InspectorSession } from './autoid-inspector.session.js';
import { IconButton, InspectorPanel } from './inspector-panel.js';

/** What an application or a test script can do with an inspector. */
export interface SdAutoidInspectorRef {
  readonly open: boolean;
  readonly highlightOn: boolean;
  /** Result of the last scan. */
  readonly elements: readonly AutoidElement[];
  readonly audit: AutoidAuditResult;
  /** Screens in the bundle. */
  readonly steps: readonly AutoidStep[];
  openPanel(): void;
  closePanel(): void;
  togglePanel(): void;
  /** Scan the page now. */
  refresh(): void;
  toggleHighlight(): void;
  copyXpath(autoid: string): Promise<void>;
  /** Add the current screen to the bundle. Nothing happens while the inspector is disabled. */
  captureStep(label?: string): AutoidStep | undefined;
  removeStep(id: string): void;
  clearSteps(): void;
  copyBundle(format: AutoidExportFormat): Promise<void>;
  exportBundle(format: AutoidExportFormat): void;
  /** Choose an element on the page. The panel must be open. */
  startPick(): void;
  stopPick(): void;
}
export interface SdAutoidInspectorProps {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdAutoidInspectorRef>;
  /** Hide the inspector and take its marks off the page, for example in production. */
  disabled?: boolean;
  /** Wins over `SD_AUTOID_INSPECTOR_CONFIGURATION`. `extraRequireSelectors` of both add up. */
  config?: SdAutoidInspectorConfiguration;
}

/** A panel for developers and testers that lists every `data-autoid` of the page. */
export function SdAutoidInspector({ ref, disabled = false, config }: SdAutoidInspectorProps) {
  const [session] = useState(() => new InspectorSession());
  const state = useObserved(session.state);
  const { theme } = useSdCore();
  const browser = useBrowser();
  const shared = useContext(SD_AUTOID_INSPECTOR_CONFIGURATION);
  const [dismissed, dismiss] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  useImperativeHandle(ref, () => session, [session]);

  const root = config?.root ?? shared?.root;
  const includeOverlays = config?.includeOverlays ?? shared?.includeOverlays;
  const includeShell = config?.includeShell ?? shared?.includeShell;
  // Lists and records written in the markup are new with every render.
  const selectors = JSON.stringify([
    ...(shared?.extraRequireSelectors ?? []),
    ...(config?.extraRequireSelectors ?? []),
  ]);
  const params = JSON.stringify(config?.params ?? shared?.params ?? {});
  useEffect(() => {
    session.configure(
      {
        root,
        includeOverlays,
        includeShell,
        extraRequireSelectors: JSON.parse(selectors) as string[],
        params: JSON.parse(params) as Record<string, string>,
      },
      disabled,
    );
  }, [session, root, includeOverlays, includeShell, selectors, params, disabled]);
  useEffect(() => {
    session.restore();
    return () => session.dispose();
  }, [session]);

  useEffect(() => {
    if (!browser || disabled) return;
    const inside = (event: Event) => event.target instanceof Node && !!host.current?.contains(event.target);
    // A dialog takes the focus back when it leaves. The inspector is not a part of the page.
    const keepFocus = (event: FocusEvent) => {
      if (inside(event)) event.stopPropagation();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) session.closePanel();
    };
    document.addEventListener('focusin', keepFocus);
    window.addEventListener('keydown', escape);
    window.addEventListener('resize', session.clearActive);
    return () => {
      document.removeEventListener('focusin', keepFocus);
      window.removeEventListener('keydown', escape);
      window.removeEventListener('resize', session.clearActive);
    };
  }, [browser, disabled, session]);

  // The button that opens the panel hides behind it, and the panel goes away with its buttons.
  const wasOpen = useRef(false);
  useEffect(() => {
    const { activeElement } = document;
    if (wasOpen.current && !state.open && (!activeElement || activeElement === document.body))
      launcher.current?.focus();
    wasOpen.current = state.open;
  }, [state.open]);

  if (!browser || disabled) return null;
  return createPortal(
    <div
      ref={host}
      className="sd-core sd-autoid-inspector"
      lang="vi"
      style={themeStyle(theme)}
      data-sd-theme={theme.mode}
    >
      {!dismissed && (
        <div className="sd-autoid-inspector__fab-wrap" hidden={state.open}>
          <button
            ref={launcher}
            type="button"
            className="sd-autoid-inspector__fab"
            data-autoid="sd-autoid-inspector-fab"
            data-opened={state.open}
            aria-label="Mở AutoId Inspector"
            title="Mở AutoId Inspector"
            onClick={session.openPanel}
          >
            <GlyphTag aria-hidden="true" />
          </button>
          <IconButton
            className="sd-autoid-inspector__fab-dismiss"
            label="Ẩn tạm FAB"
            icon={<GlyphX />}
            onClick={() => {
              dismiss(true);
              session.closePanel();
            }}
          />
        </div>
      )}
      {state.open && <InspectorPanel session={session} state={state} />}
      {state.open && state.picking && (
        <div className="sd-autoid-inspector__pick-hint">
          <span role="status">Bấm vào phần tử để tìm trong danh sách · Esc để thoát</span>
          <button type="button" onClick={session.stopPick}>
            Thoát
          </button>
        </div>
      )}
      {state.open && state.label && (
        <span
          className="sd-autoid-inspector__active-label"
          aria-hidden="true"
          data-above={state.label.above || undefined}
          style={{ top: state.label.top, left: state.label.left }}
        >
          {state.label.text}
        </span>
      )}
    </div>,
    document.body,
  );
}
