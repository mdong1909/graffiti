import { downloadFile } from "@graffiti/client/download-file.ts";
import type { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Stack } from "@mantine/core";
import { DownloadSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { useCurrentTeam } from "~/client/team/team-provider";

import { fetchCertificatePdf } from "./envelope-files";
import { usePendingAction } from "./use-pending-action";

export type DocumentCertificateDownloadButtonProps = {
  envelopeId: string;
  documentStatus: DocumentStatus;
};

export const DocumentCertificateDownloadButton = ({
  envelopeId,
  documentStatus,
}: DocumentCertificateDownloadButtonProps) => {
  const team = useCurrentTeam();

  const [downloadError, setDownloadError] = useState<string | null>(null);

  const [onDownloadCertificatesClick, isPending] = usePendingAction(async () => {
    setDownloadError(null);

    try {
      const { blob, filename } = await fetchCertificatePdf({
        teamId: team.id,
        envelopeId,
      });

      downloadFile({
        data: blob,
        filename,
      });
    } catch (error) {
      logger.error(error);

      setDownloadError(
        "Sorry, we were unable to download the certificate. Please try again later.",
      );
    }
  });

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
        onClick={() => void onDownloadCertificatesClick()}
      >
        Download Certificate
      </LoadingButton>

      <ControlNote>{downloadError}</ControlNote>
    </Stack>
  );
};
