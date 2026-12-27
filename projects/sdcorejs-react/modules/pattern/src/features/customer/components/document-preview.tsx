import { useMemo, useState } from 'react';
import { SdModal } from '../../../../../../components/modal/index.js';
import { SdPreviewPdf } from '../../../../../../components/preview/index.js';
import type { CustomerDocumentDto } from '../services/customer.model.js';

const PDF_DATA = 'data:application/pdf;base64,';

/** The mock API sends the bytes in the address. The viewer takes them without a request. */
const pdfSource = (url: string) =>
  url.startsWith(PDF_DATA)
    ? Uint8Array.from(atob(url.slice(PDF_DATA.length)), (char) => char.charCodeAt(0))
    : url;

/** Shows a document in a dialog. Render it to open it and take it away in `onClosed`. */
export function DocumentPreview({
  document,
  onClosed,
}: {
  document: CustomerDocumentDto;
  onClosed: () => void;
}) {
  const [open, setOpen] = useState(true);
  const source = useMemo(() => pdfSource(document.previewUrl), [document]);
  return (
    <SdModal
      open={open}
      onOpenChange={setOpen}
      title={document.name}
      width="lg"
      height="80vh"
      enableBackdropClose
      onClosed={onClosed}
    >
      <SdPreviewPdf source={source} title={document.name} />
    </SdModal>
  );
}
