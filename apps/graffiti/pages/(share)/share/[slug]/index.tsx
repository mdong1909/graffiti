import { DocumentCertificateQRView } from "~/tools/esignature/documents/document-certificate-qr-view";

import type { Props } from "./index.server";

export default function SharePage({ document, token }: Props) {
  return (
    <DocumentCertificateQRView
      envelopeId={document.id}
      title={document.title}
      envelopeItems={document.envelopeItems}
      recipientCount={document.recipientCount}
      completedDate={document.completedAt ?? undefined}
      token={token}
    />
  );
}
