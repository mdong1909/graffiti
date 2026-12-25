import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { RECIPIENT_ROLES_DESCRIPTION } from "@graffiti/shared/constants/recipient-roles.ts";
import { DocumentStatus, RecipientRole, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { isEnvelopeEditable } from "@graffiti/shared/utils/envelope.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { formatSigningLink, isRecipientExpired } from "@graffiti/shared/utils/recipients.ts";
import { Badge } from "@graffiti/ui/Badge";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ListRow } from "@graffiti/ui/ListRow";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { ActionIcon, Avatar, Tooltip } from "@mantine/core";
import {
  CheckIcon,
  ClockIcon,
  EnvelopeIcon,
  PencilSimpleIcon,
  PlusIcon,
  SignatureIcon,
  UserMinusIcon,
  UsersIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";
import { DateTime } from "luxon";
import { useEffect, useState } from "react";
import { match } from "ts-pattern";

import { useCurrentTeam } from "~/client/team/team-provider";
import { CopyTextButton } from "~/client/ui/copy-text-button";
import { toHref } from "~/client/url/href";
import { formatFileEditPath } from "~/tools/files/paths";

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
                href={toHref(`${formatFileEditPath(envelope.fileId)}?step=signers`)}
                {...props}
              />
            )}
          >
            {envelope.recipients.length === 0 ? (
              <PlusIcon size={16} />
            ) : (
              <PencilSimpleIcon size={16} />
            )}
          </ActionIcon>
        )
      }
    >
      <RecipientList
        envelope={envelope}
        shouldHighlightCopyButtons={shouldHighlightCopyButtons}
        onCopied={() => setShouldHighlightCopyButtons(false)}
      />
    </Section>
  );
};

type RecipientListProps = {
  envelope: TDocumentPageEnvelope;
  /** Points at the signing links, to be copied for people who get no email. */
  shouldHighlightCopyButtons?: boolean;
  onCopied?: () => void;
};

/** Everyone asked to sign, with how far each has got. */
export const RecipientList = ({
  envelope,
  shouldHighlightCopyButtons = false,
  onCopied,
}: RecipientListProps) => {
  const team = useCurrentTeam();
  const canSend = hasPermission(team.currentTeamRole, "esignature.send");

  const { recipients } = envelope;
  const hasLeft = (recipientId: number) => envelope.leftRecipientIds.includes(recipientId);

  if (recipients.length === 0) {
    return (
      <EmptyNote icon={UsersIcon} bordered>
        No recipients
      </EmptyNote>
    );
  }

  return (
    <RowList bordered>
      {recipients.map((recipient, i) => (
        <ListRow
          key={recipient.id}
          mark={<Avatar size={28}>{recipient.email.slice(0, 1).toUpperCase()}</Avatar>}
          title={recipient.email}
          summary={RECIPIENT_ROLES_DESCRIPTION[recipient.role].roleName}
          status={
            hasLeft(recipient.id) ? (
              <Badge tone="danger" icon={<UserMinusIcon size={12} weight="bold" />}>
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
              <Tooltip
                label="Copy Signing Links"
                opened={shouldHighlightCopyButtons && i === 0}
                offset={2}
              >
                <div
                  className={classes.copy}
                  data-highlight={shouldHighlightCopyButtons || undefined}
                  onClick={onCopied}
                >
                  <CopyTextButton
                    value={formatSigningLink(recipient.token)}
                    onCopySuccess={onCopied}
                  />
                </div>
              </Tooltip>
            ) : undefined
          }
        />
      ))}
    </RowList>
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
      .with(RecipientRole.CC, () =>
        envelopeStatus === DocumentStatus.COMPLETED
          ? { icon: EnvelopeIcon, label: "Sent" }
          : { icon: CheckIcon, label: "Ready" },
      )
      .with(RecipientRole.SIGNER, () => ({ icon: SignatureIcon, label: "Signed" }))
      .exhaustive();

    return (
      <Badge tone="positive" icon={<SignedIcon size={12} weight="bold" />}>
        {label}
      </Badge>
    );
  }

  if (recipient.signingStatus === SigningStatus.REJECTED) {
    return (
      <Badge
        tone="danger"
        icon={<WarningIcon size={12} weight="bold" />}
        details={{
          label: "Why it was rejected",
          title: "Reason for rejection",
          content: <p className={classes.rejectionReason}>{recipient.rejectionReason}</p>,
        }}
      >
        Rejected
      </Badge>
    );
  }

  // Nobody waits for them once someone else refused or the request was cancelled.
  if (envelopeStatus === DocumentStatus.REJECTED || envelopeStatus === DocumentStatus.CANCELLED) {
    return null;
  }

  if (isRecipientExpired(recipient)) {
    return (
      <Badge tone="danger" icon={<ClockIcon size={12} weight="bold" />}>
        Expired
      </Badge>
    );
  }

  return (
    <Badge
      tone="info"
      icon={<ClockIcon size={12} weight="bold" />}
      tip={
        recipient.expiresAt && `Expires ${formatDate(recipient.expiresAt, DateTime.DATETIME_MED)}`
      }
    >
      Pending
    </Badge>
  );
};
