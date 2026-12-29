// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/partner), MIT.
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { SdButton } from '../../../../../../components/button/index.js';
import { SdInform } from '../../../../../../components/inform/index.js';
import { SdSection, SdSectionItem } from '../../../../../../components/section/index.js';
import { SdSegmentedComponent } from '../../../../../../forms/segmented/index.js';
import { SdStep, SdStepper } from '../../../../../../components/stepper/index.js';
import { SdInput } from '../../../../../../forms/input/index.js';
import { useSdForm } from '../../../../../../forms/models/index.js';
import { useSdFormat } from '../../../../../../pipes/index.js';
import { useSdConfirm } from '../../../../../../services/confirm/index.js';
import { useSdNotify } from '../../../../../../services/notify/index.js';
import { SdPage } from '../../../../../layout/index.js';
import { useApiService } from '../../../core/pattern-runtime.js';
import { usePatternRouter } from '../../../core/routing/pattern-router.js';
import { apiErrorMessage, apiFieldErrors } from '../../../utils/api-error.js';
import { focusFirstInvalid } from '../../../utils/focus-first-invalid.js';
import { removePartnerDraft, usePartnerDraft } from '../components/use-partner-draft.js';
import { PARTNER_TYPE_OPTIONS, type PartnerSaveReq } from '../services/partner.model.js';
import { PartnerService } from '../services/partner.service.js';

/** What the API gets: a clean code, and a representative only for a company. */
const saveReqOf = (value: PartnerSaveReq): PartnerSaveReq => ({
  ...value,
  code: value.code.trim().toUpperCase(),
  representative: value.type === 'business' ? (value.representative ?? '') : null,
});

/** A step without one of its values. The fields of a step that is not open yet cannot say it themselves. */
const lacks = ({ code, type, name, identity, representative, email, phone }: PartnerSaveReq) => [
  !code,
  !name || !identity || (type === 'business' && !representative),
  !email || !phone,
];

/**
 * Steps from top to bottom: a narrow page with the buttons of the steps in its footer. The second step depends on the
 * kind of partner. The API checks the code before the first step is left. Every change is kept as a draft.
 */
export default function CreatePage() {
  const partners = useApiService(PartnerService);
  const confirm = useSdConfirm();
  const notify = useSdNotify();
  const { href, go } = usePatternRouter();
  const { datetime } = useSdFormat();
  const { value, patch, step, setStep, restoredAt, discard } = usePartnerDraft();
  const host = useRef<HTMLDivElement>(null);
  /** Another round draws the steps again, without the errors of the fields before. */
  const [round, setRound] = useState(0);
  const [codeError, setCodeError] = useState<string>();
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);

  // One form for each step: a step with an error does not let the user go on.
  const kind = useSdForm();
  const identity = useSdForm();
  const contact = useSdForm();
  const forms = [kind, identity, contact];
  const missing = lacks(value);
  const controls = forms.map((form, index) => ({
    get invalid() {
      return !!missing[index] || form.invalid;
    },
  }));
  const business = value.type === 'business';
  const summary = saveReqOf(value);

  async function codeAvailable(): Promise<boolean> {
    setChecking(true);
    try {
      const { available } = await partners.checkCode(summary.code);
      if (!available) refuseCode(`Mã ${summary.code} đã được dùng.`);
      return available;
    } catch (error) {
      notify.error(apiErrorMessage(error, 'Không kiểm tra được mã. Thử lại.'));
      return false;
    } finally {
      setChecking(false);
    }
  }

  function refuseCode(message: string) {
    flushSync(() => {
      setCodeError(message);
      setStep(0);
    });
    focusFirstInvalid(host.current);
  }

  async function next() {
    if (controls[step]?.invalid) {
      flushSync(() => forms[step]?.markAllAsTouched());
      focusFirstInvalid(host.current);
      return;
    }
    if (step === 0 && !(await codeAvailable())) return;
    setStep(step + 1);
  }

  async function save() {
    if (saving) return;
    setSaving(true);
    try {
      const partner = await partners.create(summary);
      removePartnerDraft();
      notify.success(`Đã tạo đối tác ${partner.code}.`);
      go(href([]));
    } catch (error) {
      const { code } = apiFieldErrors(error);
      // Somebody took the code meanwhile: back to its step, with the values of the other steps.
      if (code) refuseCode(code);
      else
        notify.error(apiErrorMessage(error, 'Không tạo được đối tác. Dữ liệu vẫn được giữ trong bản nháp.'));
    } finally {
      setSaving(false);
    }
  }

  async function startAgain() {
    try {
      await confirm.confirm('Xóa bản nháp và nhập lại từ đầu?', {
        title: 'Bỏ nháp',
        yesTitle: 'Bỏ nháp',
        noTitle: 'Giữ lại',
        yesButtonColor: 'warning',
      });
    } catch {
      return;
    }
    setCodeError(undefined);
    setRound((old) => old + 1);
    discard();
  }

  return (
    <SdPage
      title="Tạo đối tác"
      description="Đối tác cá nhân hoặc doanh nghiệp."
      backLink={href([])}
      width="narrow"
      footerLeft={
        <SdButton
          title="Quay lại"
          type="outline"
          autoId="partner-previous"
          disabled={step === 0 || saving}
          onClick={() => setStep(step - 1)}
        />
      }
      footerRight={
        step < 3 ? (
          <SdButton
            title="Tiếp tục"
            type="fill"
            color="primary"
            autoId="partner-next"
            loading={checking}
            onClick={() => void next()}
          />
        ) : (
          <SdButton
            title="Tạo đối tác"
            type="fill"
            color="primary"
            autoId="partner-save"
            loading={saving}
            onClick={() => void save()}
          />
        )
      }
    >
      <div ref={host} className="sd-pattern-stack">
        {restoredAt && (
          <SdInform
            color="info"
            autoId="partner-draft"
            description={`Đã khôi phục bản nháp lưu lúc ${datetime(restoredAt)}.`}
            actionLabel="Bỏ nháp"
            onAction={() => void startAgain()}
          />
        )}
        <SdStepper
          key={round}
          linear
          orientation="vertical"
          autoId="partner-steps"
          selectedIndex={step}
          onSelectedIndexChange={setStep}
        >
          <SdStep label="Loại và mã đối tác" stepControl={controls[0]}>
            <div className="sd-pattern-fields" data-flush="">
              <div>
                <SdSegmentedComponent
                  ariaLabel="Loại đối tác"
                  autoId="partner-type"
                  items={PARTNER_TYPE_OPTIONS}
                  model={value.type}
                  onSdChange={(type) => patch({ type: type === 'business' ? 'business' : 'individual' })}
                />
              </div>
              <SdInput
                form={kind}
                name="code"
                label="Mã đối tác"
                autoId="partner-code"
                model={value.code}
                onModelChange={(code) => {
                  setCodeError(undefined);
                  patch({ code: code ?? '' });
                }}
                inlineError={codeError}
                maxlength={20}
                required
              />
            </div>
          </SdStep>
          <SdStep label={business ? 'Thông tin doanh nghiệp' : 'Thông tin cá nhân'} stepControl={controls[1]}>
            <div className="sd-pattern-fields" data-flush="">
              <SdInput
                form={identity}
                name="name"
                label={business ? 'Tên doanh nghiệp' : 'Họ và tên'}
                autoId="partner-name"
                model={value.name}
                onModelChange={(name) => patch({ name: name ?? '' })}
                required
              />
              <SdInput
                form={identity}
                name="identity"
                label={business ? 'Mã số thuế' : 'Số CCCD'}
                autoId="partner-identity"
                model={value.identity}
                onModelChange={(number) => patch({ identity: number ?? '' })}
                maxlength={business ? 14 : 12}
                required
              />
              {business && (
                <SdInput
                  form={identity}
                  name="representative"
                  label="Người đại diện"
                  autoId="partner-representative"
                  model={value.representative}
                  onModelChange={(representative) => patch({ representative: representative ?? '' })}
                  required
                />
              )}
            </div>
          </SdStep>
          <SdStep label="Liên hệ" stepControl={controls[2]}>
            <div className="sd-pattern-fields" data-flush="">
              <SdInput
                form={contact}
                name="email"
                label="Email"
                autoId="partner-email"
                model={value.email}
                onModelChange={(email) => patch({ email: email ?? '' })}
                pattern="EMAIL"
                required
              />
              <SdInput
                form={contact}
                name="phone"
                label="Điện thoại"
                autoId="partner-phone"
                model={value.phone}
                onModelChange={(phone) => patch({ phone: phone ?? '' })}
                maxlength={15}
                required
              />
              <SdInput
                form={contact}
                name="address"
                label="Địa chỉ"
                autoId="partner-address"
                model={value.address}
                onModelChange={(address) => patch({ address: address ?? '' })}
                maxlength={200}
              />
            </div>
          </SdStep>
          <SdStep label="Xác nhận">
            <SdSection title="Kiểm tra lại">
              <SdSectionItem label="Mã đối tác">{summary.code}</SdSectionItem>
              <SdSectionItem label="Loại">{business ? 'Doanh nghiệp' : 'Cá nhân'}</SdSectionItem>
              <SdSectionItem label="Tên">{summary.name}</SdSectionItem>
              <SdSectionItem label={business ? 'Mã số thuế' : 'Số CCCD'}>{summary.identity}</SdSectionItem>
              {business && <SdSectionItem label="Người đại diện">{summary.representative}</SdSectionItem>}
              <SdSectionItem label="Email">{summary.email}</SdSectionItem>
              <SdSectionItem label="Điện thoại">{summary.phone}</SdSectionItem>
            </SdSection>
          </SdStep>
        </SdStepper>
      </div>
    </SdPage>
  );
}
