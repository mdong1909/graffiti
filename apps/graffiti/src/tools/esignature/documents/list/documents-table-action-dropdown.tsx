import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import {
  DocumentStatus,
  EnvelopeType,
  RecipientRole,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { getEnvelopeItemPermissions } from "@graffiti/shared/utils/envelope.ts";
import { findRecipientByEmail, isRecipientExpired } from "@graffiti/shared/utils/recipients.ts";
import { formatDocumentsPath } from "@graffiti/shared/utils/teams.ts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@graffiti/ui/primitives/dropdown-menu";
import { useSession } from "@graffiti/ui/providers/session";
import { Group } from "@mantine/core";
import {
  CheckCircleIcon,
  CircleNotchIcon,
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
import { Link } from "@void/react";
import { useState } from "react";

import { useCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";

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

import classes from "../../../../client/ui/tables.module.css";

export type DocumentsTableActionDropdownProps = {
  row: TDocumentRow;
};

export const DocumentsTableActionDropdown = ({ row }: DocumentsTableActionDropdownProps) => {
  const { user } = useSession();
  const team = useCurrentTeam();

  const refresh = useEnvelopeScreenRefresh();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isRenameDialogOpen, setRenameDialogOpen] = useState(false);

  const canSend = hasPermission(team.currentTeamRole, "esignature.send");

  const recipient = findRecipientByEmail({
    recipients: row.recipients,
    userEmail: user.email,
    teamEmail: canSend ? team.teamEmail?.email : undefined,
  });

  const isOwner = row.user.id === user.id;
  // const isRecipient = !!recipient;
  const isDraft = row.status === DocumentStatus.DRAFT;
  const isPending = row.status === DocumentStatus.PENDING;
  const isComplete = isDocumentCompleted(row.status);
  const isExpired =
    recipient?.signingStatus === SigningStatus.NOT_SIGNED && isRecipientExpired(recipient);
  // const isSigned = recipient?.signingStatus === SigningStatus.SIGNED;
  const isCurrentTeamDocument = team && row.team?.url === team.url;
  const canManageDocument = canSend && Boolean(isOwner || isCurrentTeamDocument);
  // Hiding a document only takes it out of someone's own list, and the estate's documents are in everyone's.
  const canRemoveDocument = canManageDocument || (!isCurrentTeamDocument && recipient);

  const canShare = canSend || recipient !== undefined;

  const { canTitleBeChanged } = getEnvelopeItemPermissions(
    {
      completedAt: row.completedAt,
      deletedAt: row.deletedAt,
      type: EnvelopeType.DOCUMENT,
      status: row.status,
    },
    [],
  );

  const documentsPath = formatDocumentsPath(team.url);
  const formatPath = `${documentsPath}/${row.envelopeId}/edit`;

  return (
    <DropdownMenu open={isMenuOpen} onOpenChange={setIsMenuOpen}>
      <DropdownMenuTrigger data-testid="document-table-action-btn">
        <DotsThreeIcon size={20} className={classes.dimmedIcon} />
      </DropdownMenuTrigger>

      <DropdownMenuContent className={classes.menu} align="start" forceMount>
        <DropdownMenuLabel>Action</DropdownMenuLabel>

        {!isDraft &&
          recipient &&
          recipient?.role !== RecipientRole.CC &&
          recipient?.role !== RecipientRole.ASSISTANT && (
            <DropdownMenuItem disabled={!recipient || isComplete || isExpired} asChild>
              <a href={`/sign/${recipient?.token}`}>
                {recipient?.role === RecipientRole.VIEWER && (
                  <>
                    <EyeIcon size={16} className={classes.itemIcon} />
                    View
                  </>
                )}

                {recipient?.role === RecipientRole.SIGNER && (
                  <>
                    <PencilSimpleIcon size={16} className={classes.itemIcon} />
                    Sign
                  </>
                )}

                {recipient?.role === RecipientRole.APPROVER && (
                  <>
                    <CheckCircleIcon size={16} className={classes.itemIcon} />
                    Approve
                  </>
                )}
              </a>
            </DropdownMenuItem>
          )}

        {canManageDocument && (
          <DropdownMenuItem disabled={isComplete} asChild>
            <Link href={toHref(formatPath)}>
              <PencilSimpleIcon size={16} className={classes.itemIcon} />
              Edit
            </Link>
          </DropdownMenuItem>
        )}

        {canManageDocument && canTitleBeChanged && (
          <DropdownMenuItem onClick={() => setRenameDialogOpen(true)}>
            <PencilSimpleIcon size={16} className={classes.itemIcon} />
            Rename
          </DropdownMenuItem>
        )}

        <EnvelopeDownloadDialog
          envelopeId={row.envelopeId}
          envelopeStatus={row.status}
          token={isCurrentTeamDocument ? undefined : recipient?.token}
          trigger={
            <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
              <div>
                <DownloadSimpleIcon size={16} className={classes.itemIcon} />
                Download
              </div>
            </DropdownMenuItem>
          }
        />

        {canSend && (
          <EnvelopeDuplicateDialog
            envelopeId={row.envelopeId}
            envelopeType={EnvelopeType.DOCUMENT}
            trigger={
              <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
                <div>
                  <CopyIcon size={16} className={classes.itemIcon} />
                  Duplicate
                </div>
              </DropdownMenuItem>
            }
          />
        )}

        {canManageDocument && isPending && (
          <EnvelopeCancelDialog
            id={row.envelopeId}
            title={row.title}
            onCancel={async () => {
              // The menu stays open behind the dialog and, being modal, would block the page.
              setIsMenuOpen(false);
            }}
            trigger={
              <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
                <div>
                  <XCircleIcon size={16} className={classes.itemIcon} />
                  Cancel
                </div>
              </DropdownMenuItem>
            }
          />
        )}

        {canRemoveDocument && (
          <EnvelopeDeleteDialog
            id={row.envelopeId}
            type={EnvelopeType.DOCUMENT}
            status={row.status}
            title={row.title}
            canManageDocument={canManageDocument}
            onDelete={refresh}
            trigger={
              <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
                <div>
                  <TrashIcon size={16} className={classes.itemIcon} />
                  {canManageDocument ? "Delete" : "Hide"}
                </div>
              </DropdownMenuItem>
            }
          />
        )}

        {canShare && <DropdownMenuLabel>Share</DropdownMenuLabel>}

        {canManageDocument && (
          <DocumentRecipientLinkCopyDialog
            recipients={row.recipients}
            trigger={
              <DropdownMenuItem disabled={!isPending} asChild onSelect={(e) => e.preventDefault()}>
                <div>
                  <CopyIcon size={16} className={classes.itemIcon} />
                  Signing Links
                </div>
              </DropdownMenuItem>
            }
          />
        )}

        {canManageDocument && (
          <EnvelopeRedistributeDialog
            envelope={{
              id: row.envelopeId,
              status: row.status,
              type: EnvelopeType.DOCUMENT,
              recipients: row.recipients,
            }}
            envelopeType={EnvelopeType.DOCUMENT}
            trigger={
              <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
                <div>
                  <ClockCounterClockwiseIcon size={16} className={classes.itemIcon} />
                  Resend
                </div>
              </DropdownMenuItem>
            }
          />
        )}

        {canShare && (
          <DocumentShareButton
            envelopeId={row.envelopeId}
            token={canSend ? undefined : recipient?.token}
            trigger={({ loading, disabled }) => (
              <DropdownMenuItem disabled={disabled || isDraft} onSelect={(e) => e.preventDefault()}>
                <Group gap={0} wrap="nowrap">
                  {loading ? (
                    <CircleNotchIcon size={16} className={classes.itemIcon} />
                  ) : (
                    <ShareIcon size={16} className={classes.itemIcon} />
                  )}
                  Share Signing Card
                </Group>
              </DropdownMenuItem>
            )}
          />
        )}
      </DropdownMenuContent>

      <EnvelopeRenameDialog
        id={row.envelopeId}
        initialTitle={row.title}
        open={isRenameDialogOpen}
        onOpenChange={setRenameDialogOpen}
        onSuccess={async () => {
          await refresh();
        }}
      />
    </DropdownMenu>
  );
};
