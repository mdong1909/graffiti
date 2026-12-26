import type { Icon } from "@phosphor-icons/react";
import {
  EnvelopeSimpleIcon,
  FileTextIcon,
  IdentificationCardIcon,
  ListChecksIcon,
  SealCheckIcon,
} from "@phosphor-icons/react";

import { PEOPLE } from "./people";

export type SettingValue = string | boolean | ReadonlyArray<string>;

export type SettingChange = {
  by: string;
  at: Date;
};

export type Setting = {
  key: string;
  label: string;
  description?: string;
  initial: SettingValue;
  /** Null when it has no default to go back to, like a name. */
  standard: SettingValue | null;
  changed?: SettingChange;
} & SettingKind;

type SettingKind =
  | { kind: "choice"; options: ReadonlyArray<string> }
  | { kind: "many"; options: ReadonlyArray<string> }
  | { kind: "switch"; words: { on: string; off: string } }
  | { kind: "text" | "longText"; placeholder: string; empty: string };

export type SettingsArea = {
  id: string;
  label: string;
  icon: Icon;
  description?: string;
  settings: ReadonlyArray<Setting>;
};

export type SettingValues = Readonly<Record<string, SettingValue>>;

export const TEAM_NAME = "Example Court";

/** What the team's settings hold. */
export const TEAM_AREAS: ReadonlyArray<SettingsArea> = [
  {
    id: "general",
    label: "General",
    icon: IdentificationCardIcon,
    settings: [
      {
        key: "name",
        label: "Estate name",
        kind: "text",
        placeholder: "Estate name",
        empty: "No name",
        initial: TEAM_NAME,
        standard: null,
      },
      {
        key: "mcstNumber",
        label: "MCST number",
        description: "The estate’s Management Corporation Strata Title number.",
        kind: "text",
        placeholder: "",
        empty: "No number yet",
        initial: "",
        standard: null,
      },
      {
        key: "email",
        label: "Estate email",
        description: "Shown to recipients, and used to find the estate’s documents.",
        kind: "text",
        placeholder: "office@example.com",
        empty: "No email yet",
        initial: "",
        standard: null,
      },
    ],
  },
  {
    id: "email",
    label: "Email",
    icon: EnvelopeSimpleIcon,
    settings: [
      {
        key: "sender",
        label: "Sender’s name",
        description: "Shows who sent it beside the estate’s name in an invitation to sign.",
        kind: "switch",
        words: { on: "Shown", off: "Hidden" },
        initial: true,
        standard: true,
      },
    ],
  },
  {
    id: "certificates",
    label: "Certificates",
    icon: SealCheckIcon,
    settings: [
      {
        key: "certificate",
        label: "Signing certificate",
        description: "Added to the end of the completed PDF. It can always be downloaded alone.",
        kind: "switch",
        words: { on: "Included", off: "Left out" },
        initial: true,
        standard: true,
      },
      {
        key: "auditLog",
        label: "Audit log",
        description: "Every event on the document, added after the certificate.",
        kind: "switch",
        words: { on: "Included", off: "Left out" },
        initial: false,
        standard: false,
      },
    ],
  },
  {
    id: "documents",
    label: "Documents",
    icon: FileTextIcon,
    description: "What a new document starts with. Existing ones keep what they have.",
    settings: [
      {
        key: "dateFormat",
        label: "Date format",
        kind: "choice",
        options: ["YYYY-MM-DD hh:mm AM/PM", "DD/MM/YYYY HH:mm", "Month DD, YYYY"],
        initial: "DD/MM/YYYY HH:mm",
        standard: "YYYY-MM-DD hh:mm AM/PM",
        changed: { by: "Testy Placeholder", at: new Date("2026-12-04T10:20:00+08:00") },
      },
      {
        key: "timeZone",
        label: "Time zone",
        kind: "choice",
        options: ["The signer’s own", "Asia/Singapore", "Asia/Hong_Kong", "Europe/London"],
        initial: "Asia/Singapore",
        standard: "Asia/Singapore",
      },
      {
        key: "delegate",
        label: "Delegate ownership",
        description: "Lets the estate’s API tokens hand a document to another member.",
        kind: "switch",
        words: { on: "Allowed", off: "Not allowed" },
        initial: false,
        standard: false,
      },
    ],
  },
  {
    id: "issues",
    label: "Issues",
    icon: ListChecksIcon,
    settings: [
      {
        key: "issueOwner",
        label: "New issues go to",
        description: "The agent who owns an issue until it’s given to someone else.",
        kind: "choice",
        options: PEOPLE.flatMap(({ name, role }) => (role === "Agent" ? [name] : [])),
        initial: "Testy Placeholder",
        standard: null,
      },
    ],
  },
];

export const getInitialValues = (settings: ReadonlyArray<Setting>): SettingValues =>
  Object.fromEntries(settings.map((setting) => [setting.key, setting.initial]));

export const isSameValue = (a: SettingValue | null, b: SettingValue | null) =>
  JSON.stringify(a) === JSON.stringify(b);

/** A value as a page says it: "Allowed", "6 of 8", "Type, Draw". */
export const formatSettingValue = (setting: Setting, value: SettingValue): string => {
  if (setting.kind === "switch") {
    return value === true ? setting.words.on : setting.words.off;
  }

  if (setting.kind === "many") {
    const picked = typeof value === "object" ? value : [];

    if (picked.length === 0) {
      return "None";
    }

    return setting.options.length > 4
      ? `${picked.length} of ${setting.options.length}`
      : picked.join(", ");
  }

  if (setting.kind === "choice") {
    return String(value);
  }

  return String(value) || setting.empty;
};
