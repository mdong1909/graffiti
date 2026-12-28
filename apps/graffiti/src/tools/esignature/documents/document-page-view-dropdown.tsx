import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { findAccountRecipient } from "@graffiti/shared/utils/recipients.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { Menu, Stack } from "@mantine/core";
import { DownloadSimpleIcon, ProhibitIcon, SealCheckIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { useSession } from "~/client/auth/session";
import { useCurrentTeam } from "~/client/team/team-provider";
import { DownloadFileItem, PanelMenu } from "~/tools/files/panel-menu";

import { EnvelopeCancelDialog } from "./envelope-cancel-dialog";
import { EnvelopeDownloadDialog } from "./envelope-download-dialog";
import type { TDocumentPageEnvelope } from "./records";
import { useCertificateDownload } from "./use-certificate-download";

type DocumentPageViewDropdownProps = {
  envelope: TDocumentPageEnvelope;
  /** The file's newest PDF, for a request that's neither out nor signed. */
  pdfId: string;
  /** More `Menu.Item`s, which aren't about the request. */
  children?: ReactNode;
};

/** What else can be done with a file and its request. The next thing to do is a button beside this. */
export const DocumentPageViewDropdown = ({
  envelope,
  pdfId,
  children,
}: DocumentPageViewDropdownProps) => {
  if (envelope.status === DocumentStatus.PENDING) {
    return <PendingMenu envelope={envelope}>{children}</PendingMenu>;
  }

  if (envelope.status === DocumentStatus.COMPLETED) {
    return <SignedMenu envelope={envelope}>{children}</SignedMenu>;
  }

  return (
    <PanelMenu>
      <DownloadFileItem pdfId={pdfId} />
      {children}
    </PanelMenu>
  );
};

type MenuProps = Pick<DocumentPageViewDropdownProps, "envelope" | "children">;

const PendingMenu = ({ envelope, children }: MenuProps) => {
  const { user } = useSession();
  const team = useCurrentTeam();

  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);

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
      <PanelMenu>
        <Menu.Item
          onClick={() => setOpenDialog("download")}
          leftSection={<DownloadSimpleIcon size={14} />}
        >
          Download
        </Menu.Item>
        {children}
        {canManage && (
          <Menu.Item
            color="red"
            onClick={() => setOpenDialog("cancel")}
            leftSection={<ProhibitIcon size={14} />}
          >
            Cancel request
          </Menu.Item>
        )}
      </PanelMenu>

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

const SignedMenu = ({ envelope, children }: MenuProps) => {
  const { download, isPending, error } = useCertificateDownload({
    estateId: envelope.estateId,
    envelopeId: envelope.id,
  });

  return (
    <Stack gap={6} align="flex-end">
      <PanelMenu>
        <Menu.Item
          disabled={isPending}
          leftSection={<SealCheckIcon size={14} />}
          onClick={() => void download()}
        >
          Audit certificate
        </Menu.Item>
        {children}
      </PanelMenu>
      <ControlNote>{error}</ControlNote>
    </Stack>
  );
};

type OpenDialog = "download" | "cancel";
