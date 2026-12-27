import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { RECIPIENT_ROLES_DESCRIPTION } from "@graffiti/shared/constants/recipient-roles.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus, RecipientRole, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { isEnvelopeEditable } from "@graffiti/shared/utils/envelope.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { formatSigningLink, isRecipientExpired } from "@graffiti/shared/utils/recipients.ts";
import { Badge } from "@graffiti/ui/Badge";
import { CopyButton } from "@graffiti/ui/CopyButton";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { RecipientRow, ResendButton } from "@graffiti/ui/signing/RecipientRow";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { ActionIcon } from "@mantine/core";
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
import { useState } from "react";
import { useFateClient } from "react-fate";
import { match } from "ts-pattern";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";
import { formatFileEditPath } from "~/tools/files/paths";

import { useEnvelopeScreenRefresh } from "./envelope-screen-refresh";
import { getDistributeErrorMessage } from "./error-messages";
import { getRecipientAction } from "./recipient-action";
import type { TDocumentPageEnvelope } from "./records";
import { ReplaceSignerDialog } from "./replace-signer-dialog";
import { EnvelopeIdView } from "./views";

import classes from "./document-page-view-recipients.module.css";

type DocumentPageViewRecipientsProps = {
  envelope: TDocumentPageEnvelope;
};

export const DocumentPageViewRecipients = ({ envelope }: DocumentPageViewRecipientsProps) => {
  const team = useCurrentTeam();
  const canSend = hasPermission(team.access, "esignature.send");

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
              <Link href={toHref(formatFileEditPath(envelope.fileId))} {...props} />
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
      <RecipientList envelope={envelope} />
    </Section>
  );
};

type RecipientListProps = {
  envelope: TDocumentPageEnvelope;
};

/** Everyone asked to sign, with how far each has got and what can be done about it. */
export const RecipientList = ({ envelope }: RecipientListProps) => {
  if (envelope.recipients.length === 0) {
    return (
      <EmptyNote icon={UsersIcon} bordered>
        No recipients
      </EmptyNote>
    );
  }

  return (
    <RowList bordered>
      {envelope.recipients.map((recipient) => (
        <Recipient key={recipient.id} envelope={envelope} recipient={recipient} />
      ))}
    </RowList>
  );
};

type RecipientProps = {
  envelope: TDocumentPageEnvelope;
  recipient: TDocumentPageEnvelope["recipients"][number];
};

const Recipient = ({ envelope, recipient }: RecipientProps) => {
  const fate = useFateClient();
  const team = useCurrentTeam();
  const refresh = useEnvelopeScreenRefresh();

  const [isSending, setIsSending] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resend = async () => {
    setIsSending(true);
    setError(null);

    try {
      await unwrapMutation(
        fate.mutations.envelope.redistribute({
          input: {
            estateId: team.id,
            envelopeId: envelope.id,
            recipients: [recipient.id],
          },
          view: EnvelopeIdView,
        }),
      );

      setIsSent(true);
      void refresh();
    } catch (error_) {
      setError(getDistributeErrorMessage(AppError.parseError(error_).code).description);
    }

    setIsSending(false);
  };

  const action = getRecipientAction({
    envelope,
    recipient,
    canSend: hasPermission(team.access, "esignature.send"),
  });

  return (
    <RecipientRow
      email={recipient.email}
      role={RECIPIENT_ROLES_DESCRIPTION[recipient.role].roleName}
      status={
        envelope.leftRecipientIds.includes(recipient.id) ? (
          <Badge tone="danger" icon={<UserMinusIcon size={12} weight="bold" />}>
            Account off
          </Badge>
        ) : (
          <RecipientStatusBadge envelopeStatus={envelope.status} recipient={recipient} />
        )
      }
      action={match(action)
        .with("replace", () => (
          <ReplaceSignerDialog envelopeId={envelope.id} recipient={recipient} />
        ))
        .with("resend", () => (
          <ResendButton isSending={isSending} isSent={isSent} onResend={() => void resend()} />
        ))
        .with("copy-link", () => (
          <CopyButton withText label="Copy link" value={formatSigningLink(recipient.token)} />
        ))
        .with("renew-link", () => (
          <LoadingButton
            size="xs"
            variant="default"
            loading={isSending}
            loadingLabel="Renewing…"
            onClick={() => void resend()}
          >
            Renew link
          </LoadingButton>
        ))
        .with(null, () => null)
        .exhaustive()}
      error={error}
    />
  );
};

type RecipientStatusBadgeProps = Pick<RecipientProps, "recipient"> & {
  envelopeStatus: TDocumentPageEnvelope["status"];
};

const RecipientStatusBadge = ({ envelopeStatus, recipient }: RecipientStatusBadgeProps) => {
  const { timeZone } = useTimeClock();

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
        recipient.expiresAt &&
        `Expires ${formatDate(recipient.expiresAt, { ...DateTime.DATETIME_MED, timeZone })}`
      }
    >
      Pending
    </Badge>
  );
};
