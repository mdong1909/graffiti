import { PDF_VIEWER_ERROR_MESSAGES } from "@graffiti/shared/constants/pdf-viewer-i18n.ts";
import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { getRemainingFields } from "@graffiti/shared/utils/signing-items.ts";
import { Section } from "@graffiti/ui/Section";
import { Button, Stack } from "@mantine/core";
import {
  ArrowLeftIcon,
  CloudArrowDownIcon,
  PaperclipIcon,
  ProhibitIcon,
  SidebarSimpleIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";
import { clsx } from "clsx";
import { useMemo, useRef, useState } from "react";
import { match } from "ts-pattern";

import { useCurrentEnvelopeRender } from "~/tools/esignature/viewer/envelope-render-provider";

import { EnvelopeDownloadDialog } from "../documents/envelope-download-dialog";
import { EnvelopeRendererFileSelector } from "../viewer/envelope-file-selector";
import { EnvelopePdfViewer } from "../viewer/envelope-pdf-viewer";
import { DocumentSigningAttachmentsPopover } from "./document-signing-attachments-popover";
import { DocumentSigningMobileWidget } from "./document-signing-mobile-widget";
import EnvelopeSignerForm from "./envelope-signer-form";
import { EnvelopeSignerHeader } from "./envelope-signer-header";
import { EnvelopeSignerPageRenderer } from "./envelope-signer-page-renderer";
import { EnvelopeSigningFieldGroupProvider } from "./envelope-signing-field-group-provider";
import { useRequiredEnvelopeSigningContext } from "./envelope-signing-provider";
import { EnvelopeSignerRejectDialog } from "./envelope-signing-reject-dialog";
import { SignFieldDropdownDialog } from "./fields/sign-field-dropdown-dialog";
import { SignFieldEmailDialog } from "./fields/sign-field-email-dialog";
import { SignFieldInitialsDialog } from "./fields/sign-field-initials-dialog";
import { SignFieldNameDialog } from "./fields/sign-field-name-dialog";
import { SignFieldNumberDialog } from "./fields/sign-field-number-dialog";
import { SignFieldSignatureDialog } from "./fields/sign-field-signature-dialog";
import { SignFieldTextDialog } from "./fields/sign-field-text-dialog";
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
          className={clsx(
            "embed--DocumentWidgetContainer",
            classes.sidebar,
            isSidebarCollapsed && classes.sidebarCollapsed,
          )}
        >
          {isSidebarCollapsed && (
            <div className={classes.expandRow}>
              <Button
                variant="subtle"
                color="gray"
                className={classes.iconButton}
                aria-label="Expand sidebar"
                onClick={() => setIsSidebarCollapsed(false)}
              >
                <SidebarSimpleIcon size={18} />
              </Button>
            </div>
          )}

          <div
            className={clsx(classes.sidebarBody, isSidebarCollapsed && classes.sidebarBodyHidden)}
          >
            <Section
              title={match(recipient.role)
                .with(RecipientRole.VIEWER, () => <>View Document</>)
                .with(RecipientRole.SIGNER, () => <>Sign Document</>)
                .with(RecipientRole.APPROVER, () => <>Approve Document</>)
                .with(RecipientRole.ASSISTANT, () => <>Assist Document</>)
                .otherwise(() => null)}
              action={
                <Button
                  variant="subtle"
                  color="gray"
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

              <div className={clsx("embed--DocumentWidgetContent", classes.widgetContent)}>
                <EnvelopeSignerForm />
              </div>
            </Section>

            <Section title="Actions" className={clsx("embed--Actions", classes.actions)}>
              <Stack gap={2}>
                <DocumentSigningAttachmentsPopover
                  envelopeId={envelope.id}
                  token={recipient.token}
                  trigger={
                    <Button
                      variant="subtle"
                      color="gray"
                      size="xs"
                      className={classes.actionButton}
                    >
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
                    <Button
                      variant="subtle"
                      color="gray"
                      size="xs"
                      className={classes.actionButton}
                    >
                      <CloudArrowDownIcon size={16} />
                      Download PDF
                    </Button>
                  }
                />

                <EnvelopeSignerRejectDialog
                  trigger={
                    <Button
                      variant="subtle"
                      color="gray"
                      size="xs"
                      className={classes.actionButton}
                      data-danger
                    >
                      <ProhibitIcon size={16} />
                      Reject Document
                    </Button>
                  }
                />
              </Stack>
            </Section>

            <div className={clsx("embed--DocumentWidgetFooter", classes.sidebarFooter)}>
              <Button
                component={Link}
                href="/"
                variant="subtle"
                color="gray"
                size="xs"
                className={classes.actionButton}
              >
                <ArrowLeftIcon size={16} />
                Return
              </Button>
            </div>
          </div>
        </div>

        <div
          className={clsx("embed--DocumentContainer", classes.documentContainer)}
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
            <div className={clsx("embed--DocumentViewer", classes.viewer)}>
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
