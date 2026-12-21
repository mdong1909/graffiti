import { EnvelopeType } from '@graffiti/db/enums';
import { useLimits } from '@graffiti/ee/server-only/limits/provider/client';
import { useSession } from '@graffiti/lib/client-only/providers/session';
import { TIME_ZONES } from '@graffiti/lib/constants/time-zones';
import { AppError } from '@graffiti/lib/errors/app-error';
import { formatDocumentsPath, formatTemplatesPath } from '@graffiti/lib/utils/teams';
import { trpc } from '@graffiti/trpc/react';
import type { TCreateEnvelopePayload } from '@graffiti/trpc/server/envelope-router/create-envelope.types';
import { buildDropzoneRejectionDescription } from '@graffiti/ui/lib/handle-dropzone-rejection';
import { cn } from '@graffiti/ui/lib/utils';
import { DocumentUploadButton } from '@graffiti/ui/primitives/document-upload-button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@graffiti/ui/primitives/tooltip';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useRouter } from '@void/react';
import { useMemo, useState } from 'react';
import { ErrorCode as DropzoneErrorCode } from 'react-dropzone';
import type { FileRejection } from 'react-dropzone';
import { toHref } from '~/client/href';

import { logger } from '@graffiti/lib/utils/logger';
import { useCurrentTeam } from '~/providers/team';
import { getUploadErrorMessage } from '~/utils/toast-error-messages';

export type EnvelopeUploadButtonProps = {
  className?: string;
  type: EnvelopeType;
};

/**
 * Upload an envelope
 */
export const EnvelopeUploadButton = ({ className, type }: EnvelopeUploadButtonProps) => {
  const { toast } = useToast();
  const { user } = useSession();
  const team = useCurrentTeam();

  const router = useRouter();

  const userTimezone = TIME_ZONES.find((timezone) => timezone === Intl.DateTimeFormat().resolvedOptions().timeZone);

  const { quota, remaining, refreshLimits, maximumEnvelopeItemCount } = useLimits();

  const [isLoading, setIsLoading] = useState(false);

  const { mutateAsync: createEnvelope } = trpc.envelope.create.useMutation();

  const disabledMessage = useMemo(() => {
    if (remaining.documents === 0) {
      return 'You have reached your document limit.';
    }

    if (!user.emailVerified) {
      return 'Verify your email to upload documents.';
    }
  }, [remaining.documents, user.emailVerified, team]);

  const onFileDrop = async (files: Array<File>) => {
    try {
      setIsLoading(true);

      const payload = {
        type,
        title: files[0].name,
        meta: {
          timezone: userTimezone,
        },
      } satisfies TCreateEnvelopePayload;

      const formData = new FormData();

      formData.append('payload', JSON.stringify(payload));

      for (const file of files) {
        formData.append('files', file);
      }

      const { id } = await createEnvelope(formData).catch((error: unknown) => {
        logger.error(error);

        throw error;
      });

      void refreshLimits();

      const pathPrefix = type === EnvelopeType.DOCUMENT ? formatDocumentsPath(team.url) : formatTemplatesPath(team.url);

      const aiQueryParam = team.preferences.aiFeaturesEnabled ? '?ai=true' : '';

      await router.visit(toHref(`${pathPrefix}/${id}/edit${aiQueryParam}`));

      toast({
        title: type === EnvelopeType.DOCUMENT ? 'Document uploaded' : 'Template uploaded',
        description:
          type === EnvelopeType.DOCUMENT
            ? 'Your document has been uploaded successfully.'
            : 'Your template has been uploaded successfully.',
        duration: 5000,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);

      logger.error(error_);

      const errorMessage = getUploadErrorMessage(error.code);

      toast({
        title: errorMessage.title,
        description: errorMessage.description,
        variant: 'destructive',
        duration: 7500,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const onFileDropRejected = (fileRejections: Array<FileRejection>) => {
    const maxItemsReached = fileRejections.some((fileRejection) =>
      fileRejection.errors.some((error) => error.code === DropzoneErrorCode.TooManyFiles),
    );

    if (maxItemsReached) {
      toast({
        title:
          maximumEnvelopeItemCount === 1
            ? `You cannot upload more than ${maximumEnvelopeItemCount} item per envelope.`
            : `You cannot upload more than ${maximumEnvelopeItemCount} items per envelope.`,
        duration: 5000,
        variant: 'destructive',
      });

      return;
    }

    toast({
      title: 'Upload failed',
      description: buildDropzoneRejectionDescription(fileRejections),
      duration: 5000,
      variant: 'destructive',
    });
  };

  return (
    <div className={cn('relative', className)}>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <DocumentUploadButton
                loading={isLoading}
                disabled={remaining.documents === 0 || !user.emailVerified}
                disabledMessage={disabledMessage}
                onDrop={onFileDrop}
                onDropRejected={onFileDropRejected}
                type={type}
                maxFiles={maximumEnvelopeItemCount}
              />
            </div>
          </TooltipTrigger>

          {type === EnvelopeType.DOCUMENT && remaining.documents > 0 && Number.isFinite(remaining.documents) && (
            <TooltipContent>
              <p className="text-sm">
                {remaining.documents} of {quota.documents} documents remaining this month.
              </p>
            </TooltipContent>
          )}
        </Tooltip>
      </TooltipProvider>
    </div>
  );
};
