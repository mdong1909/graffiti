import { downloadFile } from '@graffiti/lib/client-only/download-file';
import { logger } from '@graffiti/lib/utils/logger';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { DownloadSimpleIcon } from '@phosphor-icons/react';

import { fetchEnvelopePdf } from '~/client/envelope/envelope-files';
import { usePendingAction } from '~/client/envelope/use-pending-action';
import { useCurrentTeam } from '~/providers/team';

import classes from './download-button.module.css';

export type DocumentAuditLogDownloadButtonProps = {
  className?: string;
  envelopeId: string;
};

export const DocumentAuditLogDownloadButton = ({ className, envelopeId }: DocumentAuditLogDownloadButtonProps) => {
  const { toast } = useToast();
  const team = useCurrentTeam();

  const [onDownloadAuditLogsClick, isPending] = usePendingAction(async () => {
    try {
      const { blob, filename } = await fetchEnvelopePdf({
        teamId: team.id,
        envelopeId,
        kind: 'audit-log',
      });

      downloadFile({
        data: blob,
        filename,
      });
    } catch (error) {
      logger.error(error);

      toast({
        title: 'Something went wrong',
        description: 'Sorry, we were unable to download the audit logs. Please try again later.',
        variant: 'destructive',
      });
    }
  });

  return (
    <Button
      className={cn(classes.button, className)}
      loading={isPending}
      onClick={() => void onDownloadAuditLogsClick()}
    >
      {!isPending && <DownloadSimpleIcon size={16} className={classes.icon} />}
      Download Audit Logs
    </Button>
  );
};
