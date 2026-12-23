import type { JobListItem } from "../schedules/index.ts";
import type { ToolColor } from "../theme/color.ts";
import type { SettingTier } from "./define.ts";
import type { SettingMeter } from "./scopes.ts";

/*
 * What the admin page and a thing's own settings section read: the data the server's settings
 * (`./server.ts`) return and the browser's panels (`./react`) draw. Types only, shared by both.
 */

/**
 * Where a setting's value comes from: its `default`, an `override` in force, or the default
 * because the override `expired` or no longer passes the setting's schema (`invalid`).
 */
export type SettingState = "default" | "override" | "expired" | "invalid";

/** A value that survives `JSON.stringify` unchanged. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | Array<JsonValue>
  | { [key: string]: JsonValue };

/** One setting as the admin page shows it. Plain data for browser and worker. */
export interface AdminSetting {
  key: string;
  section: string;
  label: string;
  description: string;
  tier: SettingTier;
  public: boolean;
  /** What reads apply now: the override in force, or the default. */
  value: JsonValue;
  default: JsonValue;
  state: SettingState;
  override: {
    value: JsonValue;
    expiresAt: number | null;
    updatedAt: number;
    /** The admin who saved it, or approved it for a two-admin setting. */
    updatedByEmail: string;
    /** For a two-admin setting, the admin who proposed it. */
    proposedByEmail: string | null;
    /** Why it was set, shown to the people it affects. */
    note: string | null;
  } | null;
  /** Why a stored override is ignored. */
  problem: string | null;
  maxExpiryMs: number | null;
  /**
   * For a setting with scopes, every level that's set, widest first: Everyone (or the default),
   * each scope's each row, then each ID's own. Null or left out for a setting without scopes.
   */
  levels?: Array<AdminSettingLevel> | null | undefined;
  /** The scopes it has an each row for, which Add override offers. */
  scopes?: Array<AdminSettingScope> | undefined;
}

/** One level of a setting with scopes, as the admin page lists it. */
export interface AdminSettingLevel {
  /** `default`, `everyone`, or a scope's name. */
  scope: string;
  /** null for the default and Everyone, "*" for an each row, else the scope's ID. */
  id: string | null;
  /** "Everyone", "Each person", or the ID's name. */
  name: string;
  /** Its mark, by name from `@graffiti/ui/namedIcons`. */
  icon: string;
  color: ToolColor | "gray";
  value: JsonValue;
  /** When it was saved, and the version a change must name; null for a value from code. */
  setAt: number | null;
  setByEmail: string | null;
  note: string | null;
  expiresAt: number | null;
  /**
   * Where it's changed, when that's the thing's own settings page (a project's): the admin page
   * lists it read-only and links there.
   */
  href: string | null;
  /** Whether a wider level is already as tight, so it changes nothing now. */
  noEffect: boolean;
  /** Its use against each limit, for Everyone and IDs with a count of their own. */
  meters: Array<SettingMeter>;
}

/** A scope a setting can be set at, as Add override and the read-only rows name it. */
export interface AdminSettingScope {
  scope: string;
  /** "Each project". */
  each: string;
  icon: string;
  color: ToolColor;
  /** Over the rows its own pages set: "Set by projects’ owners". Null when admins set them here. */
  heading: string | null;
}

export interface AdminProposal {
  id: string;
  key: string;
  /** The level it changes, for a setting with scopes: "Each person". Null or left out for Everyone. */
  levelName?: string | null | undefined;
  value: JsonValue;
  reset: boolean;
  /** How long the change lasts once approved, in ms; null for no end. */
  lastsMs: number | null;
  reason: string;
  proposedByEmail: string;
  proposedAt: number;
  lapsesAt: number;
  status: "pending" | "approved" | "rejected" | "lapsed";
  decidedByEmail: string | null;
  decidedAt: number | null;
  note: string | null;
}

/** A constant fixed in code, shown read-only. */
export interface AdminFixed {
  section: string;
  label: string;
  description: string;
  value: JsonValue;
  file: string;
  /** The line under it, from `defineFixed`. */
  caption?: string | null | undefined;
  /** Which of the panel's `fixedViews` draws it, from `defineFixed`. */
  view?: string | null | undefined;
}

export interface AdminSettingsResult {
  /** Whether the viewer is an admin; nothing else is filled in when not. */
  allowed: boolean;
  viewerEmail: string | null;
  settings: Array<AdminSetting>;
  proposals: Array<AdminProposal>;
  fixed: Array<AdminFixed>;
}

/** The admin page's record: its settings, and the people they name. */
export interface AdminSettingsRecord extends AdminSettingsResult {
  /** Whoever set, proposed or decided something, when the app looks them up (`people`). */
  people: Array<AdminPerson>;
}

/**
 * Who set a level, as the viewer may read it. Admins see every name; a scope's editors see each
 * other's; anyone else reads only whether an admin or an editor set it.
 */
export type SettingSetter =
  | { kind: "code" }
  | { kind: "admin"; email: string | null }
  | { kind: "editor"; email: string | null };

/** One setting a scope can narrow, for one of them: what's in force there and where it's from. */
export interface ScopedSetting {
  key: string;
  label: string;
  description: string;
  /** The value in force for this one: every level that applies to it, combined. */
  value: JsonValue;
  /** The level that decides it: the narrowest that tightened it, or the default. */
  from: {
    scope: string;
    id: string | null;
    name: string;
    icon: string;
    color: ToolColor | "gray";
    setAt: number | null;
    setBy: SettingSetter;
    note: string | null;
    expiresAt: number | null;
  };
  /** This one's own level, when it has one. */
  own: {
    value: JsonValue;
    /** The version a change must name. */
    setAt: number;
    note: string | null;
    expiresAt: number | null;
    /** Whether a wider level is already as tight, so it changes nothing now. */
    noEffect: boolean;
  } | null;
  /** Whether the viewer can set this one's own level; false where only admins set an each row. */
  editable: boolean;
  maxExpiryMs: number | null;
}

/** What a thing's own settings section draws: every setting its scope can narrow. */
export interface ScopedSettingsResult {
  scope: string;
  id: string;
  /** "vite". */
  name: string;
  viewerEmail: string | null;
  settings: Array<ScopedSetting>;
}

/** Someone an admin page names by email, as the page draws them. */
export interface AdminPerson {
  email: string;
  id: string;
  name: string;
  image: string | null;
}

/** What the jobs page shows: every job for an admin, nothing for anyone else. */
export interface AdminJobsResult<Job extends string = string> {
  allowed: boolean;
  jobs: Array<JobListItem<Job>>;
  /** The people the holds name, when the app looks them up (`people`). */
  people: Array<AdminPerson>;
}
