import { RecipientRole } from '@graffiti/db/enums';
import { useCurrentEnvelopeRender } from '@graffiti/lib/client-only/providers/envelope-render-provider';
import { PDF_VIEWER_ERROR_MESSAGES } from '@graffiti/lib/constants/pdf-viewer-i18n';
import { getRemainingFields } from '@graffiti/lib/utils/signing-items';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { Separator } from '@graffiti/ui/primitives/separator';
import { Link } from '@void/react';
import { motion } from 'framer-motion';
import {
  ArrowLeftIcon,
  BanIcon,
  DownloadCloudIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PaperclipIcon,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { match } from 'ts-pattern';

import { EnvelopeDownloadDialog } from '~/components/dialogs/envelope-download-dialog';
import { SignFieldDropdownDialog } from '~/components/dialogs/sign-field-dropdown-dialog';
import { SignFieldEmailDialog } from '~/components/dialogs/sign-field-email-dialog';
import { SignFieldInitialsDialog } from '~/components/dialogs/sign-field-initials-dialog';
import { SignFieldNameDialog } from '~/components/dialogs/sign-field-name-dialog';
import { SignFieldNumberDialog } from '~/components/dialogs/sign-field-number-dialog';
import { SignFieldSignatureDialog } from '~/components/dialogs/sign-field-signature-dialog';
import { SignFieldTextDialog } from '~/components/dialogs/sign-field-text-dialog';
import { EnvelopeSignerPageRenderer } from '~/components/general/envelope-signing/envelope-signer-page-renderer';
import { EnvelopeSigningFieldGroupProvider } from '~/components/general/envelope-signing/envelope-signing-field-group-provider';
import { EnvelopePdfViewer } from '~/components/general/pdf-viewer/envelope-pdf-viewer';
import { PublicLegalLinks } from '~/components/general/public-legal-links';

import { DocumentSigningAttachmentsPopover } from '../document-signing/document-signing-attachments-popover';
import { EnvelopeRendererFileSelector } from '../envelope-editor/envelope-file-selector';
import EnvelopeSignerForm from '../envelope-signing/envelope-signer-form';
import { EnvelopeSignerHeader } from '../envelope-signing/envelope-signer-header';
import { EnvelopeSignerRejectDialog } from '../envelope-signing/envelope-signing-reject-dialog';
import { DocumentSigningMobileWidget } from './document-signing-mobile-widget';
import { useRequiredEnvelopeSigningContext } from './envelope-signing-provider';

import classes from './document-signing-page-view.module.css';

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
    const fields = recipient.role === RecipientRole.ASSISTANT ? selectedAssistantRecipientFields : recipientFields;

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
            'embed--DocumentWidgetContainer',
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
                <PanelLeftOpenIcon className={classes.icon} />
              </Button>
            </div>
          )}

          <div className={cn(classes.sidebarBody, isSidebarCollapsed && classes.sidebarBodyHidden)}>
            <div className={classes.section}>
              <h3 className={classes.heading}>
                {match(recipient.role)
                  .with(RecipientRole.VIEWER, () => <>View Document</>)
                  .with(RecipientRole.SIGNER, () => <>Sign Document</>)
                  .with(RecipientRole.APPROVER, () => <>Approve Document</>)
                  .with(RecipientRole.ASSISTANT, () => <>Assist Document</>)
                  .otherwise(() => null)}

                <div className={classes.headingActions}>
                  <span className={classes.remaining}>
                    {recipientFieldsRemaining.length === 1
                      ? '1 Field Remaining'
                      : `${recipientFieldsRemaining.length} Fields Remaining`}
                  </span>

                  <Button
                    variant="ghost"
                    className={classes.iconButton}
                    aria-label="Collapse sidebar"
                    onClick={() => setIsSidebarCollapsed(true)}
                  >
                    <PanelLeftCloseIcon className={classes.icon} />
                  </Button>
                </div>
              </h3>

              <div className={classes.progress}>
                <motion.div
                  layout="size"
                  layoutId="document-flow-container-step"
                  className={classes.progressBar}
                  style={{
                    width: `${requiredRecipientFields.length === 0 ? 100 : 100 - (100 / requiredRecipientFields.length) * (recipientFieldsRemaining.length ?? 0)}%`,
                  }}
                />
              </div>

              <div className={cn('embed--DocumentWidgetContent', classes.widgetContent)}>
                <EnvelopeSignerForm />
              </div>
            </div>

            <Separator className={classes.separator} />

            {/* Quick Actions. */}
            <div className={cn('embed--Actions', classes.actions)}>
              <h4 className={classes.actionsHeading}>Actions</h4>

              <DocumentSigningAttachmentsPopover
                envelopeId={envelope.id}
                token={recipient.token}
                trigger={
                  <Button variant="ghost" size="sm" className={classes.actionButton}>
                    <PaperclipIcon className={classes.actionIcon} />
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
                    <DownloadCloudIcon className={classes.actionIcon} />
                    Download PDF
                  </Button>
                }
              />

              <EnvelopeSignerRejectDialog
                trigger={
                  <Button variant="ghost" size="sm" className={cn(classes.actionButton, classes.rejectButton)}>
                    <BanIcon className={classes.actionIcon} />
                    Reject Document
                  </Button>
                }
              />
            </div>

            <div className={cn('embed--DocumentWidgetFooter', classes.sidebarFooter)}>
              {/* Footer of left sidebar. */}
              <div className={classes.section}>
                <Button asChild variant="ghost" className={classes.actionButton}>
                  <Link href="/">
                    <ArrowLeftIcon className={classes.actionIcon} />
                    Return
                  </Link>
                </Button>
              </div>

              <PublicLegalLinks className={classes.legalLinks} />
            </div>
          </div>
        </div>

        <div className={cn('embed--DocumentContainer', classes.documentContainer)} ref={scrollableContainerRef}>
          <div className={classes.documentColumn}>
            {/* Horizontal envelope item selector */}
            {envelopeItems.length > 1 && (
              <EnvelopeRendererFileSelector fields={remainingFields} className={classes.fileSelector} />
            )}

            {/* Document View */}
            <div className={cn('embed--DocumentViewer', classes.viewer)}>
              {currentEnvelopeItem ? (
                <EnvelopeSigningFieldGroupProvider>
                  <EnvelopePdfViewer
                    key={currentEnvelopeItem.id}
                    customPageRenderer={EnvelopeSignerPageRenderer}
                    scrollParentRef={scrollableContainerRef}
                    errorMessage={PDF_VIEWER_ERROR_MESSAGES.signing}
                    toolbar={['zoom']}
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
