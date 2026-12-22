import { downloadFile } from "@graffiti/client/download-file.ts";
import type { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { Stack } from "@mantine/core";
import { DownloadSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { fetchEnvelopePdf } from "~/client/envelope/envelope-files";
import { usePendingAction } from "~/client/envelope/use-pending-action";
import { useCurrentTeam } from "~/providers/team";

import classes from "./download-button.module.css";

export type DocumentCertificateDownloadButtonProps = {
  className?: string;
  envelopeId: string;
  documentStatus: DocumentStatus;
};

export const DocumentCertificateDownloadButton = ({
  className,
  envelopeId,
  documentStatus,
}: DocumentCertificateDownloadButtonProps) => {
  const team = useCurrentTeam();

  const [downloadError, setDownloadError] = useState<string | null>(null);

  const [onDownloadCertificatesClick, isPending] = usePendingAction(async () => {
    setDownloadError(null);

    try {
      const { blob, filename } = await fetchEnvelopePdf({
        teamId: team.id,
        envelopeId,
        kind: "certificate",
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

  return (
    <Stack gap={6} className={cn(classes.root, className)}>
      <Button
        className={classes.button}
        loading={isPending}
        variant="outline"
        disabled={!isDocumentCompleted(documentStatus)}
        onClick={() => void onDownloadCertificatesClick()}
      >
        {!isPending && <DownloadSimpleIcon size={16} className={classes.icon} />}
        Download Certificate
      </Button>

      <ControlNote>{downloadError}</ControlNote>
    </Stack>
  );
};
