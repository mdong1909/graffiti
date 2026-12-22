import { DocumentSigningRejectDialog } from "../document-signing/document-signing-reject-dialog";
import { useRequiredEnvelopeSigningContext } from "../document-signing/envelope-signing-provider";

type EnvelopeSignerRejectDialogProps = {
  trigger: React.ReactNode;
};

export const EnvelopeSignerRejectDialog = ({ trigger }: EnvelopeSignerRejectDialogProps) => {
  const { envelope, recipient } = useRequiredEnvelopeSigningContext();

  if (!envelope.documentMeta.allowDocumentRejection) {
    return null;
  }

  return (
    <DocumentSigningRejectDialog
      envelopeId={envelope.id}
      token={recipient.token}
      trigger={trigger}
    />
  );
};
