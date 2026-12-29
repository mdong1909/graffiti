import { EntryList } from "@graffiti/ui/forms/EntryList";
import { FormSection } from "@graffiti/ui/FormSection";
import { TextInput } from "@mantine/core";

import { CONTACT_FIELDS, makeContact, useContactEntries } from "./contact-entries";

/** Every contact as four open fields, as the app has them. */
export const ContactFieldsList = () => {
  const { contacts, setContacts, add, change } = useContactEntries();

  return (
    <FormSection title="Contacts">
      <EntryList
        noun="contact"
        entries={contacts}
        onChange={setContacts}
        onAdd={() => add(makeContact())}
        min={0}
        columns="1fr 1fr"
        isUnordered
      >
        {(contact, index) =>
          CONTACT_FIELDS.map(({ part, label, type }) => (
            <TextInput
              key={part}
              type={type}
              aria-label={`Contact ${index + 1} ${label.toLowerCase()}`}
              placeholder={label}
              value={contact[part]}
              onChange={(event) => change(contact.id, { [part]: event.currentTarget.value })}
            />
          ))
        }
      </EntryList>
    </FormSection>
  );
};
