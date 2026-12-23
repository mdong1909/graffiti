import {
  DISPLAYED_SIGNING_ROLES,
  RECIPIENT_ROLES_DESCRIPTION,
} from "@graffiti/shared/constants/recipient-roles.ts";
import { SendStatus } from "@graffiti/shared/records/enums.ts";
import type { RecipientRole } from "@graffiti/shared/records/enums.ts";
import type { Field } from "@graffiti/shared/records/rows.ts";
import type { TRecipientLite } from "@graffiti/shared/types/recipient.ts";
import { canRecipientHaveFields } from "@graffiti/shared/utils/recipients.ts";
import { matchesSearch } from "@graffiti/shared/utils/search-match.ts";
import { HelpTip } from "@graffiti/ui/HelpTip";
import { Popover } from "@graffiti/ui/Popover";
import { Button } from "@mantine/core";
import { CaretUpDownIcon, CheckIcon, InfoIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { useCallback, useState } from "react";
import { sortBy } from "remeda";

import { SearchEmpty, SearchGroup, SearchList, SearchOption } from "~/client/ui/search-list";
import { getRecipientColorStyles } from "~/tools/esignature/viewer/recipient-color-classes";

import classes from "./envelope-recipient-selector.module.css";

export interface EnvelopeRecipientSelectorProps {
  className?: string;
  selectedRecipient: TRecipientLite | null;
  onSelectedRecipientChange: (recipient: TRecipientLite) => void;
  recipients: Array<TRecipientLite>;
  fields: Array<Field>;
  align?: "end" | "start";
}

export const EnvelopeRecipientSelector = ({
  className,
  selectedRecipient,
  onSelectedRecipientChange,
  recipients,
  fields,
  align = "start",
}: EnvelopeRecipientSelectorProps) => {
  const [showRecipientsSelector, setShowRecipientsSelector] = useState(false);

  const getRecipientLabel = useCallback(
    (recipient: TRecipientLite) => extractRecipientLabel(recipient, recipients),
    [recipients],
  );

  return (
    <Popover
      label="Select a recipient"
      position={`bottom-${align}`}
      width="target"
      opened={showRecipientsSelector}
      onChange={setShowRecipientsSelector}
    >
      <Popover.Target>
        <Button
          onClick={() => setShowRecipientsSelector(!showRecipientsSelector)}
          type="button"
          variant="default"
          role="combobox"
          className={clsx(
            classes.trigger,
            getRecipientColorStyles(recipients.findIndex((r) => r.id === selectedRecipient?.id))
              .comboBoxTrigger,
            className,
          )}
        >
          {selectedRecipient && (
            <span className={classes.triggerLabel}>{getRecipientLabel(selectedRecipient)}</span>
          )}

          <CaretUpDownIcon className={classes.triggerIcon} size={16} />
        </Button>
      </Popover.Target>

      <Popover.Dropdown className={classes.popover}>
        <EnvelopeRecipientPicker
          label="Select a recipient"
          onEscape={() => setShowRecipientsSelector(false)}
          fields={fields}
          selectedRecipient={selectedRecipient}
          onSelectedRecipientChange={(recipient) => {
            onSelectedRecipientChange(recipient);
            setShowRecipientsSelector(false);
          }}
          recipients={recipients}
        />
      </Popover.Dropdown>
    </Popover>
  );
};

type EnvelopeRecipientPickerProps = {
  /** The search box's accessible name. */
  label: string;
  selectedRecipient: TRecipientLite | null;
  onSelectedRecipientChange: (recipient: TRecipientLite) => void;
  onEscape: () => void;
  recipients: Array<TRecipientLite>;
  fields: Array<Field>;
  placeholder?: string;
  size?: "sm" | "lg";
};

/** The recipients by role, searched by name and email, for a popover or a dialog. */
export const EnvelopeRecipientPicker = ({
  label,
  selectedRecipient,
  onSelectedRecipientChange,
  onEscape,
  recipients,
  fields,
  placeholder,
  size = "sm",
}: EnvelopeRecipientPickerProps) => {
  const [query, setQuery] = useState("");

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
      sortBy(
        roles[role],
        [(r) => r.signingOrder || Number.MAX_SAFE_INTEGER, "asc"],
        [(r) => r.id, "asc"],
      ),
    ]);
  }, [recipientsByRole]);

  const isRecipientDisabled = useCallback(
    (recipientId: number) => {
      const recipient = recipients.find((r) => r.id === recipientId);

      return !recipient || !canRecipientHaveFields(recipient);
    },
    [recipients],
  );

  const getRecipientLabel = useCallback(
    (recipient: TRecipientLite) => extractRecipientLabel(recipient, recipients),
    [recipients],
  );

  const isSearching = query.trim() !== "";

  const shownRoles = recipientsByRoleToDisplay().flatMap(([role, roleRecipients]) => {
    const shownRecipients = roleRecipients.filter((recipient) =>
      matchesSearch(query, [getRecipientLabel(recipient)]),
    );

    return isSearching && shownRecipients.length === 0
      ? []
      : [{ role, recipients: shownRecipients }];
  });

  const onOptionSubmit = (value: string) => {
    const recipient = recipients.find((r) => r.id.toString() === value);

    if (recipient && !isRecipientDisabled(recipient.id)) {
      onSelectedRecipientChange(recipient);
    }
  };

  return (
    <SearchList
      size={size}
      label={label}
      placeholder={placeholder}
      query={query}
      onQueryChange={setQuery}
      onOptionSubmit={onOptionSubmit}
      onEscape={onEscape}
    >
      {shownRoles.length === 0 && (
        <SearchEmpty>No recipient matching this description was found.</SearchEmpty>
      )}

      {shownRoles.map(({ role, recipients: roleRecipients }) => (
        <SearchGroup key={role} label={RECIPIENT_ROLES_DESCRIPTION[role].roleNamePlural}>
          {roleRecipients.length === 0 && (
            <div className={classes.roleEmpty}>No recipients with this role</div>
          )}

          {roleRecipients.map((recipient) => (
            <SearchOption
              key={recipient.id}
              value={recipient.id.toString()}
              active={recipient.id === selectedRecipient?.id}
              data-sent={recipient.sendStatus === SendStatus.SENT || undefined}
              data-locked={isRecipientDisabled(recipient.id) || undefined}
              className={clsx(
                classes.item,
                getRecipientColorStyles(recipients.findIndex((r) => r.id === recipient.id))
                  .comboBoxItem,
              )}
            >
              <span
                data-selected={recipient.id === selectedRecipient?.id || undefined}
                className={classes.itemLabel}
              >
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
                  <HelpTip label="Why this recipient can’t be edited" icon={InfoIcon} size={16}>
                    This document has already been sent to this recipient. You can no longer edit
                    this recipient.
                  </HelpTip>
                )}
              </div>
            </SearchOption>
          ))}
        </SearchGroup>
      ))}
    </SearchList>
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
