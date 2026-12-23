import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import {
  DocumentStatus,
  EnvelopeType,
  RecipientRole,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { findRecipientByEmail, isRecipientExpired } from "@graffiti/shared/utils/recipients.ts";
import { ActionIcon, Menu } from "@mantine/core";
import {
  CheckCircleIcon,
  ClockCounterClockwiseIcon,
  CopyIcon,
  DotsThreeIcon,
  DownloadSimpleIcon,
  EyeIcon,
  PencilSimpleIcon,
  ShareIcon,
  TrashIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useState } from "react";

import { useSession } from "~/client/auth/session";
import { useCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";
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

export type DocumentsTableActionDropdownProps = {
  row: TDocumentRow;
};

export const DocumentsTableActionDropdown = ({ row }: DocumentsTableActionDropdownProps) => {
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

  const formatPath = formatDocumentEditPath(row.envelopeId);

  return (
    <>
      <Menu position="bottom-start" width={208}>
        <Menu.Target>
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={`More for ${row.title}`}
            data-testid="document-table-action-btn"
          >
            <DotsThreeIcon size={18} weight="bold" />
          </ActionIcon>
        </Menu.Target>

        <Menu.Dropdown>
          <Menu.Label>Action</Menu.Label>

          {!isDraft && recipient && recipientAction && (
            <Menu.Item
              component="a"
              href={`/sign/${recipient.token}`}
              disabled={isComplete || isExpired}
              leftSection={<recipientAction.icon size={14} />}
            >
              {recipientAction.label}
            </Menu.Item>
          )}

          {canManageDocument && (
            <Menu.Item
              component={Link}
              href={toHref(formatPath)}
              disabled={isComplete}
              leftSection={isPending ? <EyeIcon size={14} /> : <PencilSimpleIcon size={14} />}
            >
              {isPending ? "View setup" : "Edit"}
            </Menu.Item>
          )}

          {canManageDocument && isDraft && (
            <Menu.Item
              leftSection={<PencilSimpleIcon size={14} />}
              onClick={() => setOpenDialog("rename")}
            >
              Rename
            </Menu.Item>
          )}

          <Menu.Item
            leftSection={<DownloadSimpleIcon size={14} />}
            onClick={() => setOpenDialog("download")}
          >
            Download
          </Menu.Item>
          {canSend && (
            <Menu.Item
              leftSection={<CopyIcon size={14} />}
              onClick={() => setOpenDialog("duplicate")}
            >
              Duplicate
            </Menu.Item>
          )}

          {canManageDocument && isPending && (
            <Menu.Item
              leftSection={<XCircleIcon size={14} />}
              onClick={() => setOpenDialog("cancel")}
            >
              Cancel
            </Menu.Item>
          )}

          {(canDeleteDocument || canHideDocument) && (
            <Menu.Item
              leftSection={<TrashIcon size={14} />}
              onClick={() => setOpenDialog("delete")}
            >
              {canManageDocument ? "Delete" : "Hide"}
            </Menu.Item>
          )}

          {canShare && <Menu.Label>Share</Menu.Label>}

          {canManageDocument && (
            <>
              <Menu.Item
                leftSection={<CopyIcon size={14} />}
                disabled={!isPending}
                onClick={() => setOpenDialog("links")}
              >
                Signing Links
              </Menu.Item>
              <Menu.Item
                leftSection={<ClockCounterClockwiseIcon size={14} />}
                onClick={() => setOpenDialog("resend")}
              >
                Resend
              </Menu.Item>
            </>
          )}

          {canShare && (
            <Menu.Item
              leftSection={<ShareIcon size={14} />}
              disabled={isDraft}
              onClick={() => setOpenDialog("share")}
            >
              Share Signing Card
            </Menu.Item>
          )}
        </Menu.Dropdown>
      </Menu>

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
  [RecipientRole.SIGNER]: { icon: PencilSimpleIcon, label: "Sign" },
  [RecipientRole.APPROVER]: { icon: CheckCircleIcon, label: "Approve" },
};
