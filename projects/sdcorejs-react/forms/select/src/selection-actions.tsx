import { useLayoutEffect, useRef, type KeyboardEventHandler, type ReactNode } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { fieldFlag, type FieldFlag } from '../../models/src/field-flag.js';
import type { SdSearchReadState } from './select.types.js';

interface ActionOptions {
  id: string;
  open: boolean;
  empty: boolean;
  /** There is text in the search, so an empty list does not mean that there are no choices. */
  searching: boolean;
  disabled: boolean;
  focus: () => void;
  close: () => void;
  footer?: ReactNode;
  source: { loading: boolean; readState: SdSearchReadState; retryRead: () => Promise<void> };
  props: {
    hideReadError?: FieldFlag;
    renderDataState?: (state: SdSearchReadState, retry: () => Promise<void>) => ReactNode;
  };
}

/** The same focus boundary handles projected commands and read failures in the select portal. */
export function useSelectionActions({
  id,
  open,
  empty,
  searching,
  disabled,
  focus,
  close,
  footer,
  source,
  props,
}: ActionOptions) {
  // Ant can assign an active descendant even while the list is empty. Limit this repair
  // to the public combobox id and leave the active option alone once rows are available.
  useLayoutEffect(() => {
    if (!open || !empty) return;
    const input = document.getElementById(id);
    if (!input || input.getAttribute('role') !== 'combobox') return;
    const clearMissingOption = () => {
      const active = input.getAttribute('aria-activedescendant');
      if (active && !input.ownerDocument.getElementById(active))
        input.removeAttribute('aria-activedescendant');
    };
    clearMissingOption();
    const observer = new MutationObserver(clearMissingOption);
    observer.observe(input, { attributeFilter: ['aria-activedescendant'] });
    return () => observer.disconnect();
  }, [id, open, empty]);
  const { t } = useSdI18n();
  const area = useRef<HTMLDivElement>(null);
  const moving = useRef(false);
  const { loading, readState, retryRead } = source;
  const failed = !loading && !fieldFlag(props.hideReadError) && readState.status === 'error';
  const retry = async () => {
    if (disabled) return;
    if (open) focus();
    await retryRead();
  };
  const error =
    failed &&
    (props.renderDataState ? (
      props.renderDataState(readState, retry)
    ) : (
      <div role="alert" className="sd-input__error">
        {t('core.component.data-state.error.title')}{' '}
        <button type="button" disabled={disabled} onClick={retry}>
          {t('core.common.retry')}
        </button>
      </div>
    ));
  function firstAction() {
    return area.current?.querySelector<HTMLElement>(
      'button:enabled:not([tabindex="-1"]), a[href]:not([tabindex="-1"]), [tabindex="0"]:not(:disabled)',
    );
  }
  function hasFocus() {
    const root = area.current;
    return moving.current || !!root?.contains(root.ownerDocument.activeElement);
  }
  const onKeyDownCapture: KeyboardEventHandler<HTMLDivElement> = (event) => {
    // Ant closes the panel on Tab unless we move to the action before bubbling.
    if (
      !open ||
      event.key !== 'Tab' ||
      event.shiftKey ||
      !(event.target instanceof Element) ||
      event.target.id !== id
    )
      return;
    const action = firstAction();
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    moving.current = true;
    try {
      action.focus();
    } finally {
      moving.current = false;
    }
  };
  const popup =
    open && (error || footer) ? (
      <div
        className="sd-selection__footer"
        ref={area}
        onMouseDown={(event) => {
          if (event.target instanceof Element && event.target.closest('button')) event.preventDefault();
        }}
        onKeyDown={(event) => {
          const back = event.key === 'Tab' && event.shiftKey && event.target === firstAction();
          if (event.key !== 'Escape' && !back) return;
          event.preventDefault();
          event.stopPropagation();
          focus();
          if (failed || event.key === 'Escape') close();
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget) && event.relatedTarget?.id !== id) close();
        }}
      >
        {error}
        {footer}
      </div>
    ) : null;
  // Keep the empty option list mounted for the combobox, without announcing "empty" over an error.
  const notFoundContent = loading ? (
    t('core.component.data-state.loading.title')
  ) : error ? (
    <span aria-hidden="true" />
  ) : (
    t(searching ? 'core.form.select.no-results' : 'core.component.data-state.empty.title')
  );
  return { popup, hasFocus, onKeyDownCapture, notFoundContent, closedError: !open && error };
}
