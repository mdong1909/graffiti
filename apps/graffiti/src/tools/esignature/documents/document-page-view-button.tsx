import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { DocumentStatus, RecipientRole, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { findRecipientByEmail, isRecipientExpired } from "@graffiti/shared/utils/recipients.ts";
import { Button } from "@mantine/core";
import { DownloadSimpleIcon, EyeIcon, PencilSimpleIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { match } from "ts-pattern";

import { useSession } from "~/client/auth/session";
import { useCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";
import { formatDocumentEditPath } from "~/tools/esignature/paths";

import { EnvelopeDownloadDialog } from "./envelope-download-dialog";
import type { TDocumentPageEnvelope } from "./records";

import classes from "./document-page-view-button.module.css";

export type DocumentPageViewButtonProps = {
  envelope: TDocumentPageEnvelope;
};

export const DocumentPageViewButton = ({ envelope }: DocumentPageViewButtonProps) => {
  const { user } = useSession();
  const team = useCurrentTeam();

  const canSend = hasPermission(team.currentTeamRole, "esignature.send");

  const emails = {
    userEmail: user.email,
    teamEmail: canSend ? team.teamEmail?.email : undefined,
  };

  // Someone can be asked in their own name and in the team's, so a place still to be signed comes first.
  const recipient =
    findRecipientByEmail({
      recipients: envelope.recipients.filter(
        (each) => each.signingStatus === SigningStatus.NOT_SIGNED && !isRecipientExpired(each),
      ),
      ...emails,
    }) ?? findRecipientByEmail({ recipients: envelope.recipients, ...emails });

  const isRecipient = !!recipient;
  const isPending = envelope.status === DocumentStatus.PENDING;
  const isDraft = envelope.status === DocumentStatus.DRAFT;
  const isCompleted = envelope.status === DocumentStatus.COMPLETED;
  const isSigned = recipient?.signingStatus === SigningStatus.SIGNED;
  const isExpired = recipient ? isRecipientExpired(recipient) : false;
  const role = recipient?.role;

  const formatPath = formatDocumentEditPath(envelope.id);

  const recipientAction = match(role)
    .with(RecipientRole.SIGNER, () => ({
      icon: <PencilSimpleIcon size={16} />,
      label: "Sign",
    }))
    .otherwise(() => ({
      icon: <EyeIcon size={16} />,
      label: "View",
    }));

  return match({
    canSend,
    isRecipient,
    isPending,
    isDraft,
    isCompleted,
    isSigned,
    isExpired,
  })
    .with({ isRecipient: true, isPending: true, isSigned: false, isExpired: false }, () => (
      <Button
        className={classes.button}
        component="a"
        href={`/sign/${recipient?.token}`}
        leftSection={recipientAction.icon}
      >
        {recipientAction.label}
      </Button>
    ))
    .with({ canSend: true, isDraft: true }, () => (
      <Button className={classes.button} component={Link} href={toHref(formatPath)}>
        Edit
      </Button>
    ))
    .with({ isCompleted: true }, () => (
      <EnvelopeDownloadDialog
        envelopeId={envelope.id}
        envelopeStatus={envelope.status}
        envelopeItems={envelope.envelopeItems}
        token={recipient?.token}
        trigger={
          <Button className={classes.button} leftSection={<DownloadSimpleIcon size={16} />}>
            Download
          </Button>
        }
      />
    ))
    .otherwise(() => null);
};
