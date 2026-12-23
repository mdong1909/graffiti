import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import {
  DocumentStatus,
  EnvelopeType,
  RecipientRole,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { findRecipientByEmail, isRecipientExpired } from "@graffiti/shared/utils/recipients.ts";
import { RowActions } from "@graffiti/ui/tables/RowActions";
import type { RowIconAction, RowMenuAction } from "@graffiti/ui/tables/RowActions";
import {
  CheckCircleIcon,
  ClockCounterClockwiseIcon,
  CopyIcon,
  DownloadSimpleIcon,
  EyeIcon,
  HourglassSimpleLowIcon,
  LinkSimpleIcon,
  PencilSimpleIcon,
  PenNibIcon,
  ShareIcon,
  TextboxIcon,
  TrashIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useState } from "react";

import { useSession } from "~/client/auth/session";
import { useCurrentTeam } from "~/client/team/team-provider";
import { formatDocumentEditPath } from "~/tools/esignature/paths";

import { DocumentRecipientLinkCopyDialog } from "../document-recipient-link-copy-dialog";
import { DocumentShareButton } from "../document-share-button";
import { EnvelopeCancelDialog } from "../envelope-cancel-dialog";
import { EnvelopeDeleteDialog } from "../envelope-delete-dialog";
import { EnvelopeDownloadDialog } from "../envelope-download-dialog";
import { EnvelopeDuplicateDialog } from "../envelope-duplicate-dialog";
import { EnvelopeRedistributeDialog } from "../envelope-redistribute-dialog";
import { EnvelopeRenameDialog } from "../envelope-rename-dialog";
import { useEnvelopeScreenRefresh } from "../envelope-screen-refresh";
import type { TDocumentRow } from "../records";

export type DocumentsTableActionsProps = {
  row: TDocumentRow;
};

export const DocumentsTableActions = ({ row }: DocumentsTableActionsProps) => {
  const { user } = useSession();
  const team = useCurrentTeam();

  const refresh = useEnvelopeScreenRefresh();

  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);

  // The dialogs stand beside the menu rather than in it: what's in a menu goes when it closes.
  const dialogProps = (dialog: OpenDialog) => ({
    open: openDialog === dialog,
    onOpenChange: (open: boolean) => setOpenDialog(open ? dialog : null),
  });

  const canSend = hasPermission(team.currentTeamRole, "esignature.send");

  const recipient = findRecipientByEmail({
    recipients: row.recipients,
    userEmail: user.email,
    teamEmail: canSend ? team.teamEmail?.email : undefined,
  });

  const recipientAction = recipient && RECIPIENT_ACTIONS[recipient.role];

  const isOwner = row.user.id === user.id;
  const isDraft = row.status === DocumentStatus.DRAFT;
  const isPending = row.status === DocumentStatus.PENDING;
  const isComplete = isDocumentCompleted(row.status);
  const isExpired =
    recipient?.signingStatus === SigningStatus.NOT_SIGNED && isRecipientExpired(recipient);
  const isCurrentTeamDocument = team && row.team.id === team.id;
  const canManageDocument = canSend && Boolean(isOwner || isCurrentTeamDocument);
  // Only a draft can be deleted; a sent document is cancelled and stays on record.
  const canDeleteDocument = canManageDocument && isDraft;
  // Hiding a document only takes it out of someone's own list, and the estate's documents are in everyone's.
  const canHideDocument = !canManageDocument && !isCurrentTeamDocument && recipient;

  const canShare = canSend || recipient !== undefined;

  const editPath = formatDocumentEditPath(row.envelopeId);

  const getMainAction = (): RowIconAction | null => {
    if (canManageDocument && isDraft) {
      return { label: "Edit", icon: PencilSimpleIcon, href: editPath };
    }

    if (isPending && recipient && recipientAction) {
      if (recipient.signingStatus === SigningStatus.SIGNED) {
        return { label: "View", icon: EyeIcon, isDisabled: true };
      }

      return isExpired
        ? { label: "Expired", icon: HourglassSimpleLowIcon, isDisabled: true }
        : { ...recipientAction, href: `/sign/${recipient.token}`, isYourTurn: true };
    }

    if (canManageDocument && isPending) {
      return {
        label: "Resend",
        icon: ClockCounterClockwiseIcon,
        onSelect: () => setOpenDialog("resend"),
      };
    }

    return null;
  };

  const mainAction = getMainAction();

  const actions: Array<RowIconAction> = [
    ...(mainAction ? [{ ...mainAction, isMain: true }] : []),
    ...(canSend
      ? [{ label: "Duplicate", icon: CopyIcon, onSelect: () => setOpenDialog("duplicate") }]
      : []),
    {
      label: "Download",
      icon: DownloadSimpleIcon,
      isMain: mainAction === null,
      onSelect: () => setOpenDialog("download"),
    },
  ];

  const menu: Array<RowMenuAction> = [];

  if (!isDraft && recipient && recipientAction) {
    menu.push({
      ...recipientAction,
      href: `/sign/${recipient.token}`,
      isDisabled: isComplete || isExpired,
    });
  }

  if (canManageDocument) {
    menu.push({
      label: isPending ? "View setup" : "Edit",
      icon: isPending ? EyeIcon : PencilSimpleIcon,
      href: editPath,
      isDisabled: isComplete,
    });
  }

  if (canManageDocument && isDraft) {
    menu.push({ label: "Rename", icon: TextboxIcon, onSelect: () => setOpenDialog("rename") });
  }

  if (canManageDocument) {
    menu.push(
      {
        label: "Signing Links",
        icon: LinkSimpleIcon,
        isDisabled: !isPending,
        onSelect: () => setOpenDialog("links"),
      },
      {
        label: "Resend",
        icon: ClockCounterClockwiseIcon,
        onSelect: () => setOpenDialog("resend"),
      },
    );
  }

  if (canShare) {
    menu.push({
      label: "Share Signing Card",
      icon: ShareIcon,
      isDisabled: isDraft,
      onSelect: () => setOpenDialog("share"),
    });
  }

  if (canManageDocument && isPending) {
    menu.push({
      label: "Cancel",
      icon: XCircleIcon,
      isDestructive: true,
      onSelect: () => setOpenDialog("cancel"),
    });
  }

  if (canDeleteDocument || canHideDocument) {
    menu.push({
      label: canManageDocument ? "Delete" : "Hide",
      icon: TrashIcon,
      isDestructive: canManageDocument,
      onSelect: () => setOpenDialog("delete"),
    });
  }

  return (
    <>
      <RowActions name={row.title} actions={actions} menu={menu} />

      <EnvelopeRenameDialog
        id={row.envelopeId}
        initialTitle={row.title}
        {...dialogProps("rename")}
        onSuccess={refresh}
      />

      <EnvelopeDownloadDialog
        envelopeId={row.envelopeId}
        envelopeStatus={row.status}
        token={isCurrentTeamDocument ? undefined : recipient?.token}
        {...dialogProps("download")}
      />

      {canSend && (
        <EnvelopeDuplicateDialog
          envelopeId={row.envelopeId}
          envelopeType={EnvelopeType.DOCUMENT}
          {...dialogProps("duplicate")}
        />
      )}

      <EnvelopeCancelDialog id={row.envelopeId} title={row.title} {...dialogProps("cancel")} />

      <EnvelopeDeleteDialog
        id={row.envelopeId}
        type={EnvelopeType.DOCUMENT}
        title={row.title}
        canManageDocument={canManageDocument}
        onDelete={refresh}
        {...dialogProps("delete")}
      />

      {canManageDocument && (
        <>
          <DocumentRecipientLinkCopyDialog recipients={row.recipients} {...dialogProps("links")} />

          <EnvelopeRedistributeDialog
            envelope={{
              id: row.envelopeId,
              status: row.status,
              type: EnvelopeType.DOCUMENT,
              recipients: row.recipients,
            }}
            envelopeType={EnvelopeType.DOCUMENT}
            {...dialogProps("resend")}
          />
        </>
      )}

      {canShare && (
        <DocumentShareButton
          envelopeId={row.envelopeId}
          token={canSend ? undefined : recipient?.token}
          {...dialogProps("share")}
        />
      )}
    </>
  );
};

type OpenDialog =
  | "rename"
  | "download"
  | "duplicate"
  | "cancel"
  | "delete"
  | "links"
  | "resend"
  | "share";

const RECIPIENT_ACTIONS: Partial<Record<RecipientRole, { icon: Icon; label: string }>> = {
  [RecipientRole.VIEWER]: { icon: EyeIcon, label: "View" },
  [RecipientRole.SIGNER]: { icon: PenNibIcon, label: "Sign" },
  [RecipientRole.APPROVER]: { icon: CheckCircleIcon, label: "Approve" },
  [RecipientRole.ASSISTANT]: { icon: EyeIcon, label: "View" },
};
