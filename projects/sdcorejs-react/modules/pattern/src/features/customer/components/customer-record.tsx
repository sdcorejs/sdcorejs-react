import type { ReactNode } from 'react';
import { useApiService } from '../../../core/pattern-runtime.js';
import { PatternRecord, RECORD_TIMEOUT, recordOf } from '../../../core/routing/pattern-record.js';
import type { CustomerDto } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';

export interface CustomerRecordProps {
  id: string;
  /** `onSaved` takes the record that a save returned, so the page shows it without another request. */
  children: (customer: CustomerDto, onSaved: (customer: CustomerDto) => void) => ReactNode;
}

/** Reads the customer of the address before its page opens. A failure (404, 403, no answer) takes the place of the page. */
export function CustomerRecord({ id, children }: CustomerRecordProps) {
  const customers = useApiService(CustomerService);
  return (
    <PatternRecord
      recordKey={id}
      load={(signal) => recordOf(id, customers.detail(id, { signal, timeout: RECORD_TIMEOUT }))}
    >
      {(customer, { set }) => children(customer, set)}
    </PatternRecord>
  );
}
