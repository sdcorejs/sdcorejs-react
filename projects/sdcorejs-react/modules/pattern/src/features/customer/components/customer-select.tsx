// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/customer), MIT.
import { useMemo } from 'react';
import type { Filter } from '@sdcorejs/utils/models';
import { SdAvatar } from '../../../../../../components/avatar/index.js';
import type { SdForm, SdSearch } from '../../../../../../forms/models/index.js';
import { SdSelect } from '../../../../../../forms/select/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import type { CustomerDto } from '../services/customer.model.js';
import { CustomerService } from '../services/customer.service.js';

export interface CustomerSelectProps {
  form?: SdForm;
  name?: string;
  label?: string;
  required?: boolean;
  inlineError?: string;
  autoId?: string;
  model: string | null | undefined;
  onModelChange: (id: string | null) => void;
}

/** Customers the user can choose, and the chosen ones by ID. */
function customerSearch(customers: CustomerService): SdSearch<CustomerDto> {
  return async (req) => {
    if (req.type === 'VALUE') {
      const ids = [req.value].flat().filter((id): id is string => typeof id === 'string' && !!id);
      return Promise.all(ids.map((id) => customers.cachedDetail(id)));
    }
    const { searchText } = req;
    const filters: Filter<CustomerDto>[] = [{ field: 'status', operator: 'EQUAL', data: 'active' }];
    if (searchText)
      filters.push({
        operator: 'OR',
        data: (['name', 'code', 'phone'] as const).map((field) => ({
          field,
          operator: 'CONTAIN',
          data: searchText,
        })),
      });
    return (await customers.list({ pageNumber: 0, pageSize: 20, filters })).items;
  };
}

/**
 * Chooses a customer on another screen, for example for an order. Only active customers can be chosen. The chosen value is
 * read by ID, so a customer who is no longer active still shows. Each choice has two lines: name, code and phone.
 */
export function CustomerSelect({ name = 'customerId', label = 'Khách hàng', ...props }: CustomerSelectProps) {
  const customers = useApiService(CustomerService);
  const search = useMemo(() => customerSearch(customers), [customers]);
  return (
    <SdSelect
      {...props}
      name={name}
      label={label}
      items={search}
      valueField="id"
      displayField="name"
      onModelChange={(id) => props.onModelChange(id as string | null)}
      renderItem={(item) => (
        <div className="sd-pattern-actions">
          <SdAvatar src={null} name={item.name} size={28} />
          <div className="sd-pattern-two-lines">
            <span>{item.name}</span>
            <small>
              {[item.code, item.phone, ...(item.status === 'inactive' ? ['Ngừng hoạt động'] : [])].join(
                ' · ',
              )}
            </small>
          </div>
        </div>
      )}
    />
  );
}
