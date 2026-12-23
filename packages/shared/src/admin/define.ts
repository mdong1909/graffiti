import type { z } from "zod";

import { allowedText, siteBannerRules } from "./banner/banner.ts";
import type { AdminBanner, SiteBannerLinks } from "./banner/banner.ts";
import { holdsCredits } from "./credits.ts";
import type { SettingNarrow, SettingScopes } from "./scopes.ts";

/**
 * How much care a change takes:
 *
 * - `standard`: any admin saves it, and the log records it.
 * - `careful`: any admin saves it, with a reason, and every admin is told.
 * - `two-admin`: one admin proposes it with a reason and another approves it within
 *   `PROPOSAL_DAYS`, or it lapses.
 *
 * Values that should never change without a review stay in code; show them with `defineFixed`.
 */
export type SettingTier = "standard" | "careful" | "two-admin";

export const TIERS: ReadonlyArray<SettingTier> = ["standard", "careful", "two-admin"];

/** How long a two-admin proposal waits for a second admin before it lapses. */
export const PROPOSAL_DAYS = 7;

export const DAY_MS = 24 * 60 * 60 * 1000;

export interface SettingDefinition<T> {
  /** Where the admin page shows it: an id the app's sections know. */
  section: string;
  /** A few words, sentence case. */
  label: string;
  /** What it changes, in a sentence or two. */
  description: string;
  /** Checks a stored or submitted value. A stored value that fails it reads as the default. */
  schema: z.ZodType<T>;
  default: T;
  tier: SettingTier;
  /** Whether anyone signed in may read it (the app's public settings root); admins only otherwise. */
  public?: boolean | undefined;
  /** The longest an override may last, in ms. Set, an override must say how long it lasts. */
  maxExpiryMs?: number | undefined;
  /**
   * A further check after the schema, returning what's wrong in a sentence, or null. A method,
   * so any setting fits `AnySettingDefinition`.
   */
  check?(value: T): string | null;
  /**
   * The app's scopes it can be set at, besides Everyone (`["team", "project", "person"]`), from
   * `defineScopes`. A scope's editors may set it for the IDs they edit; admins at every level.
   */
  scopes?: ReadonlyArray<string> | undefined;
  /**
   * How the levels that apply combine into the tighter value: one of `narrow`'s rules, or
   * `"each"` to check every level on its own. Required with `scopes` or `each`.
   */
  narrow?: SettingNarrow<T> | undefined;
  /**
   * The value of a scope's each row (`*`) until an admin sets one, by scope: `{ person: ... }`
   * gives every person their own limit. It may name a scope `scopes` leaves out, which then has
   * only its each row, set by admins.
   */
  each?: Readonly<Record<string, T>> | undefined;
  /**
   * The fields counted against this limit at each level, from the app's usage reader, each with
   * its label: the value's own fields for an object (`{ atOnce: "At once" }`), or one name for
   * a number.
   */
  usage?: Readonly<Record<string, string>> | undefined;
  /**
   * What the setting's numbers count, for how its value and usage read: `"usd"` reads as dollars
   * ("$1,730 of $2,000"). Plain numbers when unset.
   */
  unit?: SettingUnit | undefined;
  /**
   * Whether only admins set and read it, at every level. A scope's editors can't write it at their
   * IDs, and `scopeResult` leaves it out for them, for settings like spend limits that only admins
   * see.
   */
  adminsOnly?: boolean | undefined;
  /**
   * Whether its value is a list whose items name who added each, in an `addedBy` (an email or
   * null). The server fills it in on every change: an unchanged item keeps its name, and a new or
   * edited one gets the writer's. Only the admin page reads the names; `check` leaves them out.
   */
  creditsItems?: boolean | undefined;
  /**
   * The schema a stored value is read with, where an edit's would refuse what an old one may hold:
   * a list of things the code defines (tools, sources) drops the ones since removed and follows the
   * ones that moved, since one that fails would throw out the whole list. `check` still runs.
   */
  storedSchema?: z.ZodType<T, unknown> | undefined;
}

/** What a setting's numbers count. */
export type SettingUnit = "usd";

/** Any setting, whatever its value. */
export type AnySettingDefinition = SettingDefinition<unknown>;

export type SettingDefinitions = Readonly<Record<string, AnySettingDefinition>>;

export type ValueOf<Definition> = Definition extends SettingDefinition<infer T> ? T : never;

export type SettingValues<Definitions extends SettingDefinitions> = {
  [Key in keyof Definitions]: ValueOf<Definitions[Key]>;
};

/**
 * One setting, typed by its default and schema. Its `public` flag stays in the type, so
 * `publicValues` can only ever be typed with the settings marked `public: true`.
 */
export function defineSetting<T, const Public extends boolean = false>(
  definition: SettingDefinition<T> & { public?: Public },
): SettingDefinition<T> & { public?: Public } {
  return definition;
}

/** The keys of the settings defined with `public: true`. */
export type PublicKeys<Definitions extends SettingDefinitions> = {
  [Key in keyof Definitions & string]: Definitions[Key] extends { public?: true } ? Key : never;
}[keyof Definitions & string];

/** The values of the public settings, by key: what the browser may read, and nothing else. */
export type PublicValues<Definitions extends SettingDefinitions> = {
  [Key in PublicKeys<Definitions>]: ValueOf<Definitions[Key]>;
};

/** The key of the site banner, which `defineSettings` adds to every app's settings. */
export const SITE_BANNER_KEY = "site.banner";

/** The setting every app's `defineSettings` adds: the site banner, read by anyone signed in. */
export type SiteBannerSettings = {
  readonly [SITE_BANNER_KEY]: SettingDefinition<AdminBanner | null> & { public?: true };
};

/** The section of the admin page the site banner is in, which every admin page has. */
export const SITE_SECTION = "site";

/**
 * The app's settings, keyed `<area>.<name>` (`emoji.dailyUploads`), with the app's `scopes` when
 * any setting names one, and the site banner (`site.banner`), whose links go where `banner` says
 * (`siteBannerLinks`), or only to the app's own pages. Throws when a default fails its own schema
 * or check, or a setting's scopes, `narrow` or `usage` don't fit together, so a mistake fails at
 * startup and in tests, not on a read.
 */
export function defineSettings<
  Definitions extends Readonly<Record<`${string}.${string}`, AnySettingDefinition>>,
>(
  definitions: Definitions,
  options: { scopes?: SettingScopes; banner?: SiteBannerLinks | undefined } = {},
): Definitions & SiteBannerSettings {
  if (Object.hasOwn(definitions, SITE_BANNER_KEY)) {
    throw new Error(
      `defineSettings adds "${SITE_BANNER_KEY}" itself: remove it, and pass its links as \`banner\`.`,
    );
  }
  for (const [key, definition] of Object.entries(definitions)) {
    const problem = definitionProblem(definition, options.scopes ?? {});
    if (problem) {
      throw new Error(`The setting "${key}" is invalid: ${problem}`);
    }
  }
  return { [SITE_BANNER_KEY]: siteBannerSetting(options.banner), ...definitions };
}

/** The site banner setting, careful as it shows on every page for everyone. */
function siteBannerSetting(links: SiteBannerLinks | undefined) {
  return defineSetting({
    section: SITE_SECTION,
    label: "Site banner",
    description: `Shows a message above the header on every page, such as planned downtime or an outage. Its links can only go to ${allowedText(links, "and")}.`,
    schema: siteBannerRules(links).settingSchema,
    default: null,
    tier: "careful",
    public: true,
  });
}

function definitionProblem(definition: AnySettingDefinition, scopes: SettingScopes): string | null {
  const checked = checkSettingValue(definition, definition.default);
  if (!checked.ok) {
    return `its default: ${checked.message}`;
  }
  const each = Object.entries(definition.each ?? {});
  const named = [...(definition.scopes ?? []), ...each.map(([scope]) => scope)];
  const unknown = named.find((scope) => !Object.hasOwn(scopes, scope));
  if (unknown !== undefined) {
    return `no scope "${unknown}" is defined; pass it to defineSettings.`;
  }
  if (named.length > 0 && definition.narrow === undefined) {
    return "a setting with scopes needs `narrow`.";
  }
  for (const [scope, value] of each) {
    const result = checkSettingValue(definition, value);
    if (!result.ok) {
      return `its value for each ${scope}: ${result.message}`;
    }
  }
  const { narrow } = definition;
  if (typeof narrow === "function") {
    const loose = [definition.default, ...each.map(([, value]) => value)].find(
      (value) => JSON.stringify(narrow(value, value)) !== JSON.stringify(value),
    );
    if (loose !== undefined) {
      return "`narrow` must return a value combined with itself unchanged.";
    }
  }
  if (definition.creditsItems && !holdsCredits(definition.default)) {
    return "`creditsItems` needs a list whose items have an `addedBy`.";
  }
  for (const field of Object.keys(definition.usage ?? {})) {
    const value: unknown = definition.default;
    const fits =
      typeof value === "number" ||
      value === null ||
      (typeof value === "object" && Object.hasOwn(value, field));
    if (!fits) {
      return `its value has no field "${field}" to count usage against.`;
    }
  }
  return null;
}

export type SettingCheck<T> = { ok: true; value: T } | { ok: false; message: string };

/** `value` checked against the setting's schema and check, with the first problem as a sentence. */
export function checkSettingValue<T>(
  definition: SettingDefinition<T>,
  value: unknown,
): SettingCheck<T> {
  const parsed = definition.schema.safeParse(value);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue && issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
    return { ok: false, message: `${path}${issue?.message ?? "Invalid value."}` };
  }
  const problem = definition.check?.(parsed.data) ?? null;
  return problem ? { ok: false, message: problem } : { ok: true, value: parsed.data };
}

export const HOUR_MS = 60 * 60 * 1000;

/** A length in whole days, or in hours when it's under a day: "7 days", "6 hours". */
export function formatLength(ms: number): string {
  const [count, unit] =
    ms >= DAY_MS
      ? [Math.floor(ms / DAY_MS), "day"]
      : [Math.max(1, Math.floor(ms / HOUR_MS)), "hour"];
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}

/**
 * What's wrong with a change lasting `lastsMs`, or null for no end, or null. A length rather than
 * an end time, so the server sets the end when the change is saved or approved: a browser's clock
 * can't skew it, and a proposal approved days later still lasts as long as proposed.
 */
export function lastsProblem(
  definition: AnySettingDefinition,
  lastsMs: number | null,
): string | null {
  if (lastsMs === null) {
    return definition.maxExpiryMs === undefined ? null : "Choose how long this change lasts.";
  }
  if (!Number.isSafeInteger(lastsMs) || lastsMs <= 0) {
    return "Choose how long this change lasts.";
  }
  if (definition.maxExpiryMs !== undefined && lastsMs > definition.maxExpiryMs) {
    return `This change can last at most ${formatLength(definition.maxExpiryMs)}.`;
  }
  return null;
}

/** Whether a change to a setting of `tier` needs a reason. */
export function needsReason(tier: SettingTier): boolean {
  return tier !== "standard";
}

/** A constant as the admin page shows it. */
export type FixedJson =
  | string
  | number
  | boolean
  | null
  | ReadonlyArray<FixedJson>
  | { readonly [key: string]: FixedJson };

/**
 * A constant that stays in code, shown read-only beside the settings so admins can see every
 * value that shapes the app and where to change it.
 */
export interface FixedValue<Context = void> {
  section: string;
  label: string;
  description: string;
  /**
   * Read when shown, so the page always has the code's current value. `context` carries what
   * only the request has, like env values that change what the code does.
   */
  value: (context: Context) => FixedJson;
  /** The file to change it in, from the repository's root. */
  file: string;
  /**
   * The line under it, in place of "Changes only in code, in <file>": where the value really
   * comes from, like "Set in the deploy’s secret".
   */
  caption?: string | undefined;
  /**
   * The name of the app's own drawing of the value (a provider's logo and whether it's set up),
   * one of the `fixedViews` the settings panel is given. Without one, the value draws as badges.
   */
  view?: string | undefined;
}

export function defineFixed<Context = void>(fixed: FixedValue<Context>): FixedValue<Context> {
  return fixed;
}

export { levelWriteInput, settingsWriteInput } from "./write.ts";
export type { LevelWriteInput, SettingsWriteInput } from "./write.ts";
export {
  EACH,
  NEAR_LIMIT,
  amountText,
  defineScopes,
  limitMeters,
  limitWarnings,
  narrow,
  worstMeter,
} from "./scopes.ts";
export type {
  SettingCounts,
  SettingDecision,
  SettingLevel,
  SettingLimitWarning,
  SettingMeter,
  SettingNarrow,
  SettingScopeInfo,
  SettingScopes,
  SettingSource,
  SettingTarget,
  SettingUsage,
  SettingUsageLevel,
  SettingUsageReport,
} from "./scopes.ts";
