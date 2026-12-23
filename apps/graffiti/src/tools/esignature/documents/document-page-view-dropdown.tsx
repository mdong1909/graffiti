import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { DocumentStatus, EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { ActionIcon, Menu } from "@mantine/core";
import {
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

import { useSession } from "~/client/auth/session";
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

export type DocumentPageViewDropdownProps = {
  envelope: TDocumentPageEnvelope;
};

export const DocumentPageViewDropdown = ({ envelope }: DocumentPageViewDropdownProps) => {
  const { user } = useSession();

  const router = useRouter();
  const team = useCurrentTeam();

  const refresh = useEnvelopeScreenRefresh();

  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);

  // The dialogs stand beside the menu rather than in it: what's in a menu goes when it closes.
  const dialogProps = (dialog: OpenDialog) => ({
    open: openDialog === dialog,
    onOpenChange: (open: boolean) => setOpenDialog(open ? dialog : null),
  });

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
    <>
      <Menu position="bottom-end" width={208}>
        <Menu.Target>
          <ActionIcon
            variant="default"
            size="input-sm"
            aria-label="More actions"
            data-testid="document-page-view-action-btn"
          >
            <DotsThreeIcon size={18} weight="bold" />
          </ActionIcon>
        </Menu.Target>

        <Menu.Dropdown>
          <Menu.Label>Action</Menu.Label>

          {canManageDocument && !isComplete && (
            <Menu.Item
              component={Link}
              href={toHref(formatDocumentEditPath(envelope.id))}
              leftSection={isDraft ? <PencilSimpleIcon size={14} /> : <EyeIcon size={14} />}
            >
              {isDraft ? "Edit" : "View setup"}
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

          <Menu.Item
            component={Link}
            href={toHref(`${formatDocumentPath(envelope.id)}/logs`)}
            leftSection={<ScrollIcon size={14} />}
          >
            Audit Logs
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

          {canManageDocument && isDraft && (
            <Menu.Item
              leftSection={<TrashIcon size={14} />}
              onClick={() => setOpenDialog("delete")}
            >
              Delete
            </Menu.Item>
          )}

          {canShare && <Menu.Label>Share</Menu.Label>}

          {canManageDocument && (
            <>
              <Menu.Item
                leftSection={<CopyIcon size={14} />}
                disabled={!isPending || isDeleted}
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
        id={envelope.id}
        initialTitle={envelope.title}
        {...dialogProps("rename")}
        onSuccess={refresh}
      />

      <EnvelopeDownloadDialog
        envelopeId={envelope.id}
        envelopeStatus={envelope.status}
        token={isCurrentTeamDocument ? undefined : recipient?.token}
        envelopeItems={envelope.envelopeItems}
        {...dialogProps("download")}
      />

      {canSend && (
        <EnvelopeDuplicateDialog
          envelopeId={envelope.id}
          envelopeType={EnvelopeType.DOCUMENT}
          {...dialogProps("duplicate")}
        />
      )}

      <EnvelopeDeleteDialog
        id={envelope.id}
        type={EnvelopeType.DOCUMENT}
        title={envelope.title}
        canManageDocument={canManageDocument}
        onDelete={() => {
          void router.visit(ESIGNATURE_PATH);
        }}
        {...dialogProps("delete")}
      />

      {canManageDocument && (
        <>
          <EnvelopeCancelDialog
            id={envelope.id}
            title={envelope.title}
            {...dialogProps("cancel")}
          />
          <DocumentRecipientLinkCopyDialog
            recipients={envelope.recipients}
            {...dialogProps("links")}
          />
          <EnvelopeRedistributeDialog
            envelope={envelope}
            envelopeType={EnvelopeType.DOCUMENT}
            {...dialogProps("resend")}
          />
        </>
      )}

      {canShare && (
        <DocumentShareButton
          envelopeId={envelope.id}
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
