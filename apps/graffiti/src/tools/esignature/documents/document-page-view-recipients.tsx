import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { RECIPIENT_ROLES_DESCRIPTION } from "@graffiti/shared/constants/recipient-roles.ts";
import { DocumentStatus, RecipientRole, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { isEnvelopeEditable } from "@graffiti/shared/utils/envelope.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { formatSigningLink, isRecipientExpired } from "@graffiti/shared/utils/recipients.ts";
import { CopyTextButton } from "@graffiti/ui/components/common/copy-text-button";
import { Avatar, AvatarFallback } from "@graffiti/ui/primitives/avatar";
import { Badge } from "@graffiti/ui/primitives/badge";
import { EmptyNote } from "@graffiti/ui/primitives/empty-note";
import { PopoverHover } from "@graffiti/ui/primitives/popover";
import { ListRow, RowList } from "@graffiti/ui/primitives/row-list";
import { Section } from "@graffiti/ui/primitives/section";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@graffiti/ui/primitives/tooltip";
import { ActionIcon } from "@mantine/core";
import {
  CheckIcon,
  ClockIcon,
  EnvelopeIcon,
  EnvelopeOpenIcon,
  PencilSimpleIcon,
  PlusIcon,
  SignatureIcon,
  UserIcon,
  UserMinusIcon,
  UsersIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";
import { DateTime } from "luxon";
import { useEffect, useState } from "react";
import { match } from "ts-pattern";

import { useCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";
import { formatDocumentEditPath } from "~/tools/esignature/paths";

import { useSearchParams } from "../../../client/url/use-search-params";
import type { TDocumentPageEnvelope } from "./records";
import { ReplaceSignerDialog } from "./replace-signer-dialog";

import classes from "./document-page-view-recipients.module.css";

export type DocumentPageViewRecipientsProps = {
  envelope: TDocumentPageEnvelope;
};

export const DocumentPageViewRecipients = ({ envelope }: DocumentPageViewRecipientsProps) => {
  const [searchParams, setSearchParams] = useSearchParams();

  const team = useCurrentTeam();
  const canSend = hasPermission(team.currentTeamRole, "esignature.send");

  const recipients = envelope.recipients;
  const hasLeft = (recipientId: number) => envelope.leftRecipientIds.includes(recipientId);
  const [shouldHighlightCopyButtons, setShouldHighlightCopyButtons] = useState(false);

  const hasCopyLinksAction = searchParams.get("action") === "copy-links";
  const [hadCopyLinksAction, setHadCopyLinksAction] = useState(false);

  if (hasCopyLinksAction !== hadCopyLinksAction) {
    setHadCopyLinksAction(hasCopyLinksAction);

    if (hasCopyLinksAction) {
      setShouldHighlightCopyButtons(true);
    }
  }

  useEffect(() => {
    if (hasCopyLinksAction) {
      const params = new URLSearchParams(searchParams);
      params.delete("action");
      void setSearchParams(params);
    }
  }, [hasCopyLinksAction, searchParams, setSearchParams]);

  return (
    <Section
      title="Recipients"
      action={
        canSend &&
        isEnvelopeEditable(envelope) && (
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label="Modify recipients"
            title="Modify recipients"
            renderRoot={(props) => (
              <Link
                href={toHref(`${formatDocumentEditPath(envelope.id)}?step=signers`)}
                {...props}
              />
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
              status={
                hasLeft(recipient.id) ? (
                  <Badge
                    variant="destructive"
                    leftSection={<UserMinusIcon size={12} weight="bold" />}
                  >
                    Account off
                  </Badge>
                ) : (
                  <RecipientStatusBadge envelopeStatus={envelope.status} recipient={recipient} />
                )
              }
              end={
                hasLeft(recipient.id) ? (
                  canSend && <ReplaceSignerDialog envelopeId={envelope.id} recipient={recipient} />
                ) : recipient.token !== "" &&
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
                            onCopySuccess={() => setShouldHighlightCopyButtons(false)}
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
  envelopeStatus: TDocumentPageEnvelope["status"];
  recipient: TDocumentPageEnvelope["recipients"][number];
};

const RecipientStatusBadge = ({ envelopeStatus, recipient }: RecipientStatusBadgeProps) => {
  if (envelopeStatus === DocumentStatus.DRAFT) {
    return null;
  }

  if (recipient.signingStatus === SigningStatus.SIGNED) {
    const { icon: SignedIcon, label } = match(recipient.role)
      .with(RecipientRole.APPROVER, () => ({ icon: CheckIcon, label: "Approved" }))
      .with(RecipientRole.CC, () =>
        envelopeStatus === DocumentStatus.COMPLETED
          ? { icon: EnvelopeIcon, label: "Sent" }
          : { icon: CheckIcon, label: "Ready" },
      )
      .with(RecipientRole.SIGNER, () => ({ icon: SignatureIcon, label: "Signed" }))
      .with(RecipientRole.VIEWER, () => ({ icon: EnvelopeOpenIcon, label: "Viewed" }))
      .with(RecipientRole.ASSISTANT, () => ({ icon: UserIcon, label: "Assisted" }))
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
      <p className={classes.expires}>
        Expires {formatDate(recipient.expiresAt, DateTime.DATETIME_MED)}
      </p>
    </PopoverHover>
  );
};
