import { RecipientRole } from "@graffiti/db/enums";
import { cn } from "@graffiti/ui/lib/utils";
import { Badge } from "@graffiti/ui/primitives/badge";
import { Button } from "@graffiti/ui/primitives/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@graffiti/ui/primitives/dropdown-menu";
import { Separator } from "@graffiti/ui/primitives/separator";
import { CloudArrowDownIcon, ProhibitIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { match } from "ts-pattern";

import { EnvelopeDownloadDialog } from "~/components/dialogs/envelope-download-dialog";
import { BrandingLogo } from "~/components/general/branding-logo";

import { BrandingLogoIcon } from "../branding-logo-icon";
import { useRequiredEnvelopeSigningContext } from "../document-signing/envelope-signing-provider";
import { formatFieldsRemaining } from "../document-signing/signing-progress";
import { EnvelopeSignerCompleteDialog } from "./envelope-signing-complete-dialog";
import { EnvelopeSignerRejectDialog } from "./envelope-signing-reject-dialog";

import classes from "./envelope-signer-header.module.css";

export const EnvelopeSignerHeader = () => {
  const { envelopeData, envelope, recipientFieldsRemaining, recipient } =
    useRequiredEnvelopeSigningContext();

  const hasCustomBrandingLogo =
    envelopeData.settings.brandingEnabled && Boolean(envelopeData.settings.brandingLogo);

  return (
    <nav className={cn("embed--DocumentWidgetHeader", classes.header)}>
      {/* Left side - Logo and title */}
      <div className={classes.brand}>
        {hasCustomBrandingLogo ? (
          <img
            src={`/api/branding/logo/team/${envelope.teamId}`}
            alt={`${envelope.team.name}'s Logo`}
            className={classes.logo}
          />
        ) : (
          <Link href="/" className={classes.logoLink}>
            <BrandingLogo className={classes.logoFull} />
            <BrandingLogoIcon className={classes.logoIcon} />
          </Link>
        )}

        <h1 title={envelope.title} className={classes.mobileTitle}>
          {envelope.title}
        </h1>

        <Separator orientation="vertical" className={classes.divider} />

        <div className={classes.titleGroup}>
          <h1 className={classes.title}>{envelope.title}</h1>

          <Badge variant="neutral">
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

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          Actions
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end">
        <EnvelopeDownloadDialog
          envelopeId={envelope.id}
          envelopeStatus={envelope.status}
          envelopeItems={envelope.envelopeItems}
          token={recipient.token}
          trigger={
            <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
              <div>
                <CloudArrowDownIcon size={14} className={classes.menuIcon} />
                Download PDF
              </div>
            </DropdownMenuItem>
          }
        />

        <EnvelopeSignerRejectDialog
          trigger={
            <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
              <div>
                <ProhibitIcon size={14} className={classes.menuIcon} />
                Reject
              </div>
            </DropdownMenuItem>
          }
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
