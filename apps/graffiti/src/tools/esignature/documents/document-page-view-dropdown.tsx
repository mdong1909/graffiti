import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { DocumentStatus, EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@graffiti/ui/primitives/dropdown-menu";
import { useSession } from "@graffiti/ui/providers/session";
import { ActionIcon } from "@mantine/core";
import {
  CircleNotchIcon,
  ClockCounterClockwiseIcon,
  CopyIcon,
  DotsThreeIcon,
  DownloadSimpleIcon,
  EyeIcon,
  PencilSimpleIcon,
  ScrollIcon,
  ShareIcon,
  TrashIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import { Link, useRouter } from "@void/react";
import { useState } from "react";

import { useCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";
import {
  ESIGNATURE_PATH,
  formatDocumentEditPath,
  formatDocumentPath,
} from "~/tools/esignature/paths";

import { DocumentRecipientLinkCopyDialog } from "./document-recipient-link-copy-dialog";
import { DocumentShareButton } from "./document-share-button";
import { EnvelopeCancelDialog } from "./envelope-cancel-dialog";
import { EnvelopeDeleteDialog } from "./envelope-delete-dialog";
import { EnvelopeDownloadDialog } from "./envelope-download-dialog";
import { EnvelopeDuplicateDialog } from "./envelope-duplicate-dialog";
import { EnvelopeRedistributeDialog } from "./envelope-redistribute-dialog";
import { EnvelopeRenameDialog } from "./envelope-rename-dialog";
import { useEnvelopeScreenRefresh } from "./envelope-screen-refresh";
import type { TDocumentPageEnvelope } from "./records";

import classes from "./document-page-view-dropdown.module.css";

export type DocumentPageViewDropdownProps = {
  envelope: TDocumentPageEnvelope;
};

export const DocumentPageViewDropdown = ({ envelope }: DocumentPageViewDropdownProps) => {
  const { user } = useSession();

  const router = useRouter();
  const team = useCurrentTeam();

  const refresh = useEnvelopeScreenRefresh();

  const [isRenameDialogOpen, setRenameDialogOpen] = useState(false);

  const recipient = envelope.recipients.find((recipient) => recipient.email === user.email);

  const isOwner = envelope.userId === user.id;
  const isDraft = envelope.status === DocumentStatus.DRAFT;
  const isPending = envelope.status === DocumentStatus.PENDING;
  const isDeleted = envelope.deletedAt !== null;
  const isComplete = isDocumentCompleted(envelope);
  const isCurrentTeamDocument = team && envelope.teamId === team.id;
  const canSend = hasPermission(team.currentTeamRole, "esignature.send");
  const canManageDocument = canSend && Boolean(isOwner || isCurrentTeamDocument);
  const canShare = canSend || recipient !== undefined;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <ActionIcon
          variant="default"
          size="input-sm"
          aria-label="More actions"
          data-testid="document-page-view-action-btn"
        >
          <DotsThreeIcon size={18} weight="bold" />
        </ActionIcon>
      </DropdownMenuTrigger>

      <DropdownMenuContent className={classes.content} align="end" forceMount>
        <DropdownMenuLabel>Action</DropdownMenuLabel>

        {canManageDocument && !isComplete && (
          <DropdownMenuItem asChild>
            <Link href={toHref(formatDocumentEditPath(envelope.id))}>
              {isDraft ? (
                <PencilSimpleIcon size={16} className={classes.itemIcon} />
              ) : (
                <EyeIcon size={16} className={classes.itemIcon} />
              )}
              {isDraft ? "Edit" : "View setup"}
            </Link>
          </DropdownMenuItem>
        )}

        {canManageDocument && isDraft && (
          <DropdownMenuItem onClick={() => setRenameDialogOpen(true)}>
            <PencilSimpleIcon size={16} className={classes.itemIcon} />
            Rename
          </DropdownMenuItem>
        )}

        <EnvelopeDownloadDialog
          envelopeId={envelope.id}
          envelopeStatus={envelope.status}
          token={isCurrentTeamDocument ? undefined : recipient?.token}
          envelopeItems={envelope.envelopeItems}
          trigger={
            <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
              <div>
                <DownloadSimpleIcon size={16} className={classes.itemIcon} />
                Download
              </div>
            </DropdownMenuItem>
          }
        />

        <DropdownMenuItem asChild>
          <Link href={toHref(`${formatDocumentPath(envelope.id)}/logs`)}>
            <ScrollIcon size={16} className={classes.itemIcon} />
            Audit Logs
          </Link>
        </DropdownMenuItem>

        {canSend && (
          <EnvelopeDuplicateDialog
            envelopeId={envelope.id}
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
            id={envelope.id}
            title={envelope.title}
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

        {canManageDocument && isDraft && (
          <EnvelopeDeleteDialog
            id={envelope.id}
            type={EnvelopeType.DOCUMENT}
            title={envelope.title}
            canManageDocument={canManageDocument}
            onDelete={() => {
              void router.visit(ESIGNATURE_PATH);
            }}
            trigger={
              <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
                <div>
                  <TrashIcon size={16} className={classes.itemIcon} />
                  Delete
                </div>
              </DropdownMenuItem>
            }
          />
        )}

        {canShare && <DropdownMenuLabel>Share</DropdownMenuLabel>}

        {canManageDocument && (
          <DocumentRecipientLinkCopyDialog
            recipients={envelope.recipients}
            trigger={
              <DropdownMenuItem
                disabled={!isPending || isDeleted}
                onSelect={(e) => e.preventDefault()}
              >
                <CopyIcon size={16} className={classes.itemIcon} />
                Signing Links
              </DropdownMenuItem>
            }
          />
        )}

        {canManageDocument && (
          <EnvelopeRedistributeDialog
            envelope={envelope}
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
            envelopeId={envelope.id}
            token={canSend ? undefined : recipient?.token}
            trigger={({ loading, disabled }) => (
              <DropdownMenuItem disabled={disabled || isDraft} onSelect={(e) => e.preventDefault()}>
                <div className={classes.itemRow}>
                  {loading ? (
                    <CircleNotchIcon size={16} className={classes.itemIcon} />
                  ) : (
                    <ShareIcon size={16} className={classes.itemIcon} />
                  )}
                  Share Signing Card
                </div>
              </DropdownMenuItem>
            )}
          />
        )}
      </DropdownMenuContent>

      <EnvelopeRenameDialog
        id={envelope.id}
        initialTitle={envelope.title}
        open={isRenameDialogOpen}
        onOpenChange={setRenameDialogOpen}
        onSuccess={refresh}
      />
    </DropdownMenu>
  );
};
