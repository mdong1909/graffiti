import { downloadFile } from "@graffiti/client/download-file.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { Stack } from "@mantine/core";
import { DownloadSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { useCurrentTeam } from "~/client/team/team-provider";

import { fetchEnvelopePdf } from "./envelope-files";
import { usePendingAction } from "./use-pending-action";

import classes from "./download-button.module.css";

export type DocumentAuditLogDownloadButtonProps = {
  className?: string;
  envelopeId: string;
};

export const DocumentAuditLogDownloadButton = ({
  className,
  envelopeId,
}: DocumentAuditLogDownloadButtonProps) => {
  const team = useCurrentTeam();

  const [downloadError, setDownloadError] = useState<string | null>(null);

  const [onDownloadAuditLogsClick, isPending] = usePendingAction(async () => {
    setDownloadError(null);

    try {
      const { blob, filename } = await fetchEnvelopePdf({
        teamId: team.id,
        envelopeId,
        kind: "audit-log",
      });

      downloadFile({
        data: blob,
        filename,
      });
    } catch (error) {
      logger.error(error);

      setDownloadError("Sorry, we were unable to download the audit logs. Please try again later.");
    }
  });

  return (
    <Stack gap={6} className={cn(classes.root, className)}>
      <Button
        className={classes.button}
        loading={isPending}
        onClick={() => void onDownloadAuditLogsClick()}
      >
        {!isPending && <DownloadSimpleIcon size={16} className={classes.icon} />}
        Download Audit Logs
      </Button>

      <ControlNote>{downloadError}</ControlNote>
    </Stack>
  );
};
