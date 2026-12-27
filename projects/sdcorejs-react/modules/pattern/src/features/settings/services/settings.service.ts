// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/settings), MIT.
import { BaseApiService } from '../../../services/base-api.service.js';
import type { SettingsDto, SettingsSaveReq } from './settings.model.js';

export class SettingsService extends BaseApiService {
  detail(option?: { signal?: AbortSignal; timeout?: number }): Promise<SettingsDto> {
    return this.read<SettingsDto>(this.apiUrl('settings'), option);
  }

  update(req: SettingsSaveReq): Promise<SettingsDto> {
    return this.api.put<SettingsDto>(this.apiUrl('settings'), req);
  }
}
