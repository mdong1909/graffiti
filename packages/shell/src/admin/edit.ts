import { DAY_MS, HOUR_MS, checkSettingValue } from "@graffiti/shared/admin/define.ts";
import type { AnySettingDefinition } from "@graffiti/shared/admin/define.ts";
import { dayLabel, momentSentence } from "@graffiti/shared/time/time.ts";
import type { Clock } from "@graffiti/shared/time/time.ts";
import { z } from "zod";

import type { JsonValue } from "./types.ts";

/** Any parsed JSON as a `JsonValue`: non-finite numbers become null, objects keep own fields. */
function toJson(value: unknown): JsonValue {
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (Array.isArray(value)) {
    return value.map(toJson);
  }
  if (typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, toJson(item)]));
  }
  return null;
}

/** How a setting's value is edited, from its schema. */
export type EditorKind = "boolean" | "number" | "text" | "list" | "fields" | "json";

/** One number of a value made of numbers (a limit's `atOnce` and `hours`), as its editor shows it. */
export interface EditorField {
  field: string;
  /** The field's `.describe()`, else its usage label, else its name. */
  label: string;
  /** Whether it can be left empty, for no limit. */
  optional: boolean;
}

function isNumberShape(shape: unknown): boolean {
  return (
    typeof shape === "object" &&
    shape !== null &&
    "type" in shape &&
    (shape.type === "number" || shape.type === "integer")
  );
}

function isNullShape(shape: unknown): boolean {
  return typeof shape === "object" && shape !== null && "type" in shape && shape.type === "null";
}

function fieldOf(field: string, shape: unknown, labels: Readonly<Record<string, string>>) {
  const options =
    typeof shape === "object" && shape !== null && "anyOf" in shape && Array.isArray(shape.anyOf)
      ? shape.anyOf
      : [shape];
  const numbers = options.filter(isNumberShape);
  if (
    numbers.length !== 1 ||
    options.some((option) => !isNumberShape(option) && !isNullShape(option))
  ) {
    return null;
  }
  const described =
    typeof shape === "object" && shape !== null && "description" in shape
      ? shape.description
      : undefined;
  return {
    field,
    label: typeof described === "string" ? described : (labels[field] ?? field),
    optional: options.some(isNullShape),
  };
}

/**
 * The fields of a value made only of numbers, each optional when it takes null, or null for any
 * other value. `labels` names fields that don't describe themselves, like a limit's usage labels.
 */
export function editorFields(
  schema: z.ZodType,
  labels: Readonly<Record<string, string>> = {},
): Array<EditorField> | null {
  const shape = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });
  if (shape.type !== "object" || !shape.properties) {
    return null;
  }
  const fields = Object.entries(shape.properties).map(([field, property]) =>
    fieldOf(field, property, labels),
  );
  return fields.length > 0 && fields.every((field) => field !== null) ? fields : null;
}

/**
 * The editor for a setting, chosen from its schema rather than its default, so an empty list
 * of objects gets JSON, not a list of lines. Reads the schema as JSON Schema for what it accepts,
 * which sees through transforms, defaults and optional.
 */
export function editorKind(schema: z.ZodType): EditorKind {
  const shape = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });
  switch (shape.type) {
    case "boolean":
      return "boolean";
    case "number":
    case "integer":
      return "number";
    case "string":
      return "text";
    case "object":
      return editorFields(schema) ? "fields" : "json";
    case "array": {
      const items = shape.items;
      return items && !Array.isArray(items) && typeof items === "object" && items.type === "string"
        ? "list"
        : "json";
    }
    default:
      return "json";
  }
}

/** A value as its editor's text: one item per line for a list, JSON for anything else structured. */
export function editorText(kind: EditorKind, value: JsonValue): string {
  if (kind === "list" && Array.isArray(value)) {
    return value.join("\n");
  }
  if (kind === "text" && typeof value === "string") {
    return value;
  }
  return JSON.stringify(value, null, 2);
}

/** The editor's text as a value, or what's wrong with it. Lists drop blank lines. */
export function parseEditorText(
  kind: EditorKind,
  text: string,
): { ok: true; value: JsonValue } | { ok: false; message: string } {
  switch (kind) {
    case "boolean":
      return text === "true" || text === "false"
        ? { ok: true, value: text === "true" }
        : { ok: false, message: "Choose on or off." };
    case "number": {
      const value = Number(text.trim());
      return text.trim() !== "" && Number.isFinite(value)
        ? { ok: true, value }
        : { ok: false, message: "Enter a number." };
    }
    case "text":
      return { ok: true, value: text };
    case "list":
      return {
        ok: true,
        value: text
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
      };
    case "fields":
    case "json":
      try {
        const parsed: unknown = JSON.parse(text);
        return { ok: true, value: toJson(parsed) };
      } catch {
        return { ok: false, message: "That isn’t valid JSON." };
      }
  }
}

/**
 * What's wrong with a draft, checked in the browser before it's sent: text that doesn't read as a
 * value, or a value the setting's schema or check refuses.
 */
export function draftProblem(
  definition: AnySettingDefinition | undefined,
  parsed: ReturnType<typeof parseEditorText>,
): string | null {
  if (!parsed.ok) {
    return parsed.message;
  }
  const checked = definition && checkSettingValue(definition, parsed.value);
  return checked === undefined || checked.ok ? null : checked.message;
}

/** A value in a line of text, for a setting's summary. */
export function showValue(value: JsonValue): string {
  if (value === null) {
    return "None";
  }
  if (typeof value === "boolean") {
    return value ? "On" : "Off";
  }
  if (typeof value === "string") {
    return value === "" ? "Empty" : value;
  }
  if (Array.isArray(value)) {
    return value.length === 0
      ? "None"
      : value.every((item) => typeof item === "string")
        ? value.join(", ")
        : JSON.stringify(value);
  }
  return JSON.stringify(value);
}

/**
 * What a proposal changes: a list's items as it will be, each kept or added, then the ones it
 * loses; or a value before and after.
 */
export type ValueChange =
  | {
      kind: "list";
      items: Array<{ item: string; added: boolean }>;
      removed: Array<string>;
    }
  | { kind: "value"; from: string; to: string };

function isStringList(value: JsonValue): value is Array<string> {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/** How `to` differs from `from`, as a proposal shows it. */
export function valueChange(from: JsonValue, to: JsonValue): ValueChange {
  if (isStringList(from) && isStringList(to)) {
    return {
      kind: "list",
      items: to.map((item) => ({ item, added: !from.includes(item) })),
      removed: from.filter((item) => !to.includes(item)),
    };
  }
  return { kind: "value", from: showValue(from), to: showValue(to) };
}

/** What a change does, in the words its card and buttons use. */
export interface ChangeWords {
  /** The card's title: "Add *.substack.com to Link preview domains". */
  title: string;
  /** A careful setting's button: "Add *.substack.com". */
  save: string;
  /** What that button says while it saves: "Adding…". */
  saving: string;
  /** A two-admin setting's button: "Propose adding *.substack.com". */
  propose: string;
  /** The second admin's button: "Approve and add *.substack.com". */
  approve: string;
  /** How it's taken back from a careful setting: "Remove it at any time." */
  undoCareful: string;
  /** How it's taken back from a two-admin setting: "Removing it takes another proposal." */
  undoTwoAdmin: string;
}

/**
 * Names a change for the card that asks for it. Adding or removing one item says which; any
 * other change, or one made of several, says the setting changes and leaves the details to the
 * card's body.
 */
export function changeWords(change: ValueChange, label: string, reset: boolean): ChangeWords {
  if (reset) {
    return {
      title: `Reset ${label} to its default`,
      save: "Reset to default",
      saving: "Resetting…",
      propose: "Propose reset",
      approve: "Approve reset",
      undoCareful: "Change it again at any time.",
      undoTwoAdmin: "Changing it again takes another proposal.",
    };
  }
  if (change.kind === "list") {
    const added = change.items.filter((entry) => entry.added).map((entry) => entry.item);
    const [only] = added.length === 1 ? added : change.removed;
    if (added.length === 1 && change.removed.length === 0 && only !== undefined) {
      return {
        title: `Add ${only} to ${label}`,
        save: `Add ${only}`,
        saving: "Adding…",
        propose: `Propose adding ${only}`,
        approve: `Approve and add ${only}`,
        undoCareful: "Remove it at any time.",
        undoTwoAdmin: "Removing it takes another proposal.",
      };
    }
    if (added.length === 0 && change.removed.length === 1 && only !== undefined) {
      return {
        title: `Remove ${only} from ${label}`,
        save: `Remove ${only}`,
        saving: "Removing…",
        propose: `Propose removing ${only}`,
        approve: `Approve and remove ${only}`,
        undoCareful: "Add it back at any time.",
        undoTwoAdmin: "Adding it back takes another proposal.",
      };
    }
  }
  return {
    title: `Change ${label}`,
    save: "Save change",
    saving: "Saving…",
    propose: "Propose change",
    approve: "Approve",
    undoCareful: "Change it back at any time.",
    undoTwoAdmin: "Changing it back takes another proposal.",
  };
}

export interface ExpiryChoice {
  value: string;
  label: string;
  /** How long it lasts, or null for no end, or for `custom`, whose length the admin types. */
  ms: number | null;
  /** For the end the value has already, when that is. */
  endsAt?: number | undefined;
}

/** When a value ends, and that day as it reads after "Until" and after "ends". */
export interface SettingEnd {
  at: number;
  day: string;
  onDay: string;
}

/** An end at `at`: "Monday" and "on Monday", or "today" for both. */
export function settingEnd(at: number, now: number, clock: Clock): SettingEnd {
  const sentence = momentSentence(at, now, clock);
  if (sentence.startsWith("on ")) {
    return { at, day: sentence.slice(3), onDay: sentence };
  }
  const near = dayLabel(at, now, clock).toLowerCase();
  return { at, day: near, onDay: near };
}

/** What taking a value's end away does, as a card's fact, which an approver mustn't miss. */
export function endRemoved({ onDay }: SettingEnd) {
  return { value: `No longer ends ${onDay}`, tone: "warning" } as const;
}

/** What a value goes back to when it ends: "20", or "the default" for one too long to name. */
export function backTo(definition: AnySettingDefinition | undefined, fallback: JsonValue): string {
  const short =
    typeof fallback === "boolean" ||
    (typeof fallback === "number" && definition?.unit === undefined) ||
    (typeof fallback === "string" && fallback !== "" && fallback.length <= 24);
  return short ? showValue(fallback) : "the default";
}

/** The choice that leaves a value's end where it is, offered first when it has one. */
export const KEEP_END = "keep";

/** The choice that asks for a length in hours, offered when no preset fits the setting's limit. */
export const CUSTOM_LENGTH = "custom";

const EXPIRY_CHOICES: ReadonlyArray<ExpiryChoice> = [
  { value: "none", label: "No end", ms: null },
  { value: "1d", label: "1 day", ms: DAY_MS },
  { value: "7d", label: "7 days", ms: 7 * DAY_MS },
  { value: "14d", label: "14 days", ms: 14 * DAY_MS },
  { value: "30d", label: "30 days", ms: 30 * DAY_MS },
  { value: "90d", label: "90 days", ms: 90 * DAY_MS },
];

/**
 * How long a change may last, for a setting that allows at most `maxExpiryMs`, or any. When no
 * preset fits under the limit, the one choice is a custom length in hours. An end belongs to the
 * whole value, so an edit of one that has an `end` starts on keeping it: starting on No end
 * would make a temporary change permanent without a word.
 */
export function expiryChoices(
  maxExpiryMs: number | null,
  end: SettingEnd | null,
): Array<ExpiryChoice> {
  const presets = EXPIRY_CHOICES.filter((choice) =>
    maxExpiryMs === null ? true : choice.ms !== null && choice.ms <= maxExpiryMs,
  );
  return [
    ...(end === null
      ? []
      : [{ value: KEEP_END, label: `Until ${end.day} (as now)`, ms: null, endsAt: end.at }]),
    ...(presets.length > 0 ? presets : [{ value: CUSTOM_LENGTH, label: "Hours", ms: null }]),
  ];
}

/** The most hours a custom length may have under `maxExpiryMs`. */
export function maxCustomHours(maxExpiryMs: number | null): number | undefined {
  return maxExpiryMs === null ? undefined : Math.max(1, Math.floor(maxExpiryMs / HOUR_MS));
}

/**
 * How long a change made at `now` lasts, in ms, from the chosen length and any hours typed; null
 * for no end.
 */
export function lastsMsOf(
  choices: ReadonlyArray<ExpiryChoice>,
  choice: string,
  hours: number | string,
  now: number,
): number | null {
  if (choice === CUSTOM_LENGTH) {
    const count = Number(hours);
    return Number.isFinite(count) && count > 0 ? Math.round(count * HOUR_MS) : 0;
  }
  const picked = choices.find((candidate) => candidate.value === choice);
  return picked?.endsAt === undefined ? (picked?.ms ?? null) : picked.endsAt - now;
}
