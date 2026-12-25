import { createContext } from 'react';

/** What the panel of a request knows about the list beside it. */
export interface ApprovalInbox {
  readonly selectedId: string | null;
  /** The row after `id` on the page, or the one before it for the last row. Null when there is no other. */
  readonly nextOf: (id: string) => string | null;
  /** Reads the list again, with the same filters and on the same page. */
  readonly refresh: () => void;
}

export const ApprovalInboxContext = createContext<ApprovalInbox | null>(null);
