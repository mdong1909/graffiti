import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { ScrollIcon } from "@phosphor-icons/react";

import { DocumentCertificateDownloadButton } from "./document-certificate-download-button";
import { DocumentLogsTable } from "./document-logs-table";
import type { TDocumentPageEnvelope } from "./records";

type DocumentLogsDialogProps = {
  envelope: TDocumentPageEnvelope;
  userId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Everything that happened to a request, with where it came from, and its certificate once it's signed. */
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
    title="Audit logs"
    description={`Document ID ${envelope.id}`}
    size="xl"
    footer={
      <DocumentCertificateDownloadButton
        envelopeId={envelope.id}
        documentStatus={envelope.status}
      />
    }
  >
    <FormSection>
      <DocumentLogsTable envelopeId={envelope.id} userId={userId} />
    </FormSection>
  </Dialog>
);
