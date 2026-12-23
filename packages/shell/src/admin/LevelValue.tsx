import type { AnySettingDefinition } from "@graffiti/shared/admin/define.ts";
import { amountText } from "@graffiti/shared/admin/scopes.ts";
import { numberFormats } from "@graffiti/shared/format/format.js";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Stack } from "@mantine/core";
import type { ReactElement } from "react";

import { editorFields, showValue } from "./edit.ts";
import { SettingNote } from "./SettingNote.tsx";
import type { CustomEditor, JsonValue } from "./types.ts";

/**
 * A level's value as a few words in its row's title: each field of a value made of numbers as "40
 * at once, 2,000 hours a month" from the fields' labels, or the value in a line. Nothing when the
 * app draws the value itself, which `levelDetail` shows under the row.
 */
export function LevelValue({
  value,
  definition,
  custom,
}: {
  value: JsonValue;
  definition: AnySettingDefinition | undefined;
  custom: CustomEditor | undefined;
}): ReactElement | null {
  const { region } = useTimeClock();
  if (custom?.Value) {
    return null;
  }
  const format = numberFormats(region);
  const unit = definition?.unit;
  if (typeof value === "number" && unit !== undefined) {
    return <>{amountText(format, unit, value)}</>;
  }
  const fields = definition ? editorFields(definition.schema, definition.usage) : null;
  if (!fields || typeof value !== "object" || value === null || Array.isArray(value)) {
    return <>{showValue(value)}</>;
  }
  const parts = fields.flatMap(({ field, label }) => {
    const number = Object.hasOwn(value, field) ? value[field] : null;
    return typeof number === "number"
      ? [`${amountText(format, unit, number)} ${inLine(label)}`]
      : [];
  });
  return <>{parts.length > 0 ? parts.join(", ") : "No limit"}</>;
}

/**
 * What goes under a level's row: the app's own drawing of its value, which may be a list and so
 * needs the row's width, its note, and `children`. Undefined when there's none of them.
 */
export function levelDetail({
  value,
  note,
  custom,
  children,
}: {
  value: JsonValue;
  note: string | null;
  custom: CustomEditor | undefined;
  children?: ReactElement | null | undefined;
}): ReactElement | undefined {
  return custom?.Value || note || children ? (
    <Stack gap="xs" px="var(--graffiti-card-padding)" pb="var(--graffiti-row-padding-block)">
      {custom?.Value ? <custom.Value value={value} /> : null}
      {note ? <SettingNote note={note} /> : null}
      {children}
    </Stack>
  ) : undefined;
}

/** A label as it reads after a number: "At once" as "at once", but "GB" kept as it is. */
function inLine(label: string): string {
  const second = label.charAt(1);
  return second !== "" && second === second.toUpperCase()
    ? label
    : `${label.charAt(0).toLowerCase()}${label.slice(1)}`;
}
