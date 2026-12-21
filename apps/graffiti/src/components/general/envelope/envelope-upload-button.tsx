import { EnvelopeType } from '@graffiti/db/enums';
import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { useSession } from '@graffiti/lib/client-only/providers/session';
import { TIME_ZONES } from '@graffiti/lib/constants/time-zones';
import { AppError } from '@graffiti/lib/errors/app-error';
import type { TCreateEnvelopePayload } from '@graffiti/lib/types/envelope/create-envelope';
import { formatDocumentsPath, formatTemplatesPath } from '@graffiti/lib/utils/teams';
import { buildDropzoneRejectionDescription } from '@graffiti/ui/lib/handle-dropzone-rejection';
import { cn } from '@graffiti/ui/lib/utils';
import { DocumentUploadButton } from '@graffiti/ui/primitives/document-upload-button';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useRouter } from '@void/react';
import { useState } from 'react';
import { ErrorCode as DropzoneErrorCode } from 'react-dropzone';
import type { FileRejection } from 'react-dropzone';
import { uploadEnvelope } from '~/client/envelope/envelope-files';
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

  const { envelopeItemCount: maximumEnvelopeItemCount } = useCurrentOrganisation().organisationClaim;

  const [isLoading, setIsLoading] = useState(false);

  const disabledMessage = user.emailVerified ? undefined : 'Verify your email to upload documents.';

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

      const { id } = await uploadEnvelope({ teamId: team.id, payload, files }).catch((error: unknown) => {
        logger.error(error);

        throw error;
      });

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
      <DocumentUploadButton
        loading={isLoading}
        disabled={!user.emailVerified}
        disabledMessage={disabledMessage}
        onDrop={onFileDrop}
        onDropRejected={onFileDropRejected}
        type={type}
        maxFiles={maximumEnvelopeItemCount}
      />
    </div>
  );
};
