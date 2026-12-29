import { FormSection } from "@graffiti/ui/FormSection";
import { Section } from "@graffiti/ui/Section";
import { Box, Button } from "@mantine/core";
import { PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";

import type { SketchInfo } from "../sketch";
import { makeContact, useContactEntries } from "./parts/contact-entries";
import { ContactForm, ContactRow } from "./parts/contact-rows";
import { EditPanel } from "./parts/edit-panel";
import { MoreActions } from "./parts/more-actions";

export const sketch: SketchInfo = {
  title: "Rows to read",
  summary:
    "Each contact is a row: who they are, then their email and phone. The pencil opens that one’s fields, with labels, in its place, and only one is open at a time. Try the pencil and Add contact.",
  tradeOff: "Changing or removing a contact takes one more click.",
  status: "proposed",
  alternativesFor: "Edit panel: contacts",
  order: 31,
};

export const Sketch = () => <EditPanel contacts={<Contacts />} actions={<MoreActions />} />;

const Contacts = () => {
  const { contacts, setContacts, add, change, remove } = useContactEntries();
  const [openId, setOpenId] = useState<string | null>(null);

  const open = (id: string | null) => {
    // One left with nothing in it is dropped, as it is when the app saves.
    setContacts((current) =>
      current.filter(({ name, email, phone }) => name !== "" || email !== "" || phone !== ""),
    );
    setOpenId(id);
  };

  return (
    <FormSection title="Contacts">
      <Section card>
        {contacts.map((contact) =>
          contact.id === openId ? (
            <ContactForm
              key={contact.id}
              contact={contact}
              onChange={(changes) => change(contact.id, changes)}
              onRemove={() => remove(contact.id)}
              onDone={() => open(null)}
            />
          ) : (
            <ContactRow key={contact.id} contact={contact} onEdit={() => open(contact.id)} />
          ),
        )}
        <Box px={14} py={8}>
          <Button
            size="compact-sm"
            variant="subtle"
            leftSection={<PlusIcon size={14} />}
            // The open one is finished first, so an empty contact is never left behind as a row.
            disabled={openId !== null && contacts.some(({ id }) => id === openId)}
            onClick={() => {
              const contact = makeContact();

              add(contact);
              setOpenId(contact.id);
            }}
          >
            Add contact
          </Button>
        </Box>
      </Section>
    </FormSection>
  );
};
