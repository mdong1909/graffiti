import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { DocumentStatus, RecipientRole, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { findRecipientByEmail, isRecipientExpired } from "@graffiti/shared/utils/recipients.ts";
import { Button } from "@mantine/core";
import {
  CheckCircleIcon,
  DownloadSimpleIcon,
  EyeIcon,
  HourglassSimpleLowIcon,
  PencilSimpleIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";
import { match } from "ts-pattern";

import { useSession } from "~/client/auth/session";
import { useCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";
import { formatDocumentEditPath } from "~/tools/esignature/paths";

import { EnvelopeDownloadDialog } from "../envelope-download-dialog";
import type { TDocumentRow } from "../records";

import classes from "../../../../client/ui/tables.module.css";

export type DocumentsTableActionButtonProps = {
  row: TDocumentRow;
};

export const DocumentsTableActionButton = ({ row }: DocumentsTableActionButtonProps) => {
  const { user } = useSession();

  const team = useCurrentTeam();

  const canSend = hasPermission(team.currentTeamRole, "esignature.send");

  const recipient = findRecipientByEmail({
    recipients: row.recipients,
    userEmail: user.email,
    teamEmail: canSend ? team.teamEmail?.email : undefined,
  });

  const isOwner = row.user.id === user.id;
  const isRecipient = !!recipient;
  const isDraft = row.status === DocumentStatus.DRAFT;
  const isPending = row.status === DocumentStatus.PENDING;
  const isComplete = isDocumentCompleted(row.status);
  const isSigned = recipient?.signingStatus === SigningStatus.SIGNED;
  const isExpired = recipient ? isRecipientExpired(recipient) : false;
  const role = recipient?.role;
  const isCurrentTeamDocument = team && row.team.id === team.id;

  const formatPath = formatDocumentEditPath(row.envelopeId);

  // TODO: Consider if want to keep this logic for hiding viewing for CC'ers
  if (recipient?.role === RecipientRole.CC && isComplete === false) {
    return null;
  }

  const recipientAction = match(role)
    .with(RecipientRole.SIGNER, () => ({
      icon: <PencilSimpleIcon size={16} />,
      label: "Sign",
    }))
    .with(RecipientRole.APPROVER, () => ({
      icon: <CheckCircleIcon size={16} />,
      label: "Approve",
    }))
    .otherwise(() => ({
      icon: <EyeIcon size={16} />,
      label: "View",
    }));

  return match({
    canSend,
    isOwner,
    isRecipient,
    isDraft,
    isPending,
    isComplete,
    isSigned,
    isExpired,
    isCurrentTeamDocument,
  })
    .with(
      isOwner
        ? { canSend: true, isDraft: true, isOwner: true }
        : { canSend: true, isDraft: true, isCurrentTeamDocument: true },
      () => (
        <Button
          className={classes.actionButton}
          component={Link}
          href={toHref(formatPath)}
          leftSection={<PencilSimpleIcon size={16} />}
        >
          Edit
        </Button>
      ),
    )
    .with({ isRecipient: true, isPending: true, isSigned: false, isExpired: true }, () => (
      <Button
        className={classes.actionButton}
        disabled
        leftSection={<HourglassSimpleLowIcon size={16} />}
      >
        Expired
      </Button>
    ))
    .with({ isRecipient: true, isPending: true, isSigned: false }, () => (
      <Button
        className={classes.actionButton}
        component="a"
        href={`/sign/${recipient?.token}`}
        leftSection={recipientAction.icon}
      >
        {recipientAction.label}
      </Button>
    ))
    .with({ isPending: true, isSigned: true }, () => (
      <Button className={classes.actionButton} disabled leftSection={<EyeIcon size={16} />}>
        View
      </Button>
    ))
    .with({ isComplete: true }, () => (
      <EnvelopeDownloadDialog
        envelopeId={row.envelopeId}
        envelopeStatus={row.status}
        token={recipient?.token}
        trigger={
          <Button className={classes.actionButton} leftSection={<DownloadSimpleIcon size={16} />}>
            Download
          </Button>
        }
      />
    ))
    .otherwise(() => <div />);
};
