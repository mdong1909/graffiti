import type { RecipientRole } from '@graffiti/db/enums';
import { SendStatus } from '@graffiti/db/enums';
import type { Field } from '@graffiti/db/types';
import { RECIPIENT_ROLES_DESCRIPTION, DISPLAYED_SIGNING_ROLES } from '@graffiti/lib/constants/recipient-roles';
import type { TRecipientLite } from '@graffiti/lib/types/recipient';
import { canRecipientFieldsBeModified } from '@graffiti/lib/utils/recipients';
import { getRecipientColorStyles } from '@graffiti/ui/lib/recipient-color-classes';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from '@graffiti/ui/primitives/command';
import { Popover, PopoverContent, PopoverTrigger } from '@graffiti/ui/primitives/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@graffiti/ui/primitives/tooltip';
import { CaretUpDownIcon, CheckIcon, InfoIcon } from '@phosphor-icons/react';
import { useCallback, useState } from 'react';
import { sortBy } from 'remeda';

import classes from './envelope-recipient-selector.module.css';

export interface EnvelopeRecipientSelectorProps {
  className?: string;
  selectedRecipient: TRecipientLite | null;
  onSelectedRecipientChange: (recipient: TRecipientLite) => void;
  recipients: Array<TRecipientLite>;
  fields: Array<Field>;
  align?: 'center' | 'end' | 'start';
}

export const EnvelopeRecipientSelector = ({
  className,
  selectedRecipient,
  onSelectedRecipientChange,
  recipients,
  fields,
  align = 'start',
}: EnvelopeRecipientSelectorProps) => {
  const [showRecipientsSelector, setShowRecipientsSelector] = useState(false);

  const getRecipientLabel = useCallback(
    (recipient: TRecipientLite) => extractRecipientLabel(recipient, recipients),
    [recipients],
  );

  return (
    <Popover open={showRecipientsSelector} onOpenChange={setShowRecipientsSelector}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          className={cn(
            classes.trigger,
            getRecipientColorStyles(recipients.findIndex((r) => r.id === selectedRecipient?.id)).comboBoxTrigger,
            className,
          )}
        >
          {selectedRecipient && <span className={classes.triggerLabel}>{getRecipientLabel(selectedRecipient)}</span>}

          <CaretUpDownIcon className={classes.triggerIcon} size={16} />
        </Button>
      </PopoverTrigger>

      <PopoverContent className={classes.popover} align={align}>
        <EnvelopeRecipientSelectorCommand
          fields={fields}
          selectedRecipient={selectedRecipient}
          onSelectedRecipientChange={(recipient) => {
            onSelectedRecipientChange(recipient);
            setShowRecipientsSelector(false);
          }}
          recipients={recipients}
        />
      </PopoverContent>
    </Popover>
  );
};

interface EnvelopeRecipientSelectorCommandProps {
  className?: string;
  selectedRecipient: TRecipientLite | null;
  onSelectedRecipientChange: (recipient: TRecipientLite) => void;
  recipients: Array<TRecipientLite>;
  fields: Array<Field>;
  placeholder?: string;
}

export const EnvelopeRecipientSelectorCommand = ({
  className,
  selectedRecipient,
  onSelectedRecipientChange,
  recipients,
  fields,
  placeholder,
}: EnvelopeRecipientSelectorCommandProps) => {
  const recipientsByRole = useCallback(() => {
    const recipientsByRole: Record<RecipientRole, Array<TRecipientLite>> = {
      CC: [],
      VIEWER: [],
      SIGNER: [],
      APPROVER: [],
      ASSISTANT: [],
    };

    recipients.forEach((recipient) => {
      recipientsByRole[recipient.role].push(recipient);
    });

    return recipientsByRole;
  }, [recipients]);

  const recipientsByRoleToDisplay = useCallback(() => {
    const roles = recipientsByRole();

    return DISPLAYED_SIGNING_ROLES.map((role): [RecipientRole, Array<TRecipientLite>] => [
      role,
      sortBy(roles[role], [(r) => r.signingOrder || Number.MAX_SAFE_INTEGER, 'asc'], [(r) => r.id, 'asc']),
    ]);
  }, [recipientsByRole]);

  const isRecipientDisabled = useCallback(
    (recipientId: number) => {
      const recipient = recipients.find((r) => r.id === recipientId);
      const recipientFields = fields.filter((f) => f.recipientId === recipientId);

      return !recipient || !canRecipientFieldsBeModified(recipient, recipientFields);
    },
    [fields, recipients],
  );

  const getRecipientLabel = useCallback(
    (recipient: TRecipientLite) => extractRecipientLabel(recipient, recipients),
    [recipients],
  );

  return (
    <Command value={selectedRecipient ? selectedRecipient.id.toString() : undefined} className={className}>
      <CommandInput placeholder={placeholder} />

      <CommandEmpty>
        <span className={classes.empty}>No recipient matching this description was found.</span>
      </CommandEmpty>

      {recipientsByRoleToDisplay().map(([role, roleRecipients], roleIndex) => (
        <CommandGroup key={roleIndex}>
          <div className={classes.roleHeading}>{RECIPIENT_ROLES_DESCRIPTION[role].roleNamePlural}</div>

          {roleRecipients.length === 0 && (
            <div key={`${role}-empty`} className={classes.roleEmpty}>
              No recipients with this role
            </div>
          )}

          {roleRecipients.map((recipient) => (
            <CommandItem
              key={recipient.id}
              data-sent={recipient.sendStatus === SendStatus.SENT || undefined}
              data-locked={isRecipientDisabled(recipient.id) || undefined}
              className={cn(
                classes.item,
                getRecipientColorStyles(recipients.findIndex((r) => r.id === recipient.id)).comboBoxItem,
              )}
              onSelect={() => {
                if (!isRecipientDisabled(recipient.id)) {
                  onSelectedRecipientChange(recipient);
                }
              }}
            >
              <span data-selected={recipient.id === selectedRecipient?.id || undefined} className={classes.itemLabel}>
                {getRecipientLabel(recipient)}
              </span>

              <div className={classes.itemStatus}>
                {!isRecipientDisabled(recipient.id) ? (
                  <CheckIcon
                    aria-hidden={recipient.id !== selectedRecipient?.id}
                    data-selected={recipient.id === selectedRecipient?.id || undefined}
                    className={classes.check}
                    size={16}
                  />
                ) : (
                  <Tooltip>
                    <TooltipTrigger disabled={false}>
                      <InfoIcon className={classes.infoIcon} size={16} />
                    </TooltipTrigger>

                    <TooltipContent className={classes.tooltip}>
                      This document has already been sent to this recipient. You can no longer edit this recipient.
                    </TooltipContent>
                  </Tooltip>
                )}
              </div>
            </CommandItem>
          ))}
        </CommandGroup>
      ))}
    </Command>
  );
};

const extractRecipientLabel = (recipient: TRecipientLite, recipients: Array<TRecipientLite>) => {
  if (recipient.name && recipient.email) {
    return `${recipient.name} (${recipient.email})`;
  }

  if (recipient.name) {
    return recipient.name;
  }

  if (recipient.email) {
    return recipient.email;
  }

  // Since objects are basically pointers we can use `indexOf` rather than `findIndex`
  const index = recipients.indexOf(recipient);

  return `Recipient ${index + 1}`;
};
