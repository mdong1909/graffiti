import { FormSection } from "@graffiti/ui/FormSection";
import { Section } from "@graffiti/ui/Section";
import { Button, Group, Text, Textarea } from "@mantine/core";
import { useState } from "react";

import type { SketchInfo } from "../sketch";
import { makeContact, useContactEntries } from "./parts/contact-entries";
import { ContactForm, ContactRow } from "./parts/contact-rows";
import { EditPanel } from "./parts/edit-panel";
import { MoreActions } from "./parts/more-actions";
import { readContact } from "./parts/read-contact";

export const sketch: SketchInfo = {
  title: "Paste to add",
  summary:
    "The same rows as B, but adding is one box: type or paste a name, role, email and phone, as from an email signature, and it’s sorted into its parts. Try “Alex Example, Technician, alex@example.com, 5550 0123”.",
  tradeOff:
    "It guesses, so an unusual signature can land in the wrong field and need the pencil afterwards.",
  status: "proposed",
  alternativesFor: "Edit panel: contacts",
  order: 33,
};

export const Sketch = () => <EditPanel contacts={<Contacts />} actions={<MoreActions />} />;

const Contacts = () => {
  const { contacts, add, change, remove } = useContactEntries();
  const [openId, setOpenId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const found = readContact(text);
  const parts = [found.name, found.role, found.email, found.phone].filter(Boolean);

  const addTyped = () => {
    if (parts.length === 0) {
      return;
    }

    add({ ...makeContact(), ...found });
    setText("");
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
              onDone={() => setOpenId(null)}
            />
          ) : (
            <ContactRow key={contact.id} contact={contact} onEdit={() => setOpenId(contact.id)} />
          ),
        )}
      </Section>
      <Group gap="xs" align="flex-start" wrap="nowrap">
        <Textarea
          flex={1}
          autosize
          minRows={1}
          maxRows={5}
          aria-label="Add a contact"
          placeholder="Name, role, email, phone"
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              addTyped();
            }
          }}
        />
        <Button variant="default" disabled={parts.length === 0} onClick={addTyped}>
          Add
        </Button>
      </Group>
      {parts.length > 0 && (
        <Text size="xs" c="dimmed">
          {`Adds ${parts.join(" · ")}`}
        </Text>
      )}
    </FormSection>
  );
};
