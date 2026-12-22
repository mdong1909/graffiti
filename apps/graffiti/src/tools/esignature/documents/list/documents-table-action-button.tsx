import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { DocumentStatus, RecipientRole, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { findRecipientByEmail, isRecipientExpired } from "@graffiti/shared/utils/recipients.ts";
import { formatDocumentsPath } from "@graffiti/shared/utils/teams.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { useSession } from "@graffiti/ui/providers/session";
import {
  CheckCircleIcon,
  DownloadSimpleIcon,
  EyeIcon,
  HourglassSimpleLowIcon,
  PencilSimpleIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";
import { match } from "ts-pattern";

import { useCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";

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
  const isCurrentTeamDocument = team && row.team?.url === team.url;

  const documentsPath = formatDocumentsPath(team.url);
  const formatPath = `${documentsPath}/${row.envelopeId}/edit`;

  // TODO: Consider if want to keep this logic for hiding viewing for CC'ers
  if (recipient?.role === RecipientRole.CC && isComplete === false) {
    return null;
  }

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
        <Button className={classes.actionButton} asChild>
          <Link href={toHref(formatPath)}>
            <PencilSimpleIcon size={16} className={classes.buttonIcon} />
            Edit
          </Link>
        </Button>
      ),
    )
    .with({ isRecipient: true, isPending: true, isSigned: false, isExpired: true }, () => (
      <Button className={classes.actionButton} disabled={true}>
        <HourglassSimpleLowIcon size={16} className={classes.buttonIcon} />
        Expired
      </Button>
    ))
    .with({ isRecipient: true, isPending: true, isSigned: false }, () => (
      <Button className={classes.actionButton} asChild>
        <a href={`/sign/${recipient?.token}`}>
          {match(role)
            .with(RecipientRole.SIGNER, () => (
              <>
                <PencilSimpleIcon size={16} className={classes.buttonIcon} />
                Sign
              </>
            ))
            .with(RecipientRole.APPROVER, () => (
              <>
                <CheckCircleIcon size={16} className={classes.buttonIcon} />
                Approve
              </>
            ))
            .otherwise(() => (
              <>
                <EyeIcon size={16} className={classes.buttonIcon} />
                View
              </>
            ))}
        </a>
      </Button>
    ))
    .with({ isPending: true, isSigned: true }, () => (
      <Button className={classes.actionButton} disabled={true}>
        <EyeIcon size={16} className={classes.buttonIcon} />
        View
      </Button>
    ))
    .with({ isComplete: true }, () => (
      <EnvelopeDownloadDialog
        envelopeId={row.envelopeId}
        envelopeStatus={row.status}
        token={recipient?.token}
        trigger={
          <Button className={classes.actionButton}>
            <DownloadSimpleIcon size={16} className={classes.buttonIcon} />
            Download
          </Button>
        }
      />
    ))
    .otherwise(() => <div></div>);
};
