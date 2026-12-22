import { DocumentStatus, RecipientRole, SigningStatus } from '@graffiti/db/enums';
import { RECIPIENT_ROLES_DESCRIPTION } from '@graffiti/lib/constants/recipient-roles';
import { isDocumentCompleted } from '@graffiti/lib/utils/document';
import { formatDate } from '@graffiti/lib/utils/format-date';
import { formatSigningLink, isRecipientExpired } from '@graffiti/lib/utils/recipients';
import { CopyTextButton } from '@graffiti/ui/components/common/copy-text-button';
import { cn } from '@graffiti/ui/lib/utils';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
import { Badge } from '@graffiti/ui/primitives/badge';
import { PopoverHover } from '@graffiti/ui/primitives/popover';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@graffiti/ui/primitives/tooltip';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import {
  CheckIcon,
  ClockIcon,
  EnvelopeIcon,
  EnvelopeOpenIcon,
  PenIcon,
  PlusIcon,
  SignatureIcon,
  UserIcon,
  WarningIcon,
} from '@phosphor-icons/react';
import { Link } from '@void/react';
import { DateTime } from 'luxon';
import { useEffect, useState } from 'react';
import { match } from 'ts-pattern';
import type { TDocumentPageEnvelope } from '~/client/envelope/records';
import { toHref } from '~/client/href';
import { useSearchParams } from '../../../../src/client/use-search-params';

import cardClasses from './document-page-view-card.module.css';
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
    <section className={cardClasses.card}>
      <div className={cardClasses.header}>
        <h1 className={cardClasses.title}>Recipients</h1>

        {!isDocumentCompleted(envelope.status) && (
          <Link
            href={toHref(`${documentRootPath}/${envelope.id}/edit?step=signers`)}
            title="Modify recipients"
            className={classes.editLink}
          >
            {recipients.length === 0 ? <PlusIcon size={16} /> : <PenIcon size={12} weight="bold" />}
          </Link>
        )}
      </div>

      <ul className={cn(cardClasses.list, classes.list)}>
        {recipients.length === 0 && <li className={classes.empty}>No recipients</li>}

        {recipients.map((recipient, i) => (
          <li key={recipient.id} className={cardClasses.row}>
            <AvatarWithText
              avatarFallback={recipient.email.slice(0, 1).toUpperCase()}
              primaryText={<p className={classes.email}>{recipient.email}</p>}
              secondaryText={<p className={classes.role}>{RECIPIENT_ROLES_DESCRIPTION[recipient.role].roleName}</p>}
            />

            <div className={classes.status}>
              {envelope.status !== DocumentStatus.DRAFT && recipient.signingStatus === SigningStatus.SIGNED && (
                <Badge variant="default">
                  {match(recipient.role)
                    .with(RecipientRole.APPROVER, () => (
                      <>
                        <CheckIcon size={12} weight="bold" className={classes.badgeIcon} />
                        Approved
                      </>
                    ))
                    .with(RecipientRole.CC, () =>
                      envelope.status === DocumentStatus.COMPLETED ? (
                        <>
                          <EnvelopeIcon size={12} weight="bold" className={classes.badgeIcon} />
                          Sent
                        </>
                      ) : (
                        <>
                          <CheckIcon size={12} weight="bold" className={classes.badgeIcon} />
                          Ready
                        </>
                      ),
                    )

                    .with(RecipientRole.SIGNER, () => (
                      <>
                        <SignatureIcon size={12} weight="bold" className={classes.badgeIcon} />
                        Signed
                      </>
                    ))
                    .with(RecipientRole.VIEWER, () => (
                      <>
                        <EnvelopeOpenIcon size={12} weight="bold" className={classes.badgeIcon} />
                        Viewed
                      </>
                    ))
                    .with(RecipientRole.ASSISTANT, () => (
                      <>
                        <UserIcon size={12} weight="bold" className={classes.badgeIcon} />
                        Assisted
                      </>
                    ))
                    .exhaustive()}
                </Badge>
              )}

              {envelope.status !== DocumentStatus.DRAFT &&
                recipient.signingStatus === SigningStatus.NOT_SIGNED &&
                isRecipientExpired(recipient) && (
                  <Badge variant="destructive">
                    <ClockIcon size={12} weight="bold" className={classes.badgeIcon} />
                    Expired
                  </Badge>
                )}

              {envelope.status !== DocumentStatus.DRAFT &&
                recipient.signingStatus === SigningStatus.NOT_SIGNED &&
                !isRecipientExpired(recipient) &&
                (recipient.expiresAt ? (
                  <PopoverHover
                    trigger={
                      <Badge variant="secondary">
                        <ClockIcon size={12} weight="bold" className={classes.badgeIcon} />
                        Pending
                      </Badge>
                    }
                  >
                    <p className={classes.expires}>
                      Expires {recipient.expiresAt ? formatDate(recipient.expiresAt, DateTime.DATETIME_MED) : 'N/A'}
                    </p>
                  </PopoverHover>
                ) : (
                  <Badge variant="secondary">
                    <ClockIcon size={12} weight="bold" className={classes.badgeIcon} />
                    Pending
                  </Badge>
                ))}

              {envelope.status !== DocumentStatus.DRAFT && recipient.signingStatus === SigningStatus.REJECTED && (
                <PopoverHover
                  trigger={
                    <Badge variant="destructive">
                      <WarningIcon size={12} weight="bold" className={classes.badgeIcon} />
                      Rejected
                    </Badge>
                  }
                >
                  <p className={classes.rejectionTitle}>Reason for rejection:</p>

                  <p className={classes.rejectionReason}>{recipient.rejectionReason}</p>
                </PopoverHover>
              )}

              {envelope.status === DocumentStatus.PENDING &&
                recipient.signingStatus === SigningStatus.NOT_SIGNED &&
                recipient.role !== RecipientRole.CC &&
                !isRecipientExpired(recipient) && (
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
                )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};
