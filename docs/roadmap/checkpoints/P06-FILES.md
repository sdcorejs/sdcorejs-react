# Development checkpoint · P06-FILES

[Execution, evidence and recovery](../../../.sdcorejs/docs/react/2026-12-23-p06-files.md)

**Angular commit ported: `085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144`.** Each ported file says so in its header. To port later Angular changes, diff `085d4788d..HEAD` in the Angular repository over `components/audit-diff`, `components/file-explorer`, `components/import-excel`, `components/preview`, `components/upload-file` and `forms/entity-picker`.

This is batch 2 of the [plan for the remaining port](../../../.sdcorejs/plans/react/2026-12-22-remaining-port.md).

| Component | Guide |
| --- | --- |
| `SdAuditDiff` | [sd-audit-diff.md](../../../projects/sdcorejs-react/components/audit-diff/sd-audit-diff.md) |
| `SdImportExcel` | [sd-import-excel.md](../../../projects/sdcorejs-react/components/import-excel/sd-import-excel.md) |
| `SdPreviewImage`, `SdPreviewVideo`, `SdPreviewPdf` | [sd-preview.md](../../../projects/sdcorejs-react/components/preview/sd-preview.md) |
| `SdUploadFile` | [sd-upload-file.md](../../../projects/sdcorejs-react/components/upload-file/sd-upload-file.md) |
| `SdFileExplorer` | [sd-file-explorer.md](../../../projects/sdcorejs-react/components/file-explorer/sd-file-explorer.md) |
| `SdEntityPicker` | [sd-entity-picker.md](../../../projects/sdcorejs-react/forms/entity-picker/sd-entity-picker.md) |

`pdfjs-dist` 6.5 is a new optional package for `SdPreviewPdf`. An application that shows PDF files installs it and gives the address of its worker.

The batch belongs to 1.0.0, which the owner releases after the whole roadmap is done.

Next action — The owner reviews and merges. Batch 3 (permission, sign-in, layout and tabs) goes on.
