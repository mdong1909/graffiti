import type { Icon } from "@phosphor-icons/react";
import {
  BellIcon,
  EnvelopeSimpleIcon,
  FileTextIcon,
  IdentificationCardIcon,
  SealCheckIcon,
} from "@phosphor-icons/react";

import { VIEWER } from "./people";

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
        label: "Team name",
        kind: "text",
        placeholder: "Team name",
        empty: "No name",
        initial: TEAM_NAME,
        standard: null,
      },
      {
        key: "email",
        label: "Team email",
        description: "Shown to recipients, and used to find the team’s documents.",
        kind: "text",
        placeholder: "office@example.com",
        empty: "No email yet",
        initial: "",
        standard: null,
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
        options: ["The reader’s own", "Asia/Hong_Kong", "Europe/London"],
        initial: "The reader’s own",
        standard: "The reader’s own",
      },
      {
        key: "delegate",
        label: "Delegate ownership",
        description: "Lets the team’s API tokens hand a document to another member.",
        kind: "switch",
        words: { on: "Allowed", off: "Not allowed" },
        initial: false,
        standard: false,
      },
      {
        key: "signatures",
        label: "Signature types",
        description: "How a recipient may sign.",
        kind: "many",
        options: ["Type", "Draw", "Upload"],
        initial: ["Type", "Draw", "Upload"],
        standard: ["Type", "Draw", "Upload"],
      },
      {
        key: "rejection",
        label: "Rejecting a document",
        description: "Whether a recipient can turn a document down instead of signing it.",
        kind: "switch",
        words: { on: "Allowed", off: "Not allowed" },
        initial: true,
        standard: true,
      },
      {
        key: "ai",
        label: "AI features",
        description:
          "Finds recipients and fields for you. Turned on, a document’s content is sent to an AI provider.",
        kind: "switch",
        words: { on: "On", off: "Off" },
        initial: false,
        standard: false,
      },
    ],
  },
  {
    id: "email",
    label: "Email",
    icon: EnvelopeSimpleIcon,
    settings: [
      {
        key: "replyTo",
        label: "Reply-to address",
        description: "Where a recipient’s reply goes.",
        kind: "text",
        placeholder: "office@example.com",
        empty: "The sender’s own address",
        initial: "",
        standard: "",
      },
      {
        key: "sender",
        label: "Sender’s name",
        description: "Shows who sent it beside the team’s name in an invitation to sign.",
        kind: "switch",
        words: { on: "Shown", off: "Hidden" },
        initial: true,
        standard: true,
      },
      {
        key: "emails",
        label: "Emails sent",
        description: "For new documents and templates.",
        kind: "many",
        options: [
          "Ask a recipient to sign",
          "Tell a signer a document is still waiting",
          "Tell recipients it’s completed",
          "Tell recipients it’s cancelled",
          "Tell the owner a recipient signed",
          "Tell the owner it’s completed",
          "Tell the owner a direct template was used",
          "Tell the owner a recipient’s time ran out",
        ],
        initial: [
          "Ask a recipient to sign",
          "Tell a signer a document is still waiting",
          "Tell recipients it’s completed",
          "Tell recipients it’s cancelled",
          "Tell the owner it’s completed",
          "Tell the owner a recipient’s time ran out",
        ],
        standard: [
          "Ask a recipient to sign",
          "Tell a signer a document is still waiting",
          "Tell recipients it’s completed",
          "Tell recipients it’s cancelled",
          "Tell the owner a recipient signed",
          "Tell the owner it’s completed",
          "Tell the owner a direct template was used",
          "Tell the owner a recipient’s time ran out",
        ],
        changed: { by: VIEWER, at: new Date("2026-11-18T16:05:00+08:00") },
      },
    ],
  },
  {
    id: "reminders",
    label: "Reminders",
    icon: BellIcon,
    settings: [
      {
        key: "expiration",
        label: "Time to sign",
        description: "After this a recipient can no longer sign, and the owner is told.",
        kind: "choice",
        options: ["1 month", "3 months", "6 months", "No limit"],
        initial: "3 months",
        standard: "3 months",
      },
      {
        key: "firstReminder",
        label: "First reminder",
        kind: "choice",
        options: ["After 2 days", "After 5 days", "After 1 week", "Never"],
        initial: "After 5 days",
        standard: "After 5 days",
      },
      {
        key: "repeatReminder",
        label: "Then again",
        kind: "choice",
        options: ["Every 2 days", "Every week", "Don’t repeat"],
        initial: "Every 2 days",
        standard: "Every 2 days",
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
];

export const BANNER_SETTINGS: ReadonlyArray<Setting> = [
  {
    key: "banner",
    label: "Message",
    description: "One line across the top of every page, until it’s changed.",
    kind: "longText",
    placeholder: "What everyone should know",
    empty: "No banner",
    initial: "The office is closed December 25 and 26.",
    standard: "",
    changed: { by: VIEWER, at: new Date("2026-12-21T09:10:00+08:00") },
  },
  {
    key: "bannerTone",
    label: "Tone",
    kind: "choice",
    options: ["Information", "Warning", "Urgent"],
    initial: "Information",
    standard: "Information",
  },
];

export const BLOCKLIST_SETTINGS: ReadonlyArray<Setting> = [
  {
    key: "blocklist",
    label: "Blocked email domains",
    description:
      "No one can make an account from these or their subdomains, even with an invitation. Known throwaway domains are always blocked.",
    kind: "longText",
    placeholder: "bad.example, spam.example",
    empty: "None added",
    initial: "spam.example, throwaway.example",
    standard: "",
    changed: { by: "Testy Placeholder", at: new Date("2026-09-30T13:45:00+08:00") },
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
