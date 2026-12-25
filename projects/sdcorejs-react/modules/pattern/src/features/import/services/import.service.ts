// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/features/import), MIT.
import { BaseApiService } from '../../../services/base-api.service.js';
import type {
  ImportCommitRes,
  ImportDuplicatePolicy,
  ImportField,
  ImportPreviewRowDto,
} from './import.model.js';

export type ImportRowReq = Readonly<Record<ImportField, string>>;

/** Imports products together. The API sorts the rows first, then writes them the way the user chose for duplicates. */
export class ImportService extends BaseApiService {
  preview(rows: readonly ImportRowReq[]): Promise<{ rows: ImportPreviewRowDto[] }> {
    return this.api.post(this.apiUrl('products', 'import', 'preview'), { rows });
  }

  commit(rows: readonly ImportRowReq[], duplicates: ImportDuplicatePolicy): Promise<ImportCommitRes> {
    return this.api.post(this.apiUrl('products', 'import'), { rows, duplicates });
  }
}
