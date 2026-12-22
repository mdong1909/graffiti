import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { DocumentStatus, RecipientRole, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { isRecipientExpired } from "@graffiti/shared/utils/recipients.ts";
import { formatDocumentsPath } from "@graffiti/shared/utils/teams.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { useSession } from "@graffiti/ui/providers/session";
import {
  CheckCircleIcon,
  DownloadSimpleIcon,
  EyeIcon,
  PencilSimpleIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";
import { match } from "ts-pattern";

import { useCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";

import { EnvelopeDownloadDialog } from "./envelope-download-dialog";
import type { TDocumentPageEnvelope } from "./records";

import classes from "./document-page-view-button.module.css";

export type DocumentPageViewButtonProps = {
  envelope: TDocumentPageEnvelope;
};

export const DocumentPageViewButton = ({ envelope }: DocumentPageViewButtonProps) => {
  const { user } = useSession();
  const team = useCurrentTeam();

  const recipient = envelope.recipients.find((recipient) => recipient.email === user.email);

  const isRecipient = !!recipient;
  const isPending = envelope.status === DocumentStatus.PENDING;
  const isComplete = isDocumentCompleted(envelope);
  const isSigned = recipient?.signingStatus === SigningStatus.SIGNED;
  const isExpired = recipient ? isRecipientExpired(recipient) : false;
  const role = recipient?.role;

  const documentsPath = formatDocumentsPath(envelope.team.url);
  const formatPath = `${documentsPath}/${envelope.id}/edit`;

  return match({
    canSend: hasPermission(team.currentTeamRole, "esignature.send"),
    isRecipient,
    isPending,
    isComplete,
    isSigned,
    isExpired,
  })
    .with({ isRecipient: true, isPending: true, isSigned: false, isExpired: false }, () => (
      <Button className={classes.button} asChild>
        <a href={`/sign/${recipient?.token}`}>
          {match(role)
            .with(RecipientRole.SIGNER, () => (
              <>
                <PencilSimpleIcon size={16} className={classes.icon} />
                Sign
              </>
            ))
            .with(RecipientRole.APPROVER, () => (
              <>
                <CheckCircleIcon size={16} className={classes.icon} />
                Approve
              </>
            ))
            .otherwise(() => (
              <>
                <EyeIcon size={16} className={classes.icon} />
                View
              </>
            ))}
        </a>
      </Button>
    ))
    .with({ canSend: true, isComplete: false }, () => (
      <Button className={classes.button} asChild>
        <Link href={toHref(formatPath)}>Edit</Link>
      </Button>
    ))
    .with({ isComplete: true }, () => (
      <EnvelopeDownloadDialog
        envelopeId={envelope.id}
        envelopeStatus={envelope.status}
        envelopeItems={envelope.envelopeItems}
        token={recipient?.token}
        trigger={
          <Button className={classes.button}>
            <DownloadSimpleIcon size={16} className={classes.icon} />
            Download
          </Button>
        }
      />
    ))
    .otherwise(() => null);
};
