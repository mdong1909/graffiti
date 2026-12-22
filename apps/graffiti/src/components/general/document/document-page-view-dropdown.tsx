import { DocumentStatus, EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { getEnvelopeItemPermissions } from "@graffiti/shared/utils/envelope.ts";
import { formatDocumentsPath } from "@graffiti/shared/utils/teams.ts";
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
  PencilSimpleIcon,
  ScrollIcon,
  ShareIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { Link, useRouter } from "@void/react";
import { useState } from "react";

import { useEnvelopeScreenRefresh } from "~/client/envelope/envelope-screen-refresh";
import type { TDocumentPageEnvelope } from "~/client/envelope/records";
import { toHref } from "~/client/href";
import { EnvelopeDeleteDialog } from "~/components/dialogs/envelope-delete-dialog";
import { EnvelopeDownloadDialog } from "~/components/dialogs/envelope-download-dialog";
import { EnvelopeDuplicateDialog } from "~/components/dialogs/envelope-duplicate-dialog";
import { EnvelopeRedistributeDialog } from "~/components/dialogs/envelope-redistribute-dialog";
import { EnvelopeRenameDialog } from "~/components/dialogs/envelope-rename-dialog";
import { DocumentRecipientLinkCopyDialog } from "~/components/general/document/document-recipient-link-copy-dialog";
import { DocumentShareButton } from "~/components/general/document/document-share-button";
import { useCurrentTeam } from "~/providers/team";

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
  const canManageDocument = Boolean(isOwner || isCurrentTeamDocument);

  const { canTitleBeChanged } = getEnvelopeItemPermissions(envelope, []);

  const documentsPath = formatDocumentsPath(team.url);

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

        {(isOwner || isCurrentTeamDocument) && !isComplete && (
          <DropdownMenuItem asChild>
            <Link href={toHref(`${documentsPath}/${envelope.id}/edit`)}>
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
          envelopeId={envelope.id}
          envelopeStatus={envelope.status}
          token={canManageDocument ? undefined : recipient?.token}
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
          <Link href={toHref(`${documentsPath}/${envelope.id}/logs`)}>
            <ScrollIcon size={16} className={classes.itemIcon} />
            Audit Logs
          </Link>
        </DropdownMenuItem>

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

        <EnvelopeDeleteDialog
          id={envelope.id}
          type={EnvelopeType.DOCUMENT}
          status={envelope.status}
          title={envelope.title}
          canManageDocument={canManageDocument}
          onDelete={() => {
            void router.visit(toHref(documentsPath));
          }}
          trigger={
            <DropdownMenuItem asChild disabled={isDeleted} onSelect={(e) => e.preventDefault()}>
              <div>
                <TrashIcon size={16} className={classes.itemIcon} />
                Delete
              </div>
            </DropdownMenuItem>
          }
        />

        <DropdownMenuLabel>Share</DropdownMenuLabel>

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

        <DocumentShareButton
          envelopeId={envelope.id}
          token={isOwner ? undefined : recipient?.token}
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
