import type { DocumentStatus } from '@graffiti/db/enums';
import { downloadFile } from '@graffiti/lib/client-only/download-file';
import { base64 } from '@graffiti/lib/universal/base64';
import { isDocumentCompleted } from '@graffiti/lib/utils/document';
import { logger } from '@graffiti/lib/utils/logger';
import { trpc } from '@graffiti/trpc/react';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { DownloadIcon } from 'lucide-react';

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
  const { mutateAsync: downloadCertificate, isPending } = trpc.document.downloadCertificate.useMutation();

  const onDownloadCertificatesClick = async () => {
    try {
      const { data, envelopeTitle } = await downloadCertificate({ envelopeId });

      const buffer = new Uint8Array(base64.decode(data));
      const blob = new Blob([buffer], { type: 'application/pdf' });

      downloadFile({
        data: blob,
        filename: `${envelopeTitle} - Certificate.pdf`,
      });
    } catch (error) {
      logger.error(error);

      toast({
        title: 'Something went wrong',
        description: 'Sorry, we were unable to download the certificate. Please try again later.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Button
      className={cn('w-full sm:w-auto', className)}
      loading={isPending}
      variant="outline"
      disabled={!isDocumentCompleted(documentStatus)}
      onClick={() => void onDownloadCertificatesClick()}
    >
      {!isPending && <DownloadIcon className="mr-1.5 h-4 w-4" />}
      Download Certificate
    </Button>
  );
};
