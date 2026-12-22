import { PDF_VIEWER_ERROR_MESSAGES } from "@graffiti/shared/constants/pdf-viewer-i18n.ts";
import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { getRemainingFields } from "@graffiti/shared/utils/signing-items.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { Section } from "@graffiti/ui/primitives/section";
import { useCurrentEnvelopeRender } from "@graffiti/ui/providers/envelope-render-provider";
import { Stack } from "@mantine/core";
import {
  ArrowLeftIcon,
  CloudArrowDownIcon,
  PaperclipIcon,
  ProhibitIcon,
  SidebarSimpleIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useMemo, useRef, useState } from "react";
import { match } from "ts-pattern";

import { EnvelopeDownloadDialog } from "~/components/dialogs/envelope-download-dialog";
import { SignFieldDropdownDialog } from "~/components/dialogs/sign-field-dropdown-dialog";
import { SignFieldEmailDialog } from "~/components/dialogs/sign-field-email-dialog";
import { SignFieldInitialsDialog } from "~/components/dialogs/sign-field-initials-dialog";
import { SignFieldNameDialog } from "~/components/dialogs/sign-field-name-dialog";
import { SignFieldNumberDialog } from "~/components/dialogs/sign-field-number-dialog";
import { SignFieldSignatureDialog } from "~/components/dialogs/sign-field-signature-dialog";
import { SignFieldTextDialog } from "~/components/dialogs/sign-field-text-dialog";
import { EnvelopeSignerPageRenderer } from "~/components/general/envelope-signing/envelope-signer-page-renderer";
import { EnvelopeSigningFieldGroupProvider } from "~/components/general/envelope-signing/envelope-signing-field-group-provider";
import { EnvelopePdfViewer } from "~/components/general/pdf-viewer/envelope-pdf-viewer";

import { DocumentSigningAttachmentsPopover } from "../document-signing/document-signing-attachments-popover";
import { EnvelopeRendererFileSelector } from "../envelope-editor/envelope-file-selector";
import EnvelopeSignerForm from "../envelope-signing/envelope-signer-form";
import { EnvelopeSignerHeader } from "../envelope-signing/envelope-signer-header";
import { EnvelopeSignerRejectDialog } from "../envelope-signing/envelope-signing-reject-dialog";
import { DocumentSigningMobileWidget } from "./document-signing-mobile-widget";
import { useRequiredEnvelopeSigningContext } from "./envelope-signing-provider";
import { SigningProgress } from "./signing-progress";

import classes from "./document-signing-page-view.module.css";

export const DocumentSigningPageViewV2 = () => {
  const { envelopeItems, currentEnvelopeItem } = useCurrentEnvelopeRender();

  const scrollableContainerRef = useRef<HTMLDivElement>(null);

  const {
    envelope,
    recipient,
    recipientFields,
    recipientFieldsRemaining,
    requiredRecipientFields,
    selectedAssistantRecipientFields,
  } = useRequiredEnvelopeSigningContext();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  /**
   * The fields still to be filled in for the current recipient or selected assistant
   * recipient. Includes both optional and required fields.
   */
  const remainingFields = useMemo(() => {
    const fields =
      recipient.role === RecipientRole.ASSISTANT
        ? selectedAssistantRecipientFields
        : recipientFields;

    return getRemainingFields(fields);
  }, [recipient.role, recipientFields, selectedAssistantRecipientFields]);

  return (
    <div className={classes.root}>
      <SignFieldEmailDialog.Root />
      <SignFieldTextDialog.Root />
      <SignFieldNumberDialog.Root />
      <SignFieldNameDialog.Root />
      <SignFieldInitialsDialog.Root />
      <SignFieldDropdownDialog.Root />
      <SignFieldSignatureDialog.Root />

      <EnvelopeSignerHeader />

      {/* Main Content Area */}
      <div className={classes.main}>
        {/* Left Section - Step Navigation */}
        <div
          className={cn(
            "embed--DocumentWidgetContainer",
            classes.sidebar,
            isSidebarCollapsed && classes.sidebarCollapsed,
          )}
        >
          {isSidebarCollapsed && (
            <div className={classes.expandRow}>
              <Button
                variant="ghost"
                className={classes.iconButton}
                aria-label="Expand sidebar"
                onClick={() => setIsSidebarCollapsed(false)}
              >
                <SidebarSimpleIcon size={18} />
              </Button>
            </div>
          )}

          <div className={cn(classes.sidebarBody, isSidebarCollapsed && classes.sidebarBodyHidden)}>
            <Section
              title={match(recipient.role)
                .with(RecipientRole.VIEWER, () => <>View Document</>)
                .with(RecipientRole.SIGNER, () => <>Sign Document</>)
                .with(RecipientRole.APPROVER, () => <>Approve Document</>)
                .with(RecipientRole.ASSISTANT, () => <>Assist Document</>)
                .otherwise(() => null)}
              action={
                <Button
                  variant="ghost"
                  className={classes.iconButton}
                  aria-label="Collapse sidebar"
                  onClick={() => setIsSidebarCollapsed(true)}
                >
                  <SidebarSimpleIcon size={18} />
                </Button>
              }
              className={classes.section}
            >
              <SigningProgress
                remaining={recipientFieldsRemaining.length}
                required={requiredRecipientFields.length}
              />

              <div className={cn("embed--DocumentWidgetContent", classes.widgetContent)}>
                <EnvelopeSignerForm />
              </div>
            </Section>

            <Section title="Actions" className={cn("embed--Actions", classes.actions)}>
              <Stack gap={2}>
                <DocumentSigningAttachmentsPopover
                  envelopeId={envelope.id}
                  token={recipient.token}
                  trigger={
                    <Button variant="ghost" size="sm" className={classes.actionButton}>
                      <PaperclipIcon size={16} />
                      Attachments
                    </Button>
                  }
                />

                <EnvelopeDownloadDialog
                  envelopeId={envelope.id}
                  envelopeStatus={envelope.status}
                  envelopeItems={envelope.envelopeItems}
                  token={recipient.token}
                  trigger={
                    <Button variant="ghost" size="sm" className={classes.actionButton}>
                      <CloudArrowDownIcon size={16} />
                      Download PDF
                    </Button>
                  }
                />

                <EnvelopeSignerRejectDialog
                  trigger={
                    <Button variant="ghost" size="sm" className={classes.actionButton} data-danger>
                      <ProhibitIcon size={16} />
                      Reject Document
                    </Button>
                  }
                />
              </Stack>
            </Section>

            <div className={cn("embed--DocumentWidgetFooter", classes.sidebarFooter)}>
              <Button asChild variant="ghost" size="sm" className={classes.actionButton}>
                <Link href="/">
                  <ArrowLeftIcon size={16} />
                  Return
                </Link>
              </Button>
            </div>
          </div>
        </div>

        <div
          className={cn("embed--DocumentContainer", classes.documentContainer)}
          ref={scrollableContainerRef}
        >
          <div className={classes.documentColumn}>
            {/* Horizontal envelope item selector */}
            {envelopeItems.length > 1 && (
              <EnvelopeRendererFileSelector
                fields={remainingFields}
                className={classes.fileSelector}
              />
            )}

            {/* Document View */}
            <div className={cn("embed--DocumentViewer", classes.viewer)}>
              {currentEnvelopeItem ? (
                <EnvelopeSigningFieldGroupProvider>
                  <EnvelopePdfViewer
                    key={currentEnvelopeItem.id}
                    customPageRenderer={EnvelopeSignerPageRenderer}
                    scrollParentRef={scrollableContainerRef}
                    errorMessage={PDF_VIEWER_ERROR_MESSAGES.signing}
                    toolbar={["zoom"]}
                    // Todo: Content - Decide how to manage zooming on mobile.
                    toolbarClassName={classes.toolbar}
                  />
                </EnvelopeSigningFieldGroupProvider>
              ) : (
                <div className={classes.noDocument}>
                  <p>No document selected</p>
                </div>
              )}

              {/* Mobile widget - Additional padding to allow users to scroll */}
              <div className={classes.mobileWidget}>
                <DocumentSigningMobileWidget />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
