import { DocumentSigningRejectDialog } from "./document-signing-reject-dialog";
import { useRequiredEnvelopeSigningContext } from "./envelope-signing-provider";

type EnvelopeSignerRejectDialogProps = {
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export const EnvelopeSignerRejectDialog = (props: EnvelopeSignerRejectDialogProps) => {
  const { envelope, recipient } = useRequiredEnvelopeSigningContext();

  if (!envelope.documentMeta.allowDocumentRejection) {
    return null;
  }

  return (
    <DocumentSigningRejectDialog envelopeId={envelope.id} token={recipient.token} {...props} />
  );
};
