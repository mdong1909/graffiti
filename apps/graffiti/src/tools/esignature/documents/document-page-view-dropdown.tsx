import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { ActionIcon, Menu } from "@mantine/core";
import {
  ClockCounterClockwiseIcon,
  CopyIcon,
  DotsThreeIcon,
  DownloadSimpleIcon,
  GearIcon,
  LinkSimpleIcon,
  ScrollIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useState } from "react";

import { useSession } from "~/client/auth/session";
import { useCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";
import { formatFileEditPath } from "~/tools/files/paths";

import type { DocumentAction } from "./document-actions";
import { getDocumentActions } from "./document-actions";
import { DocumentLogsDialog } from "./document-logs-dialog";
import { DocumentRecipientLinkCopyDialog } from "./document-recipient-link-copy-dialog";
import { EnvelopeCancelDialog } from "./envelope-cancel-dialog";
import { EnvelopeDownloadDialog } from "./envelope-download-dialog";
import { EnvelopeDuplicateDialog } from "./envelope-duplicate-dialog";
import { EnvelopeRedistributeDialog } from "./envelope-redistribute-dialog";
import type { TDocumentPageEnvelope } from "./records";

export type DocumentPageViewDropdownProps = {
  envelope: TDocumentPageEnvelope;
};

/** What else can be done with a file's request. Editing a draft and deleting the file are the panel's own. */
export const DocumentPageViewDropdown = ({ envelope }: DocumentPageViewDropdownProps) => {
  const { user } = useSession();

  const team = useCurrentTeam();

  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);

  // The dialogs stand beside the menu rather than in it: what's in a menu goes when it closes.
  const dialogProps = (dialog: OpenDialog) => ({
    open: openDialog === dialog,
    onOpenChange: (open: boolean) => setOpenDialog(open ? dialog : null),
  });

  const recipient = envelope.recipients.find((recipient) => recipient.email === user.email);

  const isEstateDocument = envelope.teamId === team.id;
  const canManage =
    hasPermission(team.currentTeamRole, "esignature.send") &&
    (envelope.userId === user.id || isEstateDocument);

  const actions = getDocumentActions({ status: envelope.status, canManage });
  const has = (action: DocumentAction) => actions.includes(action);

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

          {has("resend") && (
            <Menu.Item
              onClick={() => setOpenDialog("resend")}
              leftSection={<ClockCounterClockwiseIcon size={14} />}
            >
              Resend
            </Menu.Item>
          )}

          {has("links") && (
            <Menu.Item
              onClick={() => setOpenDialog("links")}
              leftSection={<LinkSimpleIcon size={14} />}
            >
              Signing Links
            </Menu.Item>
          )}

          {has("setup") && (
            <Menu.Item
              component={Link}
              href={toHref(formatFileEditPath(envelope.fileId))}
              leftSection={<GearIcon size={14} />}
            >
              View setup
            </Menu.Item>
          )}

          {has("download") && (
            <Menu.Item
              onClick={() => setOpenDialog("download")}
              leftSection={<DownloadSimpleIcon size={14} />}
            >
              Download
            </Menu.Item>
          )}

          <Menu.Item onClick={() => setOpenDialog("logs")} leftSection={<ScrollIcon size={14} />}>
            Audit Logs
          </Menu.Item>

          {has("duplicate") && (
            <Menu.Item
              onClick={() => setOpenDialog("duplicate")}
              leftSection={<CopyIcon size={14} />}
            >
              Duplicate
            </Menu.Item>
          )}

          {has("cancel") && (
            <Menu.Item
              onClick={() => setOpenDialog("cancel")}
              leftSection={<XCircleIcon size={14} />}
            >
              Cancel
            </Menu.Item>
          )}
        </Menu.Dropdown>
      </Menu>

      <EnvelopeDownloadDialog
        envelopeId={envelope.id}
        envelopeStatus={envelope.status}
        token={isEstateDocument ? undefined : recipient?.token}
        envelopeItems={envelope.envelopeItems}
        {...dialogProps("download")}
      />

      <DocumentLogsDialog envelope={envelope} userId={user.id} {...dialogProps("logs")} />

      {canManage && (
        <>
          <EnvelopeDuplicateDialog envelopeId={envelope.id} {...dialogProps("duplicate")} />
          <EnvelopeCancelDialog
            id={envelope.id}
            title={envelope.title}
            {...dialogProps("cancel")}
          />
          <DocumentRecipientLinkCopyDialog
            recipients={envelope.recipients}
            {...dialogProps("links")}
          />
          <EnvelopeRedistributeDialog envelope={envelope} {...dialogProps("resend")} />
        </>
      )}
    </>
  );
};

type OpenDialog = "download" | "duplicate" | "cancel" | "links" | "logs" | "resend";
