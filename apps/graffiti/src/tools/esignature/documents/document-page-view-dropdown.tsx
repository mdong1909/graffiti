import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { findAccountRecipient } from "@graffiti/shared/utils/recipients.ts";
import { ActionIcon, Menu } from "@mantine/core";
import { DotsThreeIcon, DownloadSimpleIcon, XCircleIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { useSession } from "~/client/auth/session";
import { useCurrentTeam } from "~/client/team/team-provider";

import { EnvelopeCancelDialog } from "./envelope-cancel-dialog";
import { EnvelopeDownloadDialog } from "./envelope-download-dialog";
import type { TDocumentPageEnvelope } from "./records";

type DocumentPageViewDropdownProps = {
  envelope: TDocumentPageEnvelope;
};

/**
 * What else can be done with a request that's out for signing. At any other status everything is a button in the panel
 * already, so there's no menu.
 */
export const DocumentPageViewDropdown = ({ envelope }: DocumentPageViewDropdownProps) => {
  const { user } = useSession();

  const team = useCurrentTeam();

  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);

  if (envelope.status !== DocumentStatus.PENDING) {
    return null;
  }

  // The dialogs stand beside the menu rather than in it: what's in a menu goes when it closes.
  const dialogProps = (dialog: OpenDialog) => ({
    open: openDialog === dialog,
    onOpenChange: (open: boolean) => setOpenDialog(open ? dialog : null),
  });

  const recipient = findAccountRecipient({
    recipients: envelope.recipients,
    userId: user.id,
    userEmail: user.email,
  });

  const isEstateDocument = envelope.estateId === team.id;
  const canManage =
    hasPermission(team.access, "esignature.send") &&
    (envelope.userId === user.id || isEstateDocument);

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
          <Menu.Item
            onClick={() => setOpenDialog("download")}
            leftSection={<DownloadSimpleIcon size={14} />}
          >
            Download
          </Menu.Item>

          {canManage && (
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

      {canManage && (
        <EnvelopeCancelDialog id={envelope.id} title={envelope.title} {...dialogProps("cancel")} />
      )}
    </>
  );
};

type OpenDialog = "download" | "cancel";
