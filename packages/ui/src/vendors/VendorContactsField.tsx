import { findContactProblem, isBlankContact } from "@graffiti/shared/vendors/inputs.ts";
import type { VendorContact } from "@graffiti/shared/vendors/vendor.ts";
import { ActionIcon, Box, Button, Text, TextInput } from "@mantine/core";
import { PencilSimpleIcon, PlusIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";

import { AccountAvatar } from "../AccountAvatar.tsx";
import { Section } from "../Section.tsx";

import classes from "./VendorContactsField.module.css";

type VendorContactsFieldProps = {
  contacts: ReadonlyArray<VendorContact>;
  onChange: (contacts: Array<VendorContact>) => void;
  max: number;
  /** Saving was tried, so each one that can't be saved opens and says why. */
  showsProblems?: boolean;
};

/** A vendor's contacts as rows to read, each opening its own fields to change it, one at a time. */
export const VendorContactsField = ({
  contacts,
  onChange,
  max,
  showsProblems = false,
}: VendorContactsFieldProps) => {
  // A new vendor starts with an empty one, ready to fill in without taking the focus from the vendor's name.
  const [openId, setOpenId] = useState(() => contacts.find(isBlankContact)?.id ?? null);
  const [takesFocus, setTakesFocus] = useState(false);
  const [checkedId, setCheckedId] = useState<string | null>(null);
  const [closedId, setClosedId] = useState<string | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const opened = contacts.find(({ id }) => id === openId);

  /** Closes the open one and opens another, unless what's typed in the open one has to be put right first. */
  const open = (next: VendorContact | null) => {
    if (opened && findContactProblem(opened)) {
      setCheckedId(opened.id);

      return;
    }

    const isAdded = next !== null && !contacts.includes(next);
    const kept = contacts.filter((contact) => contact === next || !isBlankContact(contact));

    if (isAdded || kept.length < contacts.length) {
      onChange(isAdded ? [...kept, next] : kept);
    }

    if (next === null && opened && isBlankContact(opened)) {
      addButton.current?.focus();
    }

    setClosedId(next === null ? openId : null);
    setCheckedId(null);
    setTakesFocus(true);
    setOpenId(next?.id ?? null);
  };

  return (
    <Section card>
      {contacts.map((contact, index) => {
        const problem =
          showsProblems || checkedId === contact.id ? findContactProblem(contact) : undefined;

        return contact.id === openId || problem ? (
          <ContactFields
            key={contact.id}
            contact={contact}
            number={index + 1}
            problem={problem}
            takesFocus={takesFocus && contact.id === openId}
            onChange={(changed) => {
              // It stays open once what was wrong with it is put right.
              setOpenId(contact.id);
              onChange(contacts.map((each) => (each.id === changed.id ? changed : each)));
            }}
            onRemove={() => {
              addButton.current?.focus();
              onChange(contacts.filter(({ id }) => id !== contact.id));
            }}
            onDone={() => open(null)}
          />
        ) : (
          <ContactRow
            key={contact.id}
            contact={contact}
            takesFocus={contact.id === closedId}
            onEdit={() => open(contact)}
          />
        );
      })}
      <Box px={14} py={8}>
        <Button
          ref={addButton}
          size="compact-sm"
          variant="subtle"
          leftSection={<PlusIcon size={14} />}
          disabled={contacts.length >= max}
          onClick={() => open(makeContact())}
        >
          Add contact
        </Button>
      </Box>
    </Section>
  );
};

type ContactRowProps = {
  contact: VendorContact;
  /** Its fields were just closed, so the keyboard carries on from here. */
  takesFocus: boolean;
  onEdit: () => void;
};

const ContactRow = ({ contact, takesFocus, onEdit }: ContactRowProps) => {
  const { name, role, email, phone } = contact;
  const title = name || email || phone;
  const details = [email, phone].filter((part) => part !== "" && part !== title);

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
          {details.join(" · ") || (name === "" ? "No name yet" : "No email or phone yet")}
        </Text>
      </Box>
      <ActionIcon
        variant="subtle"
        color="gray"
        aria-label={`Edit ${title}`}
        autoFocus={takesFocus}
        onClick={onEdit}
      >
        <PencilSimpleIcon size={16} />
      </ActionIcon>
    </div>
  );
};

type ContactFieldsProps = {
  contact: VendorContact;
  number: number;
  problem: ReturnType<typeof findContactProblem>;
  takesFocus: boolean;
  onChange: (contact: VendorContact) => void;
  onRemove: () => void;
  onDone: () => void;
};

const ContactFields = ({
  contact,
  number,
  problem,
  takesFocus,
  onChange,
  onRemove,
  onDone,
}: ContactFieldsProps) => (
  <div className={classes.fields}>
    {CONTACT_FIELDS.map(({ part, label, type, maxLength }) => (
      <TextInput
        key={part}
        type={type}
        label={label}
        aria-label={`Contact ${number} ${label.toLowerCase()}`}
        autoFocus={takesFocus && part === "name"}
        maxLength={maxLength}
        value={contact[part]}
        error={problem?.part === part && problem.message}
        onChange={(event) => onChange({ ...contact, [part]: event.currentTarget.value })}
        onKeyDown={(event) => {
          // Alone it finishes this contact. With Ctrl or ⌘ it saves the vendor, as in its other fields.
          if (
            event.key === "Enter" &&
            !event.metaKey &&
            !event.ctrlKey &&
            !event.nativeEvent.isComposing
          ) {
            event.preventDefault();
            onDone();
          }
        }}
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

export const makeContact = (): VendorContact => ({
  id: crypto.randomUUID(),
  name: "",
  role: "",
  email: "",
  phone: "",
});

const CONTACT_FIELDS = [
  { part: "name", label: "Name", type: "text", maxLength: 255 },
  { part: "role", label: "Role", type: "text", maxLength: 255 },
  { part: "email", label: "Email", type: "email", maxLength: 254 },
  { part: "phone", label: "Phone", type: "tel", maxLength: 50 },
] as const;
