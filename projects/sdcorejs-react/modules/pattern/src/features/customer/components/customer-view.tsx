import { SdSection, SdSectionItem } from '../../../../../../components/section/index.js';
import { sdEmpty, useSdFormat } from '../../../../../../pipes/index.js';
import { customerTypeName, type CustomerDto } from '../services/customer.model.js';

/** The values of a customer in rows: the label at the start, the value next to it. */
export function CustomerView({ customer }: { customer: CustomerDto }) {
  const { date, number } = useSdFormat();
  return (
    <div className="sd-pattern-stack">
      <SdSection title="Thông tin chung">
        <SdSectionItem label="Mã khách hàng">{customer.code}</SdSectionItem>
        <SdSectionItem label="Tên khách hàng">{customer.name}</SdSectionItem>
        <SdSectionItem label="Loại khách hàng">
          {customerTypeName(customer.type) + (customer.tier === 'vip' ? ' · VIP' : '')}
        </SdSectionItem>
        {customer.type === 'business' && (
          <SdSectionItem label="Mã số thuế">{sdEmpty(customer.taxCode)}</SdSectionItem>
        )}
        <SdSectionItem label="Ngày tạo">{date(customer.createdAt)}</SdSectionItem>
      </SdSection>
      <SdSection title="Liên hệ">
        <SdSectionItem label="Email">{customer.email}</SdSectionItem>
        <SdSectionItem label="Điện thoại">{customer.phone}</SdSectionItem>
        <SdSectionItem label="Địa chỉ">{sdEmpty(customer.address)}</SdSectionItem>
      </SdSection>
      <SdSection title="Khác">
        <SdSectionItem label="Công nợ (₫)">{number(customer.debt, 0)}</SdSectionItem>
        <SdSectionItem label="Ghi chú">{sdEmpty(customer.note)}</SdSectionItem>
      </SdSection>
    </div>
  );
}
