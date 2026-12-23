import { NumberInput, Switch, TextInput, Textarea } from "@mantine/core";
import type { ReactElement } from "react";

import { parseEditorText } from "./edit.ts";
import type { EditorField, EditorKind } from "./edit.ts";

/**
 * The editor a setting's schema picks, over its text: a switch, a number, a line, one item per
 * line, a number for each field of a value made of numbers, or JSON. The fields come out side by
 * side, so a form can lay them in its own grid.
 */
export function ValueEditor({
  kind,
  fields,
  text,
  onChange,
  error,
}: {
  kind: EditorKind;
  /** For `fields`, from `editorFields`. */
  fields?: ReadonlyArray<EditorField> | null | undefined;
  text: string;
  onChange: (text: string) => void;
  error: string | null;
}): ReactElement {
  switch (kind) {
    case "boolean":
      return (
        <Switch
          label={text === "true" ? "On" : "Off"}
          checked={text === "true"}
          onChange={(event) => onChange(String(event.currentTarget.checked))}
          error={error}
        />
      );
    case "number":
      return (
        <NumberInput
          size="xs"
          label="Value"
          w={160}
          value={text}
          onChange={(value) => onChange(String(value))}
          error={error}
        />
      );
    case "text":
      return (
        <TextInput
          size="xs"
          label="Value"
          value={text}
          onChange={(event) => onChange(event.currentTarget.value)}
          error={error}
        />
      );
    case "list":
      return (
        <Textarea
          size="xs"
          label="Value"
          description="One per line."
          autosize
          minRows={3}
          value={text}
          onChange={(event) => onChange(event.currentTarget.value)}
          error={error}
        />
      );
    case "fields":
      if (fields) {
        return <FieldsEditor fields={fields} text={text} onChange={onChange} error={error} />;
      }
      return <JsonEditor text={text} onChange={onChange} error={error} />;
    case "json":
      return <JsonEditor text={text} onChange={onChange} error={error} />;
  }
}

function JsonEditor({
  text,
  onChange,
  error,
}: {
  text: string;
  onChange: (text: string) => void;
  error: string | null;
}): ReactElement {
  return (
    <Textarea
      size="xs"
      label="Value"
      description="JSON."
      autosize
      minRows={3}
      ff="monospace"
      value={text}
      onChange={(event) => onChange(event.currentTarget.value)}
      error={error}
    />
  );
}

/** A number for each field, empty for none where the field allows it. */
function FieldsEditor({
  fields,
  text,
  onChange,
  error,
}: {
  fields: ReadonlyArray<EditorField>;
  text: string;
  onChange: (text: string) => void;
  error: string | null;
}): ReactElement {
  const parsed = parseEditorText("fields", text);
  const value =
    parsed.ok &&
    typeof parsed.value === "object" &&
    parsed.value !== null &&
    !Array.isArray(parsed.value)
      ? parsed.value
      : {};
  const set = (field: string, next: number | null) =>
    onChange(JSON.stringify({ ...value, [field]: next }, null, 2));
  return (
    <>
      {fields.map(({ field, label, optional }, index) => {
        const current = Object.hasOwn(value, field) ? value[field] : null;
        return (
          <NumberInput
            key={field}
            size="xs"
            label={label}
            min={0}
            allowDecimal={false}
            placeholder={optional ? "No limit" : undefined}
            value={typeof current === "number" ? current : ""}
            onChange={(next) =>
              set(field, typeof next === "number" ? next : next === "" ? null : Number(next))
            }
            error={index === fields.length - 1 ? error : undefined}
          />
        );
      })}
    </>
  );
}
