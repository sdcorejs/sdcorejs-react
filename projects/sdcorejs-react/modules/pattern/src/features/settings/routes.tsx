// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/settings), MIT.
import { lazy } from 'react';
import { useApiService } from '../../core/pattern-runtime.js';
import { PatternRecord, RECORD_TIMEOUT } from '../../core/routing/pattern-record.js';
import type { PatternRoute } from '../../core/routing/pattern-route.js';
import { SettingsService } from './services/settings.service.js';

const UpdatePage = lazy(() => import('./pages/update.page.js'));

function SettingsRecord() {
  const service = useApiService(SettingsService);
  return (
    <PatternRecord
      recordKey="settings"
      load={(signal) => service.detail({ signal, timeout: RECORD_TIMEOUT })}
    >
      {(settings) => <UpdatePage settings={settings} />}
    </PatternRecord>
  );
}

/** One record: the address opens the page that updates it. */
export const routes: readonly PatternRoute[] = [
  { path: '', permission: 'PATTERN_SETTINGS_R_DETAIL', render: () => <SettingsRecord /> },
];
