// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/core/pattern-shell/toolbar), MIT.
import type { ReactNode } from 'react';
import { SdButton } from '../../../../../../components/button/index.js';
import { SdHref } from '../../../../../../directives/index.js';
import { SdSegmentedComponent, type SdSegmentedItem } from '../../../../../../forms/segmented/index.js';
import { useSdNotify } from '../../../../../../services/notify/index.js';
import { useObserved } from '../../../../../../services/use-observed.js';
import { useSdPageFormLeave } from '../../../../../layout/index.js';
import { useSdPermission } from '../../../../../permission/index.js';
import type { PatternMockApiState, PatternMockFailure } from '../../mock-api/mock-api.state.js';
import { usePatternRuntime } from '../../pattern-runtime.js';
import { PATTERN_ROLES } from '../../permission/pattern-permission.js';
import { usePatternRouter } from '../../routing/pattern-router.js';
import { usePatternShell } from '../shell/pattern-shell-context.js';

const LATENCIES: readonly SdSegmentedItem<number>[] = [
  { value: 0, label: '0' },
  { value: 400, label: '400' },
  { value: 1500, label: '1500' },
];

const FAILURES: readonly SdSegmentedItem<PatternMockFailure>[] = [
  { value: 'none', label: 'Không' },
  { value: '500', label: '500' },
  { value: 'timeout', label: 'Timeout' },
  { value: '404', label: '404' },
  { value: '403', label: '403' },
];

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="sd-pattern-toolbar__group">
      <span className="sd-pattern-toolbar__label">{label}</span>
      {children}
    </div>
  );
}

function MockApi({ mock }: { mock: PatternMockApiState }) {
  const notify = useSdNotify();
  const leave = useSdPageFormLeave();
  const { reopen } = usePatternShell();
  const latency = useObserved(mock.latencyMs);
  const failure = useObserved(mock.failure);

  async function resetData() {
    if (!(await leave())) return;
    await mock.resetData();
    notify.success('Đã khôi phục dữ liệu mẫu.');
    reopen();
  }

  return (
    <>
      <Group label="Độ trễ (ms)">
        <SdSegmentedComponent
          size="sm"
          ariaLabel="Độ trễ"
          autoId="pattern-latency"
          items={LATENCIES}
          model={latency}
          onSdChange={(value) => typeof value === 'number' && mock.setLatency(value)}
        />
      </Group>
      <Group label="Lỗi giả lập">
        <SdSegmentedComponent
          size="sm"
          ariaLabel="Lỗi giả lập"
          autoId="pattern-failure"
          items={FAILURES}
          model={failure}
          onSdChange={(value) => mock.setFailure(value as PatternMockFailure)}
        />
      </Group>
      <SdButton
        size="sm"
        type="text"
        prefixIcon="restart_alt"
        title="Khôi phục dữ liệu"
        autoId="pattern-reset"
        onClick={() => void resetData()}
      />
    </>
  );
}

/**
 * Sample toolbar under every pattern screen: role, latency, simulated error, data reset and source. It belongs to the
 * frame, not to the feature code people copy.
 */
export function PatternToolbar() {
  const { mock, roles } = usePatternRuntime();
  const { service } = useSdPermission();
  const leave = useSdPageFormLeave();
  const { href } = usePatternRouter();
  const { openSource, reopen } = usePatternShell();
  const role = useObserved(roles.role);

  /** Loads the permissions of the new role, then opens the current screen again. */
  async function switchRole(value: unknown) {
    const next = PATTERN_ROLES.find((item) => item.value === value)?.value;
    if (!next || next === role || !(await leave())) return;
    roles.set(next);
    service.reset();
    await service.loadAllPermissions();
    reopen();
  }

  return (
    <div className="sd-pattern-toolbar" role="toolbar" aria-label="Thanh công cụ mẫu">
      <SdHref className="sd-pattern-toolbar__home" url={href([])}>
        Pattern
      </SdHref>
      <Group label="Vai trò">
        <SdSegmentedComponent
          size="sm"
          ariaLabel="Vai trò"
          autoId="pattern-role"
          items={PATTERN_ROLES}
          model={role}
          onSdChange={(value) => void switchRole(value)}
        />
      </Group>
      {mock && <MockApi mock={mock} />}
      <span className="sd-pattern-toolbar__spacer" />
      <SdButton
        size="sm"
        type="outline"
        prefixIcon="code"
        title="Xem source"
        autoId="pattern-source"
        onClick={() => openSource()}
      />
    </div>
  );
}
