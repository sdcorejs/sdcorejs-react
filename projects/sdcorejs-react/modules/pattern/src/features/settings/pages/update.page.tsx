// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/settings), MIT.
import { useState } from 'react';
import { SdButton } from '../../../../../../components/button/index.js';
import { SdSection } from '../../../../../../components/section/index.js';
import { SdInput } from '../../../../../../forms/input/index.js';
import { SdInputNumber } from '../../../../../../forms/input-number/index.js';
import { SdSelect } from '../../../../../../forms/select/index.js';
import { SdSwitch } from '../../../../../../forms/switch/index.js';
import { useSdFormat } from '../../../../../../pipes/index.js';
import { useSdNotify } from '../../../../../../services/notify/index.js';
import { SdPageForm } from '../../../../../layout/index.js';
import { useSdPermission } from '../../../../../permission/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { useRecordForm } from '../../../utils/use-record-form.js';
import type { SettingsDto, SettingsSaveReq } from '../services/settings.model.js';
import { SettingsService } from '../services/settings.service.js';

const CURRENCIES = [
  { value: 'VND', label: 'Việt Nam đồng (VND)' },
  { value: 'USD', label: 'Đô la Mỹ (USD)' },
];

const settingsFormValue = ({
  storeName,
  hotline,
  address,
  currency,
  orderPrefix,
  autoConfirm,
  lowStockThreshold,
  emailNotify,
  smsNotify,
  notifyEmail,
  sessionMinutes,
  twoFactor,
}: SettingsDto): SettingsSaveReq => ({
  storeName,
  hotline,
  address,
  currency,
  orderPrefix,
  autoConfirm,
  lowStockThreshold,
  emailNotify,
  smsNotify,
  notifyEmail,
  sessionMinutes,
  twoFactor,
});

/**
 * The settings of the store: one record in several groups, with a table of contents. The page stays open after a save and
 * says in its footer whether everything is saved. A role that may only look sees the values without fields.
 */
export default function UpdatePage({ settings }: { settings: SettingsDto }) {
  const service = useApiService(SettingsService);
  const notify = useSdNotify();
  const { datetime } = useSdFormat();
  const viewed = !useSdPermission().hasPermission('PATTERN_SETTINGS_U_UPDATE');
  const [savedAt, setSavedAt] = useState(settings.updatedAt);
  const record = useRecordForm({
    id: 'settings',
    initial: () => settingsFormValue(settings),
    save: (value) => service.update(value),
    onSaved({ updatedAt }) {
      setSavedAt(updatedAt);
      notify.success('Đã lưu cài đặt.');
    },
    failure: 'Không thể lưu. Thay đổi vẫn được giữ.',
  });
  const { form, errors, draft, host, saving, submit } = record;
  const { value, patch, dirty } = draft;
  return (
    <SdPageForm
      title="Cài đặt cửa hàng"
      description="Áp dụng cho mọi chi nhánh."
      toc
      headerRight={
        !viewed && (
          <SdButton
            title="Lưu"
            prefixIcon="save"
            type="fill"
            color="primary"
            autoId="settings-save"
            loading={saving}
            onClick={() => void submit()}
          />
        )
      }
      footerLeft={
        <span className="sd-pattern-note" role="status" data-autoid="settings-save-state">
          {dirty ? 'Có thay đổi chưa lưu' : `Đã lưu lúc ${datetime(savedAt)}`}
        </span>
      }
    >
      <div ref={host} className="sd-pattern-stack">
        <SdSection title="Thông tin cửa hàng">
          <div className="sd-pattern-grid">
            <SdInput
              form={form}
              name="storeName"
              label="Tên cửa hàng"
              autoId="settings-store-name"
              model={value.storeName}
              onModelChange={(storeName) => patch({ storeName: storeName ?? '' })}
              viewed={viewed}
              inlineError={errors['storeName']}
              required
            />
            <SdInput
              form={form}
              name="hotline"
              label="Hotline"
              model={value.hotline}
              onModelChange={(hotline) => patch({ hotline: hotline ?? '' })}
              viewed={viewed}
            />
            <div className="sd-pattern-grid__wide">
              <SdInput
                form={form}
                name="address"
                label="Địa chỉ"
                model={value.address}
                onModelChange={(address) => patch({ address: address ?? '' })}
                viewed={viewed}
              />
            </div>
          </div>
        </SdSection>
        <SdSection title="Bán hàng">
          <div className="sd-pattern-grid">
            <SdSelect
              form={form}
              name="currency"
              label="Tiền tệ"
              items={CURRENCIES}
              valueField="value"
              displayField="label"
              clearable={false}
              model={value.currency}
              onModelChange={(currency) => patch({ currency: String(currency ?? '') })}
              viewed={viewed}
            />
            <SdInput
              form={form}
              name="orderPrefix"
              label="Tiền tố mã đơn"
              autoId="settings-order-prefix"
              model={value.orderPrefix}
              onModelChange={(orderPrefix) => patch({ orderPrefix: orderPrefix ?? '' })}
              viewed={viewed}
              inlineError={errors['orderPrefix']}
              maxlength={5}
              required
            />
            <SdInputNumber
              form={form}
              name="lowStockThreshold"
              label="Ngưỡng cảnh báo tồn kho"
              type="positive"
              precision={0}
              model={value.lowStockThreshold}
              onModelChange={(lowStockThreshold) => patch({ lowStockThreshold: lowStockThreshold ?? null })}
              viewed={viewed}
            />
            <SdSwitch
              form={form}
              name="autoConfirm"
              label="Tự xác nhận đơn online"
              model={value.autoConfirm}
              onModelChange={(autoConfirm) => patch({ autoConfirm: !!autoConfirm })}
              disabled={viewed}
            />
          </div>
        </SdSection>
        <SdSection title="Thông báo">
          <div className="sd-pattern-grid">
            <SdSwitch
              form={form}
              name="emailNotify"
              label="Gửi email"
              model={value.emailNotify}
              onModelChange={(emailNotify) => patch({ emailNotify: !!emailNotify })}
              disabled={viewed}
            />
            <SdSwitch
              form={form}
              name="smsNotify"
              label="Gửi SMS"
              model={value.smsNotify}
              onModelChange={(smsNotify) => patch({ smsNotify: !!smsNotify })}
              disabled={viewed}
            />
            <div className="sd-pattern-grid__wide">
              <SdInput
                form={form}
                name="notifyEmail"
                label="Email nhận thông báo"
                model={value.notifyEmail}
                onModelChange={(notifyEmail) => patch({ notifyEmail: notifyEmail ?? '' })}
                pattern="EMAIL"
                viewed={viewed}
                required={value.emailNotify}
              />
            </div>
          </div>
        </SdSection>
        <SdSection title="Bảo mật">
          <div className="sd-pattern-grid">
            <SdInputNumber
              form={form}
              name="sessionMinutes"
              label="Hết phiên sau (phút)"
              autoId="settings-session"
              type="positive"
              precision={0}
              model={value.sessionMinutes}
              onModelChange={(sessionMinutes) => patch({ sessionMinutes: sessionMinutes ?? null })}
              viewed={viewed}
              inlineError={errors['sessionMinutes']}
              required
            />
            <SdSwitch
              form={form}
              name="twoFactor"
              label="Xác thực hai bước"
              model={value.twoFactor}
              onModelChange={(twoFactor) => patch({ twoFactor: !!twoFactor })}
              disabled={viewed}
            />
          </div>
        </SdSection>
      </div>
    </SdPageForm>
  );
}
