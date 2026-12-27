// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/partner), MIT.
import { BaseApiService } from '../../../services/base-api.service.js';
import type { PartnerDto, PartnerSaveReq } from './partner.model.js';

export class PartnerService extends BaseApiService {
  /** Whether nobody uses this code yet. Asked when the step of the code is left. The API checks again while it saves. */
  checkCode(code: string): Promise<{ available: boolean }> {
    return this.read<{ available: boolean }>(this.apiUrl('partners', 'check-code'), { params: { code } });
  }

  create(req: PartnerSaveReq): Promise<PartnerDto> {
    return this.api.post<PartnerDto>(this.apiUrl('partners'), req);
  }
}
