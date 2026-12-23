import type { SettingDefinitions } from "@graffiti/shared/admin/define.ts";
import type { JsonValue } from "@graffiti/shared/admin/results.ts";
import type { SettingsEntryColor, SettingsTool } from "@graffiti/ui/SettingsLayout";
import type { Icon } from "@phosphor-icons/react";
import type { ComponentType, ReactNode } from "react";

export type {
  JsonValue,
  AdminSetting,
  AdminSettingLevel,
  AdminSettingScope,
  AdminProposal,
  AdminFixed,
  AdminSettingsResult,
  SettingSetter,
  ScopedSetting,
  ScopedSettingsResult,
  SettingState,
} from "@graffiti/shared/admin/results.ts";

/**
 * The writes the admin page makes, each wired to the app's own mutations. Each resolves to what
 * went wrong, as a sentence for the admin, or null when it worked.
 */
export interface SettingsActions {
  change: (input: {
    key: string;
    /** The level, for a setting with scopes: a scope and an ID, or "*" for its each row. */
    scope?: string | null | undefined;
    id?: string | null | undefined;
    value: JsonValue;
    lastsMs: number | null;
    note: string | null;
    /** The `updatedAt` the admin saw, so a stale page can't overwrite a newer change. */
    expected: number | null;
  }) => Promise<string | null>;
  reset: (input: {
    key: string;
    scope?: string | null | undefined;
    id?: string | null | undefined;
    note: string | null;
    expected: number | null;
  }) => Promise<string | null>;
  propose: (input: {
    key: string;
    scope?: string | null | undefined;
    id?: string | null | undefined;
    value: JsonValue;
    reset: boolean;
    lastsMs: number | null;
    reason: string;
  }) => Promise<string | null>;
  approve: (input: { id: string; note: string | null }) => Promise<string | null>;
  reject: (input: { id: string; note: string | null }) => Promise<string | null>;
}

/** An editor of the app's own for one setting, in place of the one its schema picks. */
export interface CustomEditor {
  Editor: ComponentType<{ text: string; onChange: (text: string) => void; error: string | null }>;
  /** The mark on the card that asks to change it, in place of a slider. */
  icon?: Icon | undefined;
  /** How the value in force reads, in place of the default rendering. */
  Value?: ComponentType<{ value: JsonValue }> | undefined;
  /**
   * How the default reads where resetting offers it, when it should read differently from
   * `Value` (more briefly, say). Defaults to `Value`.
   */
  Default?: ComponentType<{ value: JsonValue }> | undefined;
  /** What's wrong with a draft beyond the schema's checks, at `now`. */
  problem?: ((value: JsonValue, now: number) => string | null) | undefined;
  /**
   * How long a change lasts, decided by the value itself (a banner's end), in place of the
   * Lasts menu.
   */
  lastsMs?: ((value: JsonValue, now: number) => number | null) | undefined;
}

/**
 * A section of the admin page. A section shows only when it has a setting or a fixed value. It
 * draws its own `icon` and `color` (a concept's look), or, about one of the app's tools, that
 * `tool`'s icon and color.
 */
export type SettingsSectionInfo = (
  | { icon: Icon; color?: SettingsEntryColor | undefined; tool?: undefined }
  | { tool: SettingsTool; icon?: undefined; color?: undefined }
) & {
  id: string;
  label: string;
  /** How many values fixed in code it shows, so its placeholder draws as many rows. */
  fixed?: number | undefined;
};

/** What the admin page's rows read from the app, beside the data. */
export interface SettingsPanelOptions {
  actions: SettingsActions;
  /** The app's `defineSettings(...)`, for each setting's schema and checks. */
  definitions: SettingDefinitions;
  viewerEmail: string | null;
  /** An admin named in history or a proposal. Defaults to the email address as text. */
  person?: ((email: string) => ReactNode) | undefined;
  /** Where a setting's history is, like the audit log filtered to it. No History item without it. */
  historyHref?: ((key: string) => string) | undefined;
  /** Settings drawn and changed by an editor of their own, by key. `site.banner` has one already. */
  editors?: Readonly<Record<string, CustomEditor>> | undefined;
  /**
   * The admin's own face, before "You" when they change a careful setting or propose a change,
   * like an 18px avatar with their photo. Without one, those lines are words alone.
   */
  viewerAvatar?: ReactNode | undefined;
}
