import { EntryList } from "@graffiti/ui/forms/EntryList";
import { Notice } from "@graffiti/ui/Notice";
import { VendorField } from "@graffiti/ui/vendors/VendorField";
import { Button, FileButton, Stack, TextInput } from "@mantine/core";
import { UploadSimpleIcon } from "@phosphor-icons/react";
import Papa from "papaparse";
import { useRef, useState } from "react";

import { addVendors, readVendorRows } from "./read-vendor-rows";
import type { VendorInput } from "./schema";
import type { VendorChoice } from "./views";

export type VendorEntry = VendorInput & { id: string };

export const newVendorEntry = (): VendorEntry => ({
  id: crypto.randomUUID(),
  name: "",
  email: "",
});

type VendorEntriesProps = {
  entries: ReadonlyArray<VendorEntry>;
  onChange: (entries: ReadonlyArray<VendorEntry>) => void;
  /** The vendors there are to pick from. */
  choices: ReadonlyArray<VendorChoice>;
};

/** The vendors to invite, typed one by one or added from a CSV file. */
export const VendorEntries = ({ entries, onChange, choices }: VendorEntriesProps) => {
  const update = (id: string, change: Partial<VendorInput>) =>
    onChange(entries.map((entry) => (entry.id === id ? { ...entry, ...change } : entry)));

  const [problem, setProblem] = useState<string | null>(null);
  const resetFile = useRef<() => void>(null);

  const addFromFile = async (file: File | null) => {
    if (!file) {
      return;
    }

    // Or the browser says nothing when the same file is picked again, once it has been put right.
    resetFile.current?.();

    const { data } = Papa.parse<Array<string>>(await file.text());
    const read = readVendorRows(data);
    const added =
      "problem" in read
        ? read
        : addVendors(
            entries,
            read.vendors.map((vendor) => ({ id: crypto.randomUUID(), ...vendor })),
          );

    if ("problem" in added) {
      setProblem(added.problem);

      return;
    }

    setProblem(null);
    onChange(added.entries);
  };

  return (
    <Stack gap="sm">
      {problem && (
        <Notice tone="danger" onDismiss={() => setProblem(null)}>
          {problem}
        </Notice>
      )}
      <EntryList
        noun="vendor"
        entries={entries}
        onChange={onChange}
        onAdd={() => onChange([...entries, newVendorEntry()])}
        columns="1fr 1fr"
        isUnordered
        action={
          <FileButton
            resetRef={resetFile}
            accept=".csv,text/csv"
            onChange={(file) => void addFromFile(file)}
          >
            {({ onClick }) => (
              <Button
                size="compact-sm"
                variant="subtle"
                leftSection={<UploadSimpleIcon size={14} />}
                onClick={onClick}
              >
                Upload CSV
              </Button>
            )}
          </FileButton>
        }
        note="A CSV needs a company and an email in each row"
      >
        {({ id, name, email }) => (
          <>
            <VendorField
              aria-label="Vendor name"
              placeholder="Company"
              required
              vendors={choices.map((choice) => choice.name)}
              value={name}
              onChange={(typed) =>
                update(id, {
                  name: typed,
                  email: email || (choices.find((choice) => choice.name === typed)?.email ?? ""),
                })
              }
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
    </Stack>
  );
};

export const toVendors = (entries: ReadonlyArray<VendorEntry>): Array<VendorInput> =>
  entries.map(({ name, email }) => ({ name, email }));
