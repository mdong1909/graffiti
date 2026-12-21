import { DocumentStatus, RecipientRole, SigningStatus } from '@graffiti/db/enums';
import { RECIPIENT_ROLES_DESCRIPTION } from '@graffiti/lib/constants/recipient-roles';
import { isDocumentCompleted } from '@graffiti/lib/utils/document';
import { formatDate } from '@graffiti/lib/utils/format-date';
import { formatSigningLink, isRecipientExpired } from '@graffiti/lib/utils/recipients';
import { CopyTextButton } from '@graffiti/ui/components/common/copy-text-button';
import { SignatureIcon } from '@graffiti/ui/icons/signature';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
import { Badge } from '@graffiti/ui/primitives/badge';
import { PopoverHover } from '@graffiti/ui/primitives/popover';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@graffiti/ui/primitives/tooltip';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { TooltipArrow } from '@radix-ui/react-tooltip';
import { Link } from '@void/react';
import {
  AlertTriangle,
  CheckIcon,
  Clock,
  Clock8Icon,
  MailIcon,
  MailOpenIcon,
  PenIcon,
  PlusIcon,
  UserIcon,
} from 'lucide-react';
import { DateTime } from 'luxon';
import { useEffect, useState } from 'react';
import { match } from 'ts-pattern';
import type { TDocumentPageEnvelope } from '~/client/envelope/records';
import { toHref } from '~/client/href';
import { useSearchParams } from '../../../../src/client/use-search-params';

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
    <section className="flex flex-col rounded-xl border border-border bg-widget dark:bg-background">
      <div className="flex flex-row items-center justify-between px-4 py-3">
        <h1 className="font-medium text-foreground">Recipients</h1>

        {!isDocumentCompleted(envelope.status) && (
          <Link
            href={toHref(`${documentRootPath}/${envelope.id}/edit?step=signers`)}
            title="Modify recipients"
            className="flex flex-row items-center justify-between"
          >
            {recipients.length === 0 ? <PlusIcon className="ml-2 h-4 w-4" /> : <PenIcon className="ml-2 h-3 w-3" />}
          </Link>
        )}
      </div>

      <ul className="divide-y border-t text-muted-foreground">
        {recipients.length === 0 && (
          <li className="flex flex-col items-center justify-center py-6 text-sm">No recipients</li>
        )}

        {recipients.map((recipient, i) => (
          <li key={recipient.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
            <AvatarWithText
              avatarFallback={recipient.email.slice(0, 1).toUpperCase()}
              primaryText={<p className="text-muted-foreground text-sm">{recipient.email}</p>}
              secondaryText={
                <p className="text-muted-foreground/70 text-xs">
                  {RECIPIENT_ROLES_DESCRIPTION[recipient.role].roleName}
                </p>
              }
            />

            <div className="flex flex-row items-center">
              {envelope.status !== DocumentStatus.DRAFT && recipient.signingStatus === SigningStatus.SIGNED && (
                <Badge variant="default">
                  {match(recipient.role)
                    .with(RecipientRole.APPROVER, () => (
                      <>
                        <CheckIcon className="mr-1 h-3 w-3" />
                        Approved
                      </>
                    ))
                    .with(RecipientRole.CC, () =>
                      envelope.status === DocumentStatus.COMPLETED ? (
                        <>
                          <MailIcon className="mr-1 h-3 w-3" />
                          Sent
                        </>
                      ) : (
                        <>
                          <CheckIcon className="mr-1 h-3 w-3" />
                          Ready
                        </>
                      ),
                    )

                    .with(RecipientRole.SIGNER, () => (
                      <>
                        <SignatureIcon className="mr-1 h-3 w-3" />
                        Signed
                      </>
                    ))
                    .with(RecipientRole.VIEWER, () => (
                      <>
                        <MailOpenIcon className="mr-1 h-3 w-3" />
                        Viewed
                      </>
                    ))
                    .with(RecipientRole.ASSISTANT, () => (
                      <>
                        <UserIcon className="mr-1 h-3 w-3" />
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
                    <Clock8Icon className="mr-1 h-3 w-3" />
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
                        <Clock className="mr-1 h-3 w-3" />
                        Pending
                      </Badge>
                    }
                  >
                    <p className="text-muted-foreground text-xs">
                      Expires {recipient.expiresAt ? formatDate(recipient.expiresAt, DateTime.DATETIME_MED) : 'N/A'}
                    </p>
                  </PopoverHover>
                ) : (
                  <Badge variant="secondary">
                    <Clock className="mr-1 h-3 w-3" />
                    Pending
                  </Badge>
                ))}

              {envelope.status !== DocumentStatus.DRAFT && recipient.signingStatus === SigningStatus.REJECTED && (
                <PopoverHover
                  trigger={
                    <Badge variant="destructive">
                      <AlertTriangle className="mr-1 h-3 w-3" />
                      Rejected
                    </Badge>
                  }
                >
                  <p className="text-sm">Reason for rejection:</p>

                  <p className="mt-1 text-muted-foreground text-sm">{recipient.rejectionReason}</p>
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
                          className={shouldHighlightCopyButtons ? 'animate-pulse' : ''}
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
                      <TooltipContent sideOffset={2}>
                        Copy Signing Links
                        <TooltipArrow className="fill-background" />
                      </TooltipContent>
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
