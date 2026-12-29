import type { VendorContact } from "@graffiti/shared/vendors/vendor.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { ActionIcon, Box, Button, Text, TextInput } from "@mantine/core";
import { PencilSimpleIcon } from "@phosphor-icons/react";

import { CONTACT_FIELDS } from "./contact-entries";

import classes from "./contact-rows.module.css";

type ContactRowProps = {
  contact: VendorContact;
  onEdit: () => void;
};

/** A contact to read, with a button that opens its fields. */
export const ContactRow = ({ contact, onEdit }: ContactRowProps) => {
  const { name, role, email, phone } = contact;
  const title = name || email || phone;

  return (
    <div className={classes.row}>
      <AccountAvatar name={title} size={32} />
      <Box miw={0} flex={1}>
        <Text size="sm" className={classes.text}>
          <Text span inherit fw={500}>
            {title}
          </Text>
          {role !== "" && (
            <Text span inherit c="dimmed">
              {` · ${role}`}
            </Text>
          )}
        </Text>
        <Text size="xs" c="dimmed" className={classes.text}>
          {[email, phone].filter((part) => part !== "" && part !== title).join(" · ") ||
            "No name or phone yet"}
        </Text>
      </Box>
      <ActionIcon variant="subtle" color="gray" aria-label={`Edit ${title}`} onClick={onEdit}>
        <PencilSimpleIcon size={16} />
      </ActionIcon>
    </div>
  );
};

type ContactFormProps = {
  contact: VendorContact;
  onChange: (changes: Partial<VendorContact>) => void;
  onRemove: () => void;
  onDone: () => void;
};

/** The one contact that's being changed, in its row's place. */
export const ContactForm = ({ contact, onChange, onRemove, onDone }: ContactFormProps) => (
  <div className={classes.fields}>
    {CONTACT_FIELDS.map(({ part, label, type }) => (
      <TextInput
        key={part}
        type={type}
        label={label}
        autoFocus={part === "name"}
        value={contact[part]}
        onChange={(event) => onChange({ [part]: event.currentTarget.value })}
      />
    ))}
    <div className={classes.done}>
      <Button variant="subtle" color="gray" size="xs" onClick={onRemove}>
        Remove
      </Button>
      <Button variant="default" size="xs" onClick={onDone}>
        Done
      </Button>
    </div>
  </div>
);
