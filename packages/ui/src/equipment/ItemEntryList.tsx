import { changeCount, nameEntry } from "@graffiti/shared/equipment/forms.ts";
import type { ItemEntries, ItemEntry } from "@graffiti/shared/equipment/forms.ts";
import { MAX_ITEMS_AT_ONCE } from "@graffiti/shared/equipment/inputs.ts";
import { TextInput } from "@mantine/core";
import type { FieldErrors } from "react-hook-form";

import { EntryList } from "../forms/EntryList.tsx";

type ItemEntryListProps = ItemEntries & {
  /** What the tile is called, which the suggested names follow. */
  tileName: string;
  /** The number the first suggested name has. */
  startsAt?: number;
  errors: FieldErrors<ItemEntries>["items"];
  onChange: (entries: ItemEntries) => void;
};

/** A row for each item that's being added. */
export const ItemEntryList = ({
  tileName,
  startsAt = 1,
  count,
  items,
  errors,
  onChange,
}: ItemEntryListProps) => {
  const shown = count ?? 0;
  const entries = items.slice(0, shown);

  const change = (id: string, changes: Partial<ItemEntry>) =>
    onChange({
      count,
      items: items.map((entry) => (entry.id === id ? { ...entry, ...changes } : entry)),
    });

  return (
    <EntryList
      noun="item"
      entries={entries}
      onChange={(left) =>
        onChange({
          count: left.length,
          items: [...left, ...items.slice(shown)],
        })
      }
      onAdd={() => onChange(changeCount(items, shown + 1))}
      max={MAX_ITEMS_AT_ONCE}
      note={entries.length >= MAX_ITEMS_AT_ONCE && `Up to ${MAX_ITEMS_AT_ONCE} at once`}
      columns="1fr 1fr 1fr"
      isUnordered
    >
      {(entry, index) => (
        <>
          <TextInput
            aria-label="Name"
            placeholder="Name"
            maxLength={255}
            value={nameEntry(entry, tileName, startsAt + index)}
            onChange={(event) => change(entry.id, { name: event.currentTarget.value })}
            error={errors?.[index]?.name?.message}
          />
          <TextInput
            aria-label="Where"
            placeholder="Where"
            maxLength={255}
            value={entry.location}
            onChange={(event) => change(entry.id, { location: event.currentTarget.value })}
          />
          <TextInput
            aria-label="Serial number"
            placeholder="Serial number"
            maxLength={255}
            value={entry.serialNumber}
            onChange={(event) => change(entry.id, { serialNumber: event.currentTarget.value })}
          />
        </>
      )}
    </EntryList>
  );
};
