import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { Badge } from "@graffiti/ui/Badge";
import { Button, Divider, Menu } from "@mantine/core";
import { CloudArrowDownIcon, ProhibitIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { clsx } from "clsx";
import { useState } from "react";
import { match } from "ts-pattern";

import { BrandingLogo } from "~/client/layouts/branding-logo";

import { BrandingLogoIcon } from "../../../client/layouts/branding-logo-icon";
import { EnvelopeDownloadDialog } from "../documents/envelope-download-dialog";
import { EnvelopeSignerCompleteDialog } from "./envelope-signing-complete-dialog";
import { useRequiredEnvelopeSigningContext } from "./envelope-signing-provider";
import { EnvelopeSignerRejectDialog } from "./envelope-signing-reject-dialog";
import { formatFieldsRemaining } from "./signing-progress";

import classes from "./envelope-signer-header.module.css";

export const EnvelopeSignerHeader = () => {
  const { envelope, recipientFieldsRemaining, recipient } = useRequiredEnvelopeSigningContext();

  return (
    <nav className={clsx("embed--DocumentWidgetHeader", classes.header)}>
      {/* Left side - Logo and title */}
      <div className={classes.brand}>
        <Link href="/" className={classes.logoLink}>
          <BrandingLogo className={classes.logoFull} />
          <BrandingLogoIcon className={classes.logoIcon} />
        </Link>

        <h1 title={envelope.title} className={classes.mobileTitle}>
          {envelope.title}
        </h1>

        <Divider orientation="vertical" className={classes.divider} />

        <div className={classes.titleGroup}>
          <h1 className={classes.title}>{envelope.title}</h1>

          <Badge tone="neutral">
            {match(recipient.role)
              .with(RecipientRole.VIEWER, () => <>Viewer</>)
              .with(RecipientRole.SIGNER, () => <>Signer</>)
              .with(RecipientRole.APPROVER, () => <>Approver</>)
              .with(RecipientRole.ASSISTANT, () => <>Assistant</>)
              .otherwise(() => null)}
          </Badge>
        </div>
      </div>

      {/* Right side - Desktop content */}
      <div className={classes.desktopActions}>
        <p className={classes.remaining}>
          {formatFieldsRemaining(recipientFieldsRemaining.length)}
        </p>

        <EnvelopeSignerCompleteDialog />
      </div>

      {/* Mobile Actions button */}
      <div className={classes.mobileActions}>
        <MobileDropdownMenu />
      </div>
    </nav>
  );
};

const MobileDropdownMenu = () => {
  const { envelope, recipient } = useRequiredEnvelopeSigningContext();

  const [openDialog, setOpenDialog] = useState<"download" | "reject" | null>(null);

  // The dialogs stand beside the menu rather than in it: what's in a menu goes when it closes.
  return (
    <>
      <Menu position="bottom-end">
        <Menu.Target>
          <Button variant="default" size="xs">
            Actions
          </Button>
        </Menu.Target>

        <Menu.Dropdown>
          <Menu.Item
            leftSection={<CloudArrowDownIcon size={14} />}
            onClick={() => setOpenDialog("download")}
          >
            Download PDF
          </Menu.Item>

          {envelope.documentMeta.allowDocumentRejection && (
            <Menu.Item
              leftSection={<ProhibitIcon size={14} />}
              onClick={() => setOpenDialog("reject")}
            >
              Reject
            </Menu.Item>
          )}
        </Menu.Dropdown>
      </Menu>

      <EnvelopeDownloadDialog
        envelopeId={envelope.id}
        envelopeStatus={envelope.status}
        envelopeItems={envelope.envelopeItems}
        token={recipient.token}
        open={openDialog === "download"}
        onOpenChange={(open) => setOpenDialog(open ? "download" : null)}
      />

      <EnvelopeSignerRejectDialog
        open={openDialog === "reject"}
        onOpenChange={(open) => setOpenDialog(open ? "reject" : null)}
      />
    </>
  );
};
