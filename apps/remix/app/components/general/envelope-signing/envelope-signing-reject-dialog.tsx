import { mapSecondaryIdToDocumentId } from '@documenso/lib/utils/envelope';

import { DocumentSigningRejectDialog } from '../document-signing/document-signing-reject-dialog';
import { useRequiredEnvelopeSigningContext } from '../document-signing/envelope-signing-provider';

type EnvelopeSignerRejectDialogProps = {
  trigger: React.ReactNode;
};

export const EnvelopeSignerRejectDialog = ({ trigger }: EnvelopeSignerRejectDialogProps) => {
  const { envelope, recipient } = useRequiredEnvelopeSigningContext();

  if (!envelope.documentMeta.allowDocumentRejection) {
    return null;
  }

  const documentId = mapSecondaryIdToDocumentId(envelope.secondaryId);

  return <DocumentSigningRejectDialog documentId={documentId} token={recipient.token} trigger={trigger} />;
};
