import { useEffect, useState } from 'react';
import { readSessionValue, writeSessionValue } from '../../../core/session-state.js';
import type { PartnerSaveReq } from '../services/partner.model.js';

const DRAFT_KEY = 'sd-pattern.partner.draft';

/** What the steps start from. */
interface Start {
  readonly value: PartnerSaveReq;
  readonly step: number;
}

interface PartnerDraft extends Start {
  readonly savedAt: string;
}

const EMPTY: Start = {
  value: {
    code: '',
    type: 'individual',
    name: '',
    identity: '',
    representative: null,
    email: '',
    phone: '',
    address: '',
  },
  step: 0,
};

/** Forgets the draft of this tab. */
export const removePartnerDraft = () => writeSessionValue(DRAFT_KEY, undefined);

/**
 * The values and the step, kept in this browser tab: they are still there after the page is loaded again. Without a
 * storage the steps work the same, only without that.
 */
export function usePartnerDraft() {
  const [draft, setDraft] = useState(() => readSessionValue<PartnerDraft | null>(DRAFT_KEY, null));
  const start: Start = draft ?? EMPTY;
  const [value, setValue] = useState(start.value);
  const [step, setStep] = useState(start.step);
  useEffect(() => {
    if (value === start.value && step === start.step) return;
    writeSessionValue(DRAFT_KEY, { value, step, savedAt: new Date().toISOString() } satisfies PartnerDraft);
  }, [value, step, start]);
  return {
    value,
    patch: (change: Partial<PartnerSaveReq>) => setValue((old) => ({ ...old, ...change })),
    step,
    setStep,
    /** When the draft these values came from was kept. Null without one. */
    restoredAt: draft?.savedAt ?? null,
    /** Starts again without a draft. */
    discard() {
      removePartnerDraft();
      setDraft(null);
      setValue(EMPTY.value);
      setStep(EMPTY.step);
    },
  };
}
