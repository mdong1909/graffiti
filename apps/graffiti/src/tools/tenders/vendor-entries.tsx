import { EntryList } from "@graffiti/ui/forms/EntryList";
import { TextInput } from "@mantine/core";

import type { VendorInput } from "./schema";

export type VendorEntry = VendorInput & { id: string };

export const newVendorEntry = (): VendorEntry => ({ id: crypto.randomUUID(), name: "", email: "" });

type VendorEntriesProps = {
  entries: ReadonlyArray<VendorEntry>;
  onChange: (entries: ReadonlyArray<VendorEntry>) => void;
};

export const VendorEntries = ({ entries, onChange }: VendorEntriesProps) => {
  const update = (id: string, change: Partial<VendorInput>) =>
    onChange(entries.map((entry) => (entry.id === id ? { ...entry, ...change } : entry)));

  return (
    <EntryList
      noun="vendor"
      entries={entries}
      onChange={onChange}
      onAdd={() => onChange([...entries, newVendorEntry()])}
      columns="1fr 1fr"
    >
      {({ id, name, email }) => (
        <>
          <TextInput
            aria-label="Vendor name"
            placeholder="Company"
            required
            maxLength={255}
            value={name}
            onChange={(event) => update(id, { name: event.currentTarget.value })}
          />
          <TextInput
            type="email"
            aria-label="Vendor email"
            placeholder="Email"
            required
            maxLength={254}
            value={email}
            onChange={(event) => update(id, { email: event.currentTarget.value })}
          />
        </>
      )}
    </EntryList>
  );
};

export const toVendors = (entries: ReadonlyArray<VendorEntry>): Array<VendorInput> =>
  entries.map(({ name, email }) => ({ name, email }));

/** What is wrong that the fields can't say themselves, or null. */
export const findVendorProblem = (entries: ReadonlyArray<VendorEntry>) => {
  const emails = entries.map(({ email }) => email.trim().toLowerCase());

  return new Set(emails).size === emails.length ? null : "Two vendors have the same email.";
};
