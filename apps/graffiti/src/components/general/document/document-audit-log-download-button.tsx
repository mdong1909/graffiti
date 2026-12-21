import { downloadFile } from '@graffiti/lib/client-only/download-file';
import { logger } from '@graffiti/lib/utils/logger';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { DownloadIcon } from 'lucide-react';

import { fetchEnvelopePdf } from '~/client/envelope/envelope-files';
import { usePendingAction } from '~/client/envelope/use-pending-action';
import { useCurrentTeam } from '~/providers/team';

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
      className={cn('w-full sm:w-auto', className)}
      loading={isPending}
      onClick={() => void onDownloadAuditLogsClick()}
    >
      {!isPending && <DownloadIcon className="mr-1.5 h-4 w-4" />}
      Download Audit Logs
    </Button>
  );
};
