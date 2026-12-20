import type { TDocumentEmailSettings } from '@documenso/lib/types/document-email';
import { DocumentEmailEvents } from '@documenso/lib/types/document-email';
import { Tooltip, TooltipContent, TooltipTrigger } from '@documenso/ui/primitives/tooltip';
import { InfoIcon } from 'lucide-react';

import { cn } from '../../lib/utils';
import { Checkbox } from '../../primitives/checkbox';

type Value = TDocumentEmailSettings;

type DocumentEmailCheckboxesProps = {
  value: Value;
  onChange: (value: Value) => void;
  className?: string;
  hiddenEvents?: ReadonlyArray<DocumentEmailEvents>;
};

export const DocumentEmailCheckboxes = ({ value, onChange, className, hiddenEvents }: DocumentEmailCheckboxesProps) => {
  const isHidden = (event: DocumentEmailEvents) => hiddenEvents?.includes(event) ?? false;

  return (
    <div className={cn('space-y-3', className)}>
      {!isHidden(DocumentEmailEvents.RecipientSigned) && (
        <div className="flex flex-row items-center">
          <Checkbox
            id={DocumentEmailEvents.RecipientSigned}
            className="h-5 w-5"
            checked={value.recipientSigned}
            onCheckedChange={(checked) =>
              onChange({ ...value, [DocumentEmailEvents.RecipientSigned]: Boolean(checked) })
            }
          />

          <label
            className="ml-2 flex flex-row items-center text-muted-foreground text-sm"
            htmlFor={DocumentEmailEvents.RecipientSigned}
          >
            Email the owner when a recipient signs
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon className="mx-2 h-4 w-4" />
              </TooltipTrigger>

              <TooltipContent className="max-w-md space-y-2 p-4 text-foreground">
                <h2>
                  <strong>Recipient signed email</strong>
                </h2>

                <p>This email is sent to the document owner when a recipient has signed the document.</p>
              </TooltipContent>
            </Tooltip>
          </label>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.RecipientSigningRequest) && (
        <div className="flex flex-row items-center">
          <Checkbox
            id={DocumentEmailEvents.RecipientSigningRequest}
            className="h-5 w-5"
            checked={value.recipientSigningRequest}
            onCheckedChange={(checked) =>
              onChange({ ...value, [DocumentEmailEvents.RecipientSigningRequest]: Boolean(checked) })
            }
          />

          <label
            className="ml-2 flex flex-row items-center text-muted-foreground text-sm"
            htmlFor={DocumentEmailEvents.RecipientSigningRequest}
          >
            Email recipients with a signing request
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon className="mx-2 h-4 w-4" />
              </TooltipTrigger>

              <TooltipContent className="max-w-md space-y-2 p-4 text-foreground">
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
        <div className="flex flex-row items-center">
          <Checkbox
            id={DocumentEmailEvents.RecipientRemoved}
            className="h-5 w-5"
            checked={value.recipientRemoved}
            onCheckedChange={(checked) =>
              onChange({ ...value, [DocumentEmailEvents.RecipientRemoved]: Boolean(checked) })
            }
          />

          <label
            className="ml-2 flex flex-row items-center text-muted-foreground text-sm"
            htmlFor={DocumentEmailEvents.RecipientRemoved}
          >
            Email recipients when they're removed from a pending document
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon className="mx-2 h-4 w-4" />
              </TooltipTrigger>

              <TooltipContent className="max-w-md space-y-2 p-4 text-foreground">
                <h2>
                  <strong>Recipient removed email</strong>
                </h2>

                <p>This email is sent to the recipient if they are removed from a pending document.</p>
              </TooltipContent>
            </Tooltip>
          </label>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.DocumentPending) && (
        <div className="flex flex-row items-center">
          <Checkbox
            id={DocumentEmailEvents.DocumentPending}
            className="h-5 w-5"
            checked={value.documentPending}
            onCheckedChange={(checked) =>
              onChange({ ...value, [DocumentEmailEvents.DocumentPending]: Boolean(checked) })
            }
          />

          <label
            className="ml-2 flex flex-row items-center text-muted-foreground text-sm"
            htmlFor={DocumentEmailEvents.DocumentPending}
          >
            Email the signer if the document is still pending
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon className="mx-2 h-4 w-4" />
              </TooltipTrigger>

              <TooltipContent className="max-w-md space-y-2 p-4 text-foreground">
                <h2>
                  <strong>Document pending email</strong>
                </h2>

                <p>
                  This email will be sent to the recipient who has just signed the document, if there are still other
                  recipients who have not signed yet.
                </p>
              </TooltipContent>
            </Tooltip>
          </label>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.DocumentCompleted) && (
        <div className="flex flex-row items-center">
          <Checkbox
            id={DocumentEmailEvents.DocumentCompleted}
            className="h-5 w-5"
            checked={value.documentCompleted}
            onCheckedChange={(checked) =>
              onChange({ ...value, [DocumentEmailEvents.DocumentCompleted]: Boolean(checked) })
            }
          />

          <label
            className="ml-2 flex flex-row items-center text-muted-foreground text-sm"
            htmlFor={DocumentEmailEvents.DocumentCompleted}
          >
            Email recipients when the document is completed
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon className="mx-2 h-4 w-4" />
              </TooltipTrigger>

              <TooltipContent className="max-w-md space-y-2 p-4 text-foreground">
                <h2>
                  <strong>Document completed email</strong>
                </h2>

                <p>This will be sent to all recipients once the document has been fully completed.</p>
              </TooltipContent>
            </Tooltip>
          </label>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.DocumentDeleted) && (
        <div className="flex flex-row items-center">
          <Checkbox
            id={DocumentEmailEvents.DocumentDeleted}
            className="h-5 w-5"
            checked={value.documentDeleted}
            onCheckedChange={(checked) =>
              onChange({ ...value, [DocumentEmailEvents.DocumentDeleted]: Boolean(checked) })
            }
          />

          <label
            className="ml-2 flex flex-row items-center text-muted-foreground text-sm"
            htmlFor={DocumentEmailEvents.DocumentDeleted}
          >
            Email recipients when a pending document is deleted
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon className="mx-2 h-4 w-4" />
              </TooltipTrigger>

              <TooltipContent className="max-w-md space-y-2 p-4 text-foreground">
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
        <div className="flex flex-row items-center">
          <Checkbox
            id={DocumentEmailEvents.OwnerDocumentCompleted}
            className="h-5 w-5"
            checked={value.ownerDocumentCompleted}
            onCheckedChange={(checked) =>
              onChange({ ...value, [DocumentEmailEvents.OwnerDocumentCompleted]: Boolean(checked) })
            }
          />

          <label
            className="ml-2 flex flex-row items-center text-muted-foreground text-sm"
            htmlFor={DocumentEmailEvents.OwnerDocumentCompleted}
          >
            Email the owner when the document is completed
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon className="mx-2 h-4 w-4" />
              </TooltipTrigger>

              <TooltipContent className="max-w-md space-y-2 p-4 text-foreground">
                <h2>
                  <strong>Document completed email</strong>
                </h2>

                <p>This will be sent to the document owner once the document has been fully completed.</p>
              </TooltipContent>
            </Tooltip>
          </label>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.OwnerDocumentCreated) && (
        <div className="flex flex-row items-center">
          <Checkbox
            id={DocumentEmailEvents.OwnerDocumentCreated}
            className="h-5 w-5"
            checked={value.ownerDocumentCreated}
            onCheckedChange={(checked) =>
              onChange({ ...value, [DocumentEmailEvents.OwnerDocumentCreated]: Boolean(checked) })
            }
          />

          <label
            className="ml-2 flex flex-row items-center text-muted-foreground text-sm"
            htmlFor={DocumentEmailEvents.OwnerDocumentCreated}
          >
            Email the owner when a document is created from a direct template
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon className="mx-2 h-4 w-4" />
              </TooltipTrigger>

              <TooltipContent className="max-w-md space-y-2 p-4 text-foreground">
                <h2>
                  <strong>Document created from direct template email</strong>
                </h2>

                <p>
                  This email is sent to the document owner when a recipient creates a document via a direct template
                  link.
                </p>
              </TooltipContent>
            </Tooltip>
          </label>
        </div>
      )}

      {!isHidden(DocumentEmailEvents.OwnerRecipientExpired) && (
        <div className="flex flex-row items-center">
          <Checkbox
            id={DocumentEmailEvents.OwnerRecipientExpired}
            className="h-5 w-5"
            checked={value.ownerRecipientExpired}
            onCheckedChange={(checked) =>
              onChange({ ...value, [DocumentEmailEvents.OwnerRecipientExpired]: Boolean(checked) })
            }
          />

          <label
            className="ml-2 flex flex-row items-center text-muted-foreground text-sm"
            htmlFor={DocumentEmailEvents.OwnerRecipientExpired}
          >
            Send recipient expired email to the owner
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon className="mx-2 h-4 w-4" />
              </TooltipTrigger>

              <TooltipContent className="max-w-md space-y-2 p-4 text-foreground">
                <h2>
                  <strong>Recipient expired email</strong>
                </h2>

                <p>This will be sent to the document owner when a recipient's signing window has expired.</p>
              </TooltipContent>
            </Tooltip>
          </label>
        </div>
      )}
    </div>
  );
};
