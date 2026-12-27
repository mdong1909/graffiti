import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { DocumentStatus, RecipientRole } from "@graffiti/shared/records/enums.ts";
import { Button } from "@mantine/core";
import { DownloadSimpleIcon, EyeIcon, PencilSimpleIcon } from "@phosphor-icons/react";
import { match } from "ts-pattern";

import { useSession } from "~/client/auth/session";
import { useCurrentTeam } from "~/client/team/team-provider";

import { EnvelopeDownloadDialog } from "./envelope-download-dialog";
import type { TDocumentPageEnvelope } from "./records";
import { findViewerRecipient } from "./viewer-recipient";

import classes from "./document-page-view-button.module.css";

export type DocumentPageViewButtonProps = {
  envelope: TDocumentPageEnvelope;
};

export const DocumentPageViewButton = ({ envelope }: DocumentPageViewButtonProps) => {
  const { user } = useSession();
  const team = useCurrentTeam();

  const canSend = hasPermission(team.access, "esignature.send");

  const { recipient, canOpenLink } = findViewerRecipient({
    status: envelope.status,
    recipients: envelope.recipients,
    userId: user.id,
    userEmail: user.email,
    teamEmail: canSend ? team.teamEmail?.email : undefined,
  });

  const recipientAction = match(recipient?.role)
    .with(RecipientRole.SIGNER, () => ({
      icon: <PencilSimpleIcon size={16} />,
      label: "Sign",
    }))
    .otherwise(() => ({
      icon: <EyeIcon size={16} />,
      label: "View",
    }));

  if (canOpenLink) {
    return (
      <Button
        className={classes.button}
        component="a"
        href={`/sign/${recipient?.token}`}
        leftSection={recipientAction.icon}
      >
        {recipientAction.label}
      </Button>
    );
  }

  if (envelope.status !== DocumentStatus.COMPLETED) {
    return null;
  }

  return (
    <EnvelopeDownloadDialog
      certificateTeamId={team.id}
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
  );
};
