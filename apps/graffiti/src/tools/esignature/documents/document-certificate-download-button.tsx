import type { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Stack } from "@mantine/core";
import { DownloadSimpleIcon } from "@phosphor-icons/react";

import { useCertificateDownload } from "./use-certificate-download";

export type DocumentCertificateDownloadButtonProps = {
  envelopeId: string;
  estateId: number;
  documentStatus: DocumentStatus;
};

export const DocumentCertificateDownloadButton = ({
  envelopeId,
  estateId,
  documentStatus,
}: DocumentCertificateDownloadButtonProps) => {
  const { download, isPending, error } = useCertificateDownload({ envelopeId, estateId });

  if (!isDocumentCompleted(documentStatus)) {
    return null;
  }

  return (
    <Stack gap={6}>
      <LoadingButton
        size="xs"
        loading={isPending}
        loadingLabel="Downloading…"
        variant="default"
        leftSection={<DownloadSimpleIcon size={14} />}
        onClick={() => void download()}
      >
        Audit certificate
      </LoadingButton>

      <ControlNote>{error}</ControlNote>
    </Stack>
  );
};
