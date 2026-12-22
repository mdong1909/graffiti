import type { DocumentStatus } from '@graffiti/db/enums';
import { downloadFile } from '@graffiti/lib/client-only/download-file';
import { isDocumentCompleted } from '@graffiti/lib/utils/document';
import { logger } from '@graffiti/lib/utils/logger';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { DownloadSimpleIcon } from '@phosphor-icons/react';

import { fetchEnvelopePdf } from '~/client/envelope/envelope-files';
import { usePendingAction } from '~/client/envelope/use-pending-action';
import { useCurrentTeam } from '~/providers/team';

import classes from './download-button.module.css';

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
  const { toast } = useToast();
  const team = useCurrentTeam();

  const [onDownloadCertificatesClick, isPending] = usePendingAction(async () => {
    try {
      const { blob, filename } = await fetchEnvelopePdf({
        teamId: team.id,
        envelopeId,
        kind: 'certificate',
      });

      downloadFile({
        data: blob,
        filename,
      });
    } catch (error) {
      logger.error(error);

      toast({
        title: 'Something went wrong',
        description: 'Sorry, we were unable to download the certificate. Please try again later.',
        variant: 'destructive',
      });
    }
  });

  return (
    <Button
      className={cn(classes.button, className)}
      loading={isPending}
      variant="outline"
      disabled={!isDocumentCompleted(documentStatus)}
      onClick={() => void onDownloadCertificatesClick()}
    >
      {!isPending && <DownloadSimpleIcon size={16} className={classes.icon} />}
      Download Certificate
    </Button>
  );
};
