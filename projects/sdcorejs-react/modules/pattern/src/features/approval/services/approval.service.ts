// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/approval), MIT.
import { BaseApiService } from '../../../services/base-api.service.js';
import type { ApprovalDecisionReq, ApprovalDto, ApprovalListReq, ApprovalListRes } from './approval.model.js';

export class ApprovalService extends BaseApiService {
  list(req: ApprovalListReq): Promise<ApprovalListRes> {
    return this.read<ApprovalListRes>(this.apiUrl('approvals'), { params: this.buildPagingReq(req) });
  }

  detail(id: string, option?: { signal?: AbortSignal; timeout?: number }): Promise<ApprovalDto> {
    return this.read<ApprovalDto>(this.apiUrl('approvals', id), option);
  }

  approve({ id }: ApprovalDecisionReq): Promise<ApprovalDto> {
    return this.api.post<ApprovalDto>(this.apiUrl('approvals', id, 'approve'), {});
  }

  reject({ id, reason }: ApprovalDecisionReq): Promise<ApprovalDto> {
    return this.api.post<ApprovalDto>(this.apiUrl('approvals', id, 'reject'), { reason });
  }
}
