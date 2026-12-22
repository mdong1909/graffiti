import { DocumentCertificateQRView } from "~/tools/esignature/documents/document-certificate-qr-view";

import type { Props } from "./index.server";

export default function SharePage({ document, token }: Props) {
  if (document && token) {
    return (
      <DocumentCertificateQRView
        envelopeId={document.id}
        title={document.title}
        documentTeamUrl={document.documentTeamUrl}
        envelopeItems={document.envelopeItems}
        recipientCount={document.recipientCount}
        completedDate={document.completedAt ?? undefined}
        token={token}
      />
    );
  }

  return <div></div>;
}
