import type { TDocumentEmailSettings } from "@graffiti/shared/types/document-email.ts";
import { DocumentEmailEvents } from "@graffiti/shared/types/document-email.ts";
import { Tooltip, TooltipContent, TooltipTrigger } from "@graffiti/ui/primitives/tooltip";
import { InfoIcon } from "@phosphor-icons/react";

import { cn } from "../../lib/utils";
import { Checkbox } from "../../primitives/checkbox";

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
    <div className={cn(classes.root, className)}>
      {!isHidden(DocumentEmailEvents.RecipientSigned) && (
        <div className={classes.row}>
          <Checkbox
            id={DocumentEmailEvents.RecipientSigned}
            checked={value.recipientSigned}
            onCheckedChange={(checked) =>
              onChange({ ...value, [DocumentEmailEvents.RecipientSigned]: Boolean(checked) })
            }
          />

          <label className={classes.label} htmlFor={DocumentEmailEvents.RecipientSigned}>
            Email the owner when a recipient signs
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon size={16} className={tooltipClasses.infoIcon} />
              </TooltipTrigger>

              <TooltipContent className={tooltipClasses.tooltip}>
                <h2>
                  <strong>Recipient signed email</strong>
                </h2>

                <p>
                  This email is sent to the document owner when a recipient has signed the document.
                </p>
              </TooltipContent>
            </Tooltip>
          </label>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.RecipientSigningRequest) && (
        <div className={classes.row}>
          <Checkbox
            id={DocumentEmailEvents.RecipientSigningRequest}
            checked={value.recipientSigningRequest}
            onCheckedChange={(checked) =>
              onChange({
                ...value,
                [DocumentEmailEvents.RecipientSigningRequest]: Boolean(checked),
              })
            }
          />

          <label className={classes.label} htmlFor={DocumentEmailEvents.RecipientSigningRequest}>
            Email recipients with a signing request
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon size={16} className={tooltipClasses.infoIcon} />
              </TooltipTrigger>

              <TooltipContent className={tooltipClasses.tooltip}>
                <h2>
                  <strong>Recipient signing request email</strong>
                </h2>

                <p>This email is sent to the recipient requesting them to sign the document.</p>
              </TooltipContent>
            </Tooltip>
          </label>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.RecipientRemoved) && (
        <div className={classes.row}>
          <Checkbox
            id={DocumentEmailEvents.RecipientRemoved}
            checked={value.recipientRemoved}
            onCheckedChange={(checked) =>
              onChange({ ...value, [DocumentEmailEvents.RecipientRemoved]: Boolean(checked) })
            }
          />

          <label className={classes.label} htmlFor={DocumentEmailEvents.RecipientRemoved}>
            Email recipients when they're removed from a pending document
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon size={16} className={tooltipClasses.infoIcon} />
              </TooltipTrigger>

              <TooltipContent className={tooltipClasses.tooltip}>
                <h2>
                  <strong>Recipient removed email</strong>
                </h2>

                <p>
                  This email is sent to the recipient if they are removed from a pending document.
                </p>
              </TooltipContent>
            </Tooltip>
          </label>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.DocumentPending) && (
        <div className={classes.row}>
          <Checkbox
            id={DocumentEmailEvents.DocumentPending}
            checked={value.documentPending}
            onCheckedChange={(checked) =>
              onChange({ ...value, [DocumentEmailEvents.DocumentPending]: Boolean(checked) })
            }
          />

          <label className={classes.label} htmlFor={DocumentEmailEvents.DocumentPending}>
            Email the signer if the document is still pending
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon size={16} className={tooltipClasses.infoIcon} />
              </TooltipTrigger>

              <TooltipContent className={tooltipClasses.tooltip}>
                <h2>
                  <strong>Document pending email</strong>
                </h2>

                <p>
                  This email will be sent to the recipient who has just signed the document, if
                  there are still other recipients who have not signed yet.
                </p>
              </TooltipContent>
            </Tooltip>
          </label>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.DocumentCompleted) && (
        <div className={classes.row}>
          <Checkbox
            id={DocumentEmailEvents.DocumentCompleted}
            checked={value.documentCompleted}
            onCheckedChange={(checked) =>
              onChange({ ...value, [DocumentEmailEvents.DocumentCompleted]: Boolean(checked) })
            }
          />

          <label className={classes.label} htmlFor={DocumentEmailEvents.DocumentCompleted}>
            Email recipients when the document is completed
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon size={16} className={tooltipClasses.infoIcon} />
              </TooltipTrigger>

              <TooltipContent className={tooltipClasses.tooltip}>
                <h2>
                  <strong>Document completed email</strong>
                </h2>

                <p>
                  This will be sent to all recipients once the document has been fully completed.
                </p>
              </TooltipContent>
            </Tooltip>
          </label>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.DocumentDeleted) && (
        <div className={classes.row}>
          <Checkbox
            id={DocumentEmailEvents.DocumentDeleted}
            checked={value.documentDeleted}
            onCheckedChange={(checked) =>
              onChange({ ...value, [DocumentEmailEvents.DocumentDeleted]: Boolean(checked) })
            }
          />

          <label className={classes.label} htmlFor={DocumentEmailEvents.DocumentDeleted}>
            Email recipients when a pending document is deleted
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon size={16} className={tooltipClasses.infoIcon} />
              </TooltipTrigger>

              <TooltipContent className={tooltipClasses.tooltip}>
                <h2>
                  <strong>Document deleted email</strong>
                </h2>

                <p>This will be sent to all recipients if a pending document has been deleted.</p>
              </TooltipContent>
            </Tooltip>
          </label>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.OwnerDocumentCompleted) && (
        <div className={classes.row}>
          <Checkbox
            id={DocumentEmailEvents.OwnerDocumentCompleted}
            checked={value.ownerDocumentCompleted}
            onCheckedChange={(checked) =>
              onChange({ ...value, [DocumentEmailEvents.OwnerDocumentCompleted]: Boolean(checked) })
            }
          />

          <label className={classes.label} htmlFor={DocumentEmailEvents.OwnerDocumentCompleted}>
            Email the owner when the document is completed
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon size={16} className={tooltipClasses.infoIcon} />
              </TooltipTrigger>

              <TooltipContent className={tooltipClasses.tooltip}>
                <h2>
                  <strong>Document completed email</strong>
                </h2>

                <p>
                  This will be sent to the document owner once the document has been fully
                  completed.
                </p>
              </TooltipContent>
            </Tooltip>
          </label>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.OwnerDocumentCreated) && (
        <div className={classes.row}>
          <Checkbox
            id={DocumentEmailEvents.OwnerDocumentCreated}
            checked={value.ownerDocumentCreated}
            onCheckedChange={(checked) =>
              onChange({ ...value, [DocumentEmailEvents.OwnerDocumentCreated]: Boolean(checked) })
            }
          />

          <label className={classes.label} htmlFor={DocumentEmailEvents.OwnerDocumentCreated}>
            Email the owner when a document is created from a direct template
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon size={16} className={tooltipClasses.infoIcon} />
              </TooltipTrigger>

              <TooltipContent className={tooltipClasses.tooltip}>
                <h2>
                  <strong>Document created from direct template email</strong>
                </h2>

                <p>
                  This email is sent to the document owner when a recipient creates a document via a
                  direct template link.
                </p>
              </TooltipContent>
            </Tooltip>
          </label>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.OwnerRecipientExpired) && (
        <div className={classes.row}>
          <Checkbox
            id={DocumentEmailEvents.OwnerRecipientExpired}
            checked={value.ownerRecipientExpired}
            onCheckedChange={(checked) =>
              onChange({ ...value, [DocumentEmailEvents.OwnerRecipientExpired]: Boolean(checked) })
            }
          />

          <label className={classes.label} htmlFor={DocumentEmailEvents.OwnerRecipientExpired}>
            Send recipient expired email to the owner
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon size={16} className={tooltipClasses.infoIcon} />
              </TooltipTrigger>

              <TooltipContent className={tooltipClasses.tooltip}>
                <h2>
                  <strong>Recipient expired email</strong>
                </h2>

                <p>
                  This will be sent to the document owner when a recipient's signing window has
                  expired.
                </p>
              </TooltipContent>
            </Tooltip>
          </label>
        </div>
      )}
    </div>
  );
};
