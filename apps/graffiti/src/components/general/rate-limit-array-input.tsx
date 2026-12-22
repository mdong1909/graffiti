import { RATE_LIMIT_WINDOW_REGEX } from "@graffiti/lib/types/subscription";
import { Button } from "@graffiti/ui/primitives/button";
import { Input } from "@graffiti/ui/primitives/input";
import { Group, Stack, Text } from "@mantine/core";
import { PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { useState } from "react";

import classes from "./rate-limit-array-input.module.css";

type RateLimitEntryValue = { window: string; max: number };

type RateLimitArrayInputProps = {
  value: Array<RateLimitEntryValue>;
  onChange: (value: Array<RateLimitEntryValue>) => void;
  disabled?: boolean;
};

const EMPTY_ENTRY: RateLimitEntryValue = { window: "", max: 0 };

/** A row counts as "started" once either field has input; fully-empty rows are dropped on commit. */
const hasEntryInput = (entry: RateLimitEntryValue) => entry.window.trim() !== "" || entry.max > 0;

/** Keep in-progress rows; drop rows that are completely empty. */
const persistEntries = (entries: Array<RateLimitEntryValue>) => {
  return entries.flatMap((entry) => {
    const trimmed = { ...entry, window: entry.window.trim() };

    return hasEntryInput(trimmed) ? [trimmed] : [];
  });
};

export const RateLimitArrayInput = ({ value, onChange, disabled }: RateLimitArrayInputProps) => {
  const [draftEntry, setDraftEntry] = useState<RateLimitEntryValue | null>(null);

  const entries = draftEntry ? [...value, draftEntry] : value.length ? value : [EMPTY_ENTRY];

  const getWindowError = (entry: RateLimitEntryValue, index: number) => {
    const window = entry.window.trim();

    if (!hasEntryInput(entry)) {
      return null;
    }

    if (window === "") {
      return "Enter a window, e.g. 5m";
    }

    if (!RATE_LIMIT_WINDOW_REGEX.test(window)) {
      return "Use a duration with a unit, e.g. 5m, 1h, or 24h";
    }

    const isDuplicateWindow = entries.some((otherEntry, otherIndex) => {
      return otherIndex !== index && otherEntry.window.trim() === window;
    });

    return isDuplicateWindow ? "Use a unique window for each rate limit" : null;
  };

  const getMaxError = (entry: RateLimitEntryValue) => {
    if (!hasEntryInput(entry)) {
      return null;
    }

    return entry.max > 0 ? null : "Enter a max request count greater than 0";
  };

  const updateEntry = (index: number, patch: Partial<RateLimitEntryValue>) => {
    if (index >= value.length) {
      const nextDraftEntry = { ...(draftEntry ?? EMPTY_ENTRY), ...patch };

      if (hasEntryInput(nextDraftEntry)) {
        onChange(persistEntries([...value, nextDraftEntry]));
        setDraftEntry(null);
        return;
      }

      setDraftEntry(nextDraftEntry);
      return;
    }

    const next = value.map((entry, i) => (i === index ? { ...entry, ...patch } : entry));
    onChange(persistEntries(next));
  };

  const removeEntry = (index: number) => {
    if (index >= value.length) {
      setDraftEntry(null);
      return;
    }

    const next = value.filter((_, i) => i !== index);
    onChange(persistEntries(next));
  };

  const addEntry = () => {
    setDraftEntry(EMPTY_ENTRY);
  };

  const hasErrors = entries.some(
    (entry, index) => getWindowError(entry, index) || getMaxError(entry),
  );
  const isAddDisabled = disabled || value.length === 0 || Boolean(draftEntry) || hasErrors;

  return (
    <Stack gap="xs">
      <Group gap="xs" wrap="nowrap" fz="xs" c="dimmed">
        <span className={classes.window}>Window</span>
        <span className={classes.max}>Max requests</span>
        <span className={classes.removeSlot} aria-hidden="true" />
      </Group>

      {entries.map((entry, index) => {
        const windowError = getWindowError(entry, index);
        const maxError = getMaxError(entry);

        return (
          <Stack key={index} gap={4}>
            <Group gap="xs" wrap="nowrap">
              <div className={classes.window}>
                <Input
                  placeholder="5m"
                  value={entry.window}
                  disabled={disabled}
                  aria-invalid={Boolean(windowError)}
                  onChange={(e) => updateEntry(index, { window: e.target.value })}
                />
              </div>
              <div className={classes.max}>
                <Input
                  type="number"
                  min={1}
                  placeholder="100"
                  value={entry.max || ""}
                  disabled={disabled}
                  aria-invalid={Boolean(maxError)}
                  onChange={(e) =>
                    updateEntry(index, { max: Number.parseInt(e.target.value, 10) || 0 })
                  }
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className={classes.removeButton}
                disabled={disabled}
                aria-label="Remove rate limit"
                onClick={() => removeEntry(index)}
              >
                <TrashIcon size={16} />
              </Button>
            </Group>

            {windowError ? (
              <Text size="xs" c="red">
                {windowError}
              </Text>
            ) : null}
            {maxError ? (
              <Text size="xs" c="red">
                {maxError}
              </Text>
            ) : null}
          </Stack>
        );
      })}

      <Button
        type="button"
        variant="outline"
        size="sm"
        className={classes.addButton}
        disabled={isAddDisabled}
        onClick={addEntry}
      >
        <PlusIcon size={16} className={classes.addIcon} />
        Add rate limit window
      </Button>
    </Stack>
  );
};
