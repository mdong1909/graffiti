import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { ScrollIcon } from "@phosphor-icons/react";

import { DocumentAuditLogs } from "./document-audit-logs";
import { DocumentCertificateDownloadButton } from "./document-certificate-download-button";
import type { TDocumentPageEnvelope } from "./records";

type DocumentLogsDialogProps = {
  envelope: TDocumentPageEnvelope;
  userId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Everything that happened to an earlier request, with where it came from, and its certificate once it's signed. */
export const DocumentLogsDialog = ({
  envelope,
  userId,
  open,
  onOpenChange,
}: DocumentLogsDialogProps) => (
  <Dialog
    opened={open}
    onClose={() => onOpenChange(false)}
    icon={ScrollIcon}
    title="Audit Logs"
    description={`Document ID ${envelope.id}`}
    size="lg"
    footer={
      <DocumentCertificateDownloadButton
        estateId={envelope.estateId}
        envelopeId={envelope.id}
        documentStatus={envelope.status}
      />
    }
  >
    <FormSection>
      <DocumentAuditLogs envelopeId={envelope.id} userId={userId} />
    </FormSection>
  </Dialog>
);
