import { DocumentStatus, RecipientRole, SigningStatus } from '@graffiti/db/enums';
import { RECIPIENT_ROLES_DESCRIPTION } from '@graffiti/lib/constants/recipient-roles';
import { isDocumentCompleted } from '@graffiti/lib/utils/document';
import { formatDate } from '@graffiti/lib/utils/format-date';
import { formatSigningLink, isRecipientExpired } from '@graffiti/lib/utils/recipients';
import { CopyTextButton } from '@graffiti/ui/components/common/copy-text-button';
import { Avatar, AvatarFallback } from '@graffiti/ui/primitives/avatar';
import { Badge } from '@graffiti/ui/primitives/badge';
import { EmptyNote } from '@graffiti/ui/primitives/empty-note';
import { PopoverHover } from '@graffiti/ui/primitives/popover';
import { ListRow, RowList } from '@graffiti/ui/primitives/row-list';
import { Section } from '@graffiti/ui/primitives/section';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@graffiti/ui/primitives/tooltip';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { ActionIcon } from '@mantine/core';
import {
  CheckIcon,
  ClockIcon,
  EnvelopeIcon,
  EnvelopeOpenIcon,
  PencilSimpleIcon,
  PlusIcon,
  SignatureIcon,
  UserIcon,
  UsersIcon,
  WarningIcon,
} from '@phosphor-icons/react';
import { Link } from '@void/react';
import { DateTime } from 'luxon';
import { useEffect, useState } from 'react';
import { match } from 'ts-pattern';
import type { TDocumentPageEnvelope } from '~/client/envelope/records';
import { toHref } from '~/client/href';
import { useSearchParams } from '../../../../src/client/use-search-params';

import classes from './document-page-view-recipients.module.css';

export type DocumentPageViewRecipientsProps = {
  envelope: TDocumentPageEnvelope;
  documentRootPath: string;
};

export const DocumentPageViewRecipients = ({ envelope, documentRootPath }: DocumentPageViewRecipientsProps) => {
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const recipients = envelope.recipients;
  const [shouldHighlightCopyButtons, setShouldHighlightCopyButtons] = useState(false);

  // Check for action=view-tokens query parameter and set highlighting state
  useEffect(() => {
    const hasViewTokensAction = searchParams.get('action') === 'copy-links';

    if (hasViewTokensAction) {
      setShouldHighlightCopyButtons(true);

      // Remove the query parameter immediately
      const params = new URLSearchParams(searchParams);
      params.delete('action');
      void setSearchParams(params);
    }
  }, [searchParams, setSearchParams]);

  return (
    <Section
      title="Recipients"
      action={
        !isDocumentCompleted(envelope.status) && (
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label="Modify recipients"
            title="Modify recipients"
            renderRoot={(props) => (
              <Link href={toHref(`${documentRootPath}/${envelope.id}/edit?step=signers`)} {...props} />
            )}
          >
            {recipients.length === 0 ? <PlusIcon size={16} /> : <PencilSimpleIcon size={16} />}
          </ActionIcon>
        )
      }
    >
      {recipients.length === 0 ? (
        <EmptyNote icon={UsersIcon} bordered>
          No recipients
        </EmptyNote>
      ) : (
        <RowList bordered>
          {recipients.map((recipient, i) => (
            <ListRow
              key={recipient.id}
              mark={
                <Avatar size={28}>
                  <AvatarFallback>{recipient.email.slice(0, 1).toUpperCase()}</AvatarFallback>
                </Avatar>
              }
              title={recipient.email}
              summary={RECIPIENT_ROLES_DESCRIPTION[recipient.role].roleName}
              status={<RecipientStatusBadge envelopeStatus={envelope.status} recipient={recipient} />}
              end={
                envelope.status === DocumentStatus.PENDING &&
                recipient.signingStatus === SigningStatus.NOT_SIGNED &&
                recipient.role !== RecipientRole.CC &&
                !isRecipientExpired(recipient) ? (
                  <TooltipProvider>
                    <Tooltip open={shouldHighlightCopyButtons && i === 0}>
                      <TooltipTrigger asChild>
                        <div
                          className={classes.copy}
                          data-highlight={shouldHighlightCopyButtons || undefined}
                          onClick={() => setShouldHighlightCopyButtons(false)}
                        >
                          <CopyTextButton
                            value={formatSigningLink(recipient.token)}
                            onCopySuccess={() => {
                              toast({
                                title: 'Copied to clipboard',
                                description: 'The signing link has been copied to your clipboard.',
                              });
                              setShouldHighlightCopyButtons(false);
                            }}
                          />
                        </div>
                      </TooltipTrigger>
                      <TooltipContent sideOffset={2}>Copy Signing Links</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                ) : undefined
              }
            />
          ))}
        </RowList>
      )}
    </Section>
  );
};

type RecipientStatusBadgeProps = {
  envelopeStatus: TDocumentPageEnvelope['status'];
  recipient: TDocumentPageEnvelope['recipients'][number];
};

const RecipientStatusBadge = ({ envelopeStatus, recipient }: RecipientStatusBadgeProps) => {
  if (envelopeStatus === DocumentStatus.DRAFT) {
    return null;
  }

  if (recipient.signingStatus === SigningStatus.SIGNED) {
    const { icon: SignedIcon, label } = match(recipient.role)
      .with(RecipientRole.APPROVER, () => ({ icon: CheckIcon, label: 'Approved' }))
      .with(RecipientRole.CC, () =>
        envelopeStatus === DocumentStatus.COMPLETED
          ? { icon: EnvelopeIcon, label: 'Sent' }
          : { icon: CheckIcon, label: 'Ready' },
      )
      .with(RecipientRole.SIGNER, () => ({ icon: SignatureIcon, label: 'Signed' }))
      .with(RecipientRole.VIEWER, () => ({ icon: EnvelopeOpenIcon, label: 'Viewed' }))
      .with(RecipientRole.ASSISTANT, () => ({ icon: UserIcon, label: 'Assisted' }))
      .exhaustive();

    return (
      <Badge variant="default" leftSection={<SignedIcon size={12} weight="bold" />}>
        {label}
      </Badge>
    );
  }

  if (recipient.signingStatus === SigningStatus.REJECTED) {
    return (
      <PopoverHover
        trigger={
          <Badge variant="destructive" leftSection={<WarningIcon size={12} weight="bold" />}>
            Rejected
          </Badge>
        }
      >
        <p className={classes.rejectionTitle}>Reason for rejection:</p>

        <p className={classes.rejectionReason}>{recipient.rejectionReason}</p>
      </PopoverHover>
    );
  }

  if (isRecipientExpired(recipient)) {
    return (
      <Badge variant="destructive" leftSection={<ClockIcon size={12} weight="bold" />}>
        Expired
      </Badge>
    );
  }

  const pending = (
    <Badge variant="secondary" leftSection={<ClockIcon size={12} weight="bold" />}>
      Pending
    </Badge>
  );

  if (!recipient.expiresAt) {
    return pending;
  }

  return (
    <PopoverHover trigger={pending}>
      <p className={classes.expires}>Expires {formatDate(recipient.expiresAt, DateTime.DATETIME_MED)}</p>
    </PopoverHover>
  );
};
