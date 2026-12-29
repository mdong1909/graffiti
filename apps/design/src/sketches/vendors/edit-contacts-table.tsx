import { FormSection } from "@graffiti/ui/FormSection";
import { ActionIcon, Button, Text, TextInput } from "@mantine/core";
import { PlusIcon, XIcon } from "@phosphor-icons/react";

import type { SketchInfo } from "../sketch";
import { CONTACT_FIELDS, makeContact, useContactEntries } from "./parts/contact-entries";
import { EditPanel } from "./parts/edit-panel";
import { MoreActions } from "./parts/more-actions";

import classes from "./edit-contacts-table.module.css";

export const sketch: SketchInfo = {
  title: "One line each",
  summary:
    "A small table with a heading over each column, and one line of fields for each contact. Everything can be changed at once, without opening anything.",
  tradeOff:
    "Long emails and roles are cut off in their boxes, and on a phone each contact still takes two lines.",
  status: "proposed",
  alternativesFor: "Edit panel: contacts",
  order: 32,
};

export const Sketch = () => <EditPanel contacts={<Contacts />} actions={<MoreActions />} />;

const Contacts = () => {
  const { contacts, add, change, remove } = useContactEntries();

  return (
    <FormSection title="Contacts">
      <div className={classes.table}>
        <div className={classes.headings} aria-hidden>
          {CONTACT_FIELDS.map(({ part, label }) => (
            <Text key={part} size="xs" c="dimmed">
              {label}
            </Text>
          ))}
        </div>
        {contacts.map((contact, index) => (
          <div key={contact.id} className={classes.row}>
            {CONTACT_FIELDS.map(({ part, label, type }) => (
              <TextInput
                key={part}
                size="xs"
                type={type}
                aria-label={`Contact ${index + 1} ${label.toLowerCase()}`}
                placeholder={label}
                title={contact[part]}
                value={contact[part]}
                onChange={(event) => change(contact.id, { [part]: event.currentTarget.value })}
              />
            ))}
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label={`Remove contact ${index + 1}`}
              onClick={() => remove(contact.id)}
            >
              <XIcon size={16} />
            </ActionIcon>
          </div>
        ))}
        <div>
          <Button
            size="compact-sm"
            variant="subtle"
            leftSection={<PlusIcon size={14} />}
            onClick={() => add(makeContact())}
          >
            Add contact
          </Button>
        </div>
      </div>
    </FormSection>
  );
};
