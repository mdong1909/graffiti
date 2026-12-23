import type { TDocumentEmailSettings } from "@graffiti/shared/types/document-email.ts";
import { DocumentEmailEvents } from "@graffiti/shared/types/document-email.ts";
import { HelpTip } from "@graffiti/ui/HelpTip";
import { Checkbox } from "@mantine/core";
import { InfoIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";

import classes from "./document-email-checkboxes.module.css";
import tooltipClasses from "./settings-tooltip.module.css";

type Value = TDocumentEmailSettings;

type DocumentEmailCheckboxesProps = {
  value: Value;
  onChange: (value: Value) => void;
  className?: string;
  hiddenEvents?: ReadonlyArray<DocumentEmailEvents>;
};

export const DocumentEmailCheckboxes = ({
  value,
  onChange,
  className,
  hiddenEvents,
}: DocumentEmailCheckboxesProps) => {
  const isHidden = (event: DocumentEmailEvents) => hiddenEvents?.includes(event) ?? false;

  return (
    <div className={clsx(classes.root, className)}>
      {!isHidden(DocumentEmailEvents.RecipientSigned) && (
        <div className={classes.row}>
          <Checkbox
            id={DocumentEmailEvents.RecipientSigned}
            checked={value.recipientSigned}
            onChange={(event) =>
              onChange({
                ...value,
                [DocumentEmailEvents.RecipientSigned]: event.currentTarget.checked,
              })
            }
            label="Email the owner when a recipient signs"
          />
          <HelpTip label="About recipient signed email" icon={InfoIcon} size={16}>
            <div className={tooltipClasses.tooltip}>
              <h2>
                <strong>Recipient signed email</strong>
              </h2>

              <p>
                This email is sent to the document owner when a recipient has signed the document.
              </p>
            </div>
          </HelpTip>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.RecipientSigningRequest) && (
        <div className={classes.row}>
          <Checkbox
            id={DocumentEmailEvents.RecipientSigningRequest}
            checked={value.recipientSigningRequest}
            onChange={(event) =>
              onChange({
                ...value,
                [DocumentEmailEvents.RecipientSigningRequest]: event.currentTarget.checked,
              })
            }
            label="Email recipients with a signing request"
          />
          <HelpTip label="About recipient signing request email" icon={InfoIcon} size={16}>
            <div className={tooltipClasses.tooltip}>
              <h2>
                <strong>Recipient signing request email</strong>
              </h2>

              <p>This email is sent to the recipient requesting them to sign the document.</p>
            </div>
          </HelpTip>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.DocumentPending) && (
        <div className={classes.row}>
          <Checkbox
            id={DocumentEmailEvents.DocumentPending}
            checked={value.documentPending}
            onChange={(event) =>
              onChange({
                ...value,
                [DocumentEmailEvents.DocumentPending]: event.currentTarget.checked,
              })
            }
            label="Email the signer if the document is still pending"
          />
          <HelpTip label="About document pending email" icon={InfoIcon} size={16}>
            <div className={tooltipClasses.tooltip}>
              <h2>
                <strong>Document pending email</strong>
              </h2>

              <p>
                This email will be sent to the recipient who has just signed the document, if there
                are still other recipients who have not signed yet.
              </p>
            </div>
          </HelpTip>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.DocumentCompleted) && (
        <div className={classes.row}>
          <Checkbox
            id={DocumentEmailEvents.DocumentCompleted}
            checked={value.documentCompleted}
            onChange={(event) =>
              onChange({
                ...value,
                [DocumentEmailEvents.DocumentCompleted]: event.currentTarget.checked,
              })
            }
            label="Email recipients when the document is completed"
          />
          <HelpTip label="About document completed email" icon={InfoIcon} size={16}>
            <div className={tooltipClasses.tooltip}>
              <h2>
                <strong>Document completed email</strong>
              </h2>

              <p>This will be sent to all recipients once the document has been fully completed.</p>
            </div>
          </HelpTip>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.DocumentDeleted) && (
        <div className={classes.row}>
          <Checkbox
            id={DocumentEmailEvents.DocumentDeleted}
            checked={value.documentDeleted}
            onChange={(event) =>
              onChange({
                ...value,
                [DocumentEmailEvents.DocumentDeleted]: event.currentTarget.checked,
              })
            }
            label="Email recipients when a pending document is cancelled"
          />
          <HelpTip label="About document cancelled email" icon={InfoIcon} size={16}>
            <div className={tooltipClasses.tooltip}>
              <h2>
                <strong>Document cancelled email</strong>
              </h2>

              <p>This will be sent to all recipients if a pending document has been cancelled.</p>
            </div>
          </HelpTip>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.OwnerDocumentCompleted) && (
        <div className={classes.row}>
          <Checkbox
            id={DocumentEmailEvents.OwnerDocumentCompleted}
            checked={value.ownerDocumentCompleted}
            onChange={(event) =>
              onChange({
                ...value,
                [DocumentEmailEvents.OwnerDocumentCompleted]: event.currentTarget.checked,
              })
            }
            label="Email the owner when the document is completed"
          />
          <HelpTip label="About document completed email" icon={InfoIcon} size={16}>
            <div className={tooltipClasses.tooltip}>
              <h2>
                <strong>Document completed email</strong>
              </h2>

              <p>
                This will be sent to the document owner once the document has been fully completed.
              </p>
            </div>
          </HelpTip>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.OwnerDocumentCreated) && (
        <div className={classes.row}>
          <Checkbox
            id={DocumentEmailEvents.OwnerDocumentCreated}
            checked={value.ownerDocumentCreated}
            onChange={(event) =>
              onChange({
                ...value,
                [DocumentEmailEvents.OwnerDocumentCreated]: event.currentTarget.checked,
              })
            }
            label="Email the owner when a document is created from a direct template"
          />
          <HelpTip
            label="About document created from direct template email"
            icon={InfoIcon}
            size={16}
          >
            <div className={tooltipClasses.tooltip}>
              <h2>
                <strong>Document created from direct template email</strong>
              </h2>

              <p>
                This email is sent to the document owner when a recipient creates a document via a
                direct template link.
              </p>
            </div>
          </HelpTip>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.OwnerRecipientExpired) && (
        <div className={classes.row}>
          <Checkbox
            id={DocumentEmailEvents.OwnerRecipientExpired}
            checked={value.ownerRecipientExpired}
            onChange={(event) =>
              onChange({
                ...value,
                [DocumentEmailEvents.OwnerRecipientExpired]: event.currentTarget.checked,
              })
            }
            label="Send recipient expired email to the owner"
          />
          <HelpTip label="About recipient expired email" icon={InfoIcon} size={16}>
            <div className={tooltipClasses.tooltip}>
              <h2>
                <strong>Recipient expired email</strong>
              </h2>

              <p>
                This will be sent to the document owner when a recipient's signing window has
                expired.
              </p>
            </div>
          </HelpTip>
        </div>
      )}
    </div>
  );
};
