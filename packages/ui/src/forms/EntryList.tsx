import { ActionIcon, Button, Group, Text } from "@mantine/core";
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, TrashIcon } from "@phosphor-icons/react";
import type { CSSProperties, ReactNode } from "react";

import { Section } from "../Section.tsx";

import classes from "./EntryList.module.css";

type EntryListProps<Entry extends { id: string | number }> = {
  /** What one entry is, "person", for the buttons' names. */
  noun: string;
  entries: ReadonlyArray<Entry>;
  /** They were put in another order, or one was removed. */
  onChange: (entries: ReadonlyArray<Entry>) => void;
  onAdd: () => void;
  /** The fewest it can hold. */
  min?: number;
  /** The most it can hold. Without it there's no limit. */
  max?: number;
  /** The fields' widths side by side, as `grid-template-columns`. They stack on a phone. */
  columns: string;
  /** Their order means nothing, so they aren't numbered and can't be moved. */
  isUnordered?: boolean;
  /** Beside the button that adds one: another way to add them. */
  action?: ReactNode;
  /** After the button that adds one, "2 to sign". */
  note?: ReactNode;
  /** One entry's fields, each with an `aria-label`. */
  children: (entry: Entry, index: number) => ReactNode;
};

/** Things asked for more than once, like who signs, each in a row of open fields that can be moved, unless their order means nothing, or removed. */
export const EntryList = <Entry extends { id: string | number }>({
  noun,
  entries,
  onChange,
  onAdd,
  min = 1,
  max = Infinity,
  columns,
  isUnordered = false,
  action,
  note,
  children,
}: EntryListProps<Entry>) => (
  <Section card>
    {entries.map((entry, index) => (
      <div
        key={entry.id}
        className={classes.entry}
        data-unordered={isUnordered || undefined}
        role="group"
        aria-label={`${noun} ${index + 1}`}
      >
        {!isUnordered && <span className={classes.number}>{index + 1}</span>}
        <div className={classes.fields} style={getFieldsStyle(columns)}>
          {children(entry, index)}
        </div>
        <Group gap={0} wrap="nowrap" mt={4}>
          {!isUnordered && (
            <>
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label={`Move ${noun} ${index + 1} up`}
                disabled={index === 0}
                onClick={() => onChange(moveEntry(entries, index, -1))}
              >
                <ArrowUpIcon size={16} />
              </ActionIcon>
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label={`Move ${noun} ${index + 1} down`}
                disabled={index === entries.length - 1}
                onClick={() => onChange(moveEntry(entries, index, 1))}
              >
                <ArrowDownIcon size={16} />
              </ActionIcon>
            </>
          )}
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={`Remove ${noun} ${index + 1}`}
            disabled={entries.length <= min}
            onClick={() => onChange(entries.filter((each) => each.id !== entry.id))}
          >
            <TrashIcon size={16} />
          </ActionIcon>
        </Group>
      </div>
    ))}
    <Group className={classes.add} justify="space-between">
      <Group gap="xs">
        <Button
          size="compact-sm"
          variant="subtle"
          leftSection={<PlusIcon size={14} />}
          disabled={entries.length >= max}
          onClick={onAdd}
        >
          Add {noun}
        </Button>
        {action}
      </Group>
      {note && (
        <Text size="xs" c="dimmed">
          {note}
        </Text>
      )}
    </Group>
  </Section>
);

const moveEntry = <Entry,>(entries: ReadonlyArray<Entry>, index: number, step: number) => {
  const next = [...entries];

  next.splice(index + step, 0, ...next.splice(index, 1));

  return next;
};

const getFieldsStyle = (columns: string): CSSProperties & Record<"--entry-columns", string> => ({
  "--entry-columns": columns,
});
