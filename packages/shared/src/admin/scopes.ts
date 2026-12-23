/**
 * Settings set at more than one level: everyone, then each or one team, project or person (the
 * app names its scopes). A narrower level can only tighten, because the levels that apply
 * combine with the setting's `narrow` rule, which must be a meet: order and repeats don't change
 * the answer, so a looser value at a narrower level simply has no effect. Plain functions for
 * browser and worker; the server reads the rows and names the people.
 */

import type { ToolColor } from "../theme/color.ts";
import type { SettingUnit } from "./define.ts";

/** One scope an app's settings can be set at, as the admin page names and marks it. */
export interface SettingScopeInfo {
  /** "Project". */
  label: string;
  /** The row for every one of them: "Each project". */
  each: string;
  /** Its mark, by name from `@graffiti/ui/namedIcons`. */
  icon: string;
  /** Its mark's color. */
  color: ToolColor;
}

export type SettingScopes = Readonly<Record<string, SettingScopeInfo>>;

/** The app's scopes, by the name settings and rows use (`project`). */
export function defineScopes<const Scopes extends SettingScopes>(scopes: Scopes): Scopes {
  for (const name of Object.keys(scopes)) {
    if (name === "" || name === "everyone" || name === "default" || name.includes(":")) {
      throw new Error(`"${name}" can't name a scope.`);
    }
  }
  return scopes;
}

/** The ID of a scope's "each" row, which applies to every one of them on their own. */
export const EACH = "*";

/**
 * How two values combine into the tighter one. A method type, so any setting's rule fits
 * `AnySettingDefinition`. It must be a meet: `narrow(a, b)` equals `narrow(b, a)`, and
 * `narrow(a, a)` is `a`.
 */
export type SettingNarrowFn<T> = { narrow(a: T, b: T): T }["narrow"];

/**
 * A setting's narrowing rule, or `"each"` for rules that don't merge into one value (a model
 * policy): every level is checked on its own, and the setting has no merged value.
 */
export type SettingNarrow<T> = SettingNarrowFn<T> | "each";

function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function unique<T>(values: ReadonlyArray<T>): Array<T> {
  return values.filter(
    (value, index) => values.findIndex((other) => sameJson(other, value)) === index,
  );
}

/** The narrowing rules settings use. Each is a meet, and a plain function, so it passes alone. */
export const narrow = {
  /** The lower number; `null` is no limit. For limits and caps. */
  lowest: (a: number | null, b: number | null): number | null =>
    a === null ? b : b === null ? a : Math.min(a, b),
  /** The higher number. For a minimum, like a release age. */
  highest: (a: number, b: number): number => Math.max(a, b),
  /** `false` if either is: off wins. */
  every: (a: boolean, b: boolean): boolean => a && b,
  /** Everything either lists. For deny lists. */
  union: <T>(a: Array<T>, b: Array<T>): Array<T> => unique([...a, ...b]),
  /** Only what both list. For allow lists. */
  intersect: <T>(a: Array<T>, b: Array<T>): Array<T> =>
    unique(a.filter((value) => b.some((other) => sameJson(other, value)))),
  /** The earlier in `order`, strictest first. For ordered choices, like a severity. */
  strictest<T extends string>(order: ReadonlyArray<T>): (a: T, b: T) => T {
    return (a, b) => (order.indexOf(a) <= order.indexOf(b) ? a : b);
  },
  /** Each field by its own rule. For an object, like a limit's `atOnce` and `hoursPerMonth`. */
  fields<T extends object>(rules: { [Key in keyof T]: (a: T[Key], b: T[Key]) => T[Key] }) {
    return (a: T, b: T): T => {
      const result = { ...a };
      for (const key in rules) {
        if (Object.hasOwn(rules, key)) {
          result[key] = rules[key](a[key], b[key]);
        }
      }
      return result;
    };
  },
};

/**
 * Who or what a value is read for: an ID, or several, per scope (`{ person, project, team:
 * [...] }`). A scope left out takes no part.
 */
export type SettingTarget = Readonly<Record<string, string | ReadonlyArray<string> | undefined>>;

/** A stored override at one level, as `resolveLevels` reads it. */
export interface SettingLevelRow {
  /** "" for Everyone. */
  scope: string;
  /** "" for Everyone, `EACH`, or the scope's ID. */
  scopeId: string;
  key: string;
}

/** One level that applies to a target, with the value it holds. */
export interface SettingLevel<T, Row> {
  /** `default` (the code's value), `everyone`, or a scope's name. */
  scope: string;
  /** null for the default and Everyone, `EACH` for an each row, or the scope's ID. */
  id: string | null;
  /**
   * The ID whose usage counts at this level: null for the default and Everyone, the target's
   * own ID for an each row, else `id`.
   */
  subject: string | null;
  value: T;
  /** The stored override, or null for a value from code (the default, or `each`). */
  row: Row | null;
}

/** The IDs a target names for `scope`, each once. */
function targetIds(target: SettingTarget, scope: string): Array<string> {
  const ids = Object.hasOwn(target, scope) ? target[scope] : undefined;
  return ids === undefined ? [] : unique(typeof ids === "string" ? [ids] : [...ids]);
}

/**
 * The levels of one setting that apply to `target`, widest first: the default or Everyone, then
 * for each scope its each row and the rows for the target's IDs. `valueOf` reads a stored row's
 * value, or null when it doesn't apply (expired, or failing the schema), and such a level is
 * skipped. A scope the setting lists only in `each` has no rows for specific IDs.
 */
export function resolveLevels<T, Row extends SettingLevelRow>({
  definition,
  rows,
  target,
  valueOf,
}: {
  definition: {
    default: T;
    scopes?: ReadonlyArray<string> | undefined;
    each?: Readonly<Record<string, T>> | undefined;
  };
  /** This setting's rows, every level. */
  rows: ReadonlyArray<Row>;
  target: SettingTarget;
  valueOf: (row: Row) => { value: T } | null;
}): Array<SettingLevel<T, Row>> {
  const stored = (scope: string, id: string) => {
    const row = rows.find((candidate) => candidate.scope === scope && candidate.scopeId === id);
    const applied = row ? valueOf(row) : null;
    return row && applied ? { row, value: applied.value } : null;
  };
  const everyone = stored("", "");
  const levels: Array<SettingLevel<T, Row>> = [
    everyone
      ? { scope: "everyone", id: null, subject: null, ...everyone }
      : { scope: "default", id: null, subject: null, value: definition.default, row: null },
  ];
  const each = definition.each ?? {};
  const scopes = unique([...(definition.scopes ?? []), ...Object.keys(each)]);
  for (const scope of scopes) {
    const ids = targetIds(target, scope);
    const eachRow = stored(scope, EACH);
    const fromCode = Object.entries(each).find(([name]) => name === scope);
    const eachValue = eachRow ?? (fromCode ? { row: null, value: fromCode[1] } : null);
    for (const id of ids) {
      if (eachValue) {
        levels.push({ scope, id: EACH, subject: id, ...eachValue });
      }
    }
    if (!(definition.scopes ?? []).includes(scope)) {
      continue;
    }
    for (const id of ids) {
      const own = stored(scope, id);
      if (own) {
        levels.push({ scope, id, subject: id, ...own });
      }
    }
  }
  return levels;
}

/** The value the levels combine to. Throws for an `"each"` setting, which has none. */
export function narrowedValue<T>(
  narrowRule: SettingNarrow<T> | undefined,
  levels: ReadonlyArray<{ value: T }>,
): T {
  const [first, ...rest] = levels;
  if (!first) {
    throw new Error("A setting always has at least its default level.");
  }
  if (narrowRule === "each") {
    throw new Error("This setting's levels are checked one at a time; it has no merged value.");
  }
  if (!narrowRule) {
    return first.value;
  }
  return rest.reduce((value, level) => narrowRule(value, level.value), first.value);
}

/**
 * The levels that fail `test`, narrowest first. A test that only gets stricter as values tighten
 * gives the same answer for the merged value; this also says which levels did it.
 */
export function failingLevels<Level extends { value: unknown }>(
  levels: ReadonlyArray<Level>,
  test: (value: Level["value"], level: Level) => boolean,
): Array<Level> {
  return levels.filter((level) => !test(level.value, level)).reverse();
}

/** Whether a level holds a value the other levels already beat, so it changes nothing now. */
export function hasNoEffect<T>(
  narrowRule: SettingNarrow<T> | undefined,
  level: { value: T },
  others: ReadonlyArray<{ value: T }>,
): boolean {
  if (narrowRule === undefined || narrowRule === "each" || others.length === 0) {
    return false;
  }
  const without = narrowedValue(narrowRule, others);
  return sameJson(narrowRule(without, level.value), without);
}

/** The share of a limit at which admins hear about it. */
export const NEAR_LIMIT = 0.8;

/** One usage field against its limit at one level. */
export interface SettingMeter {
  field: string;
  /** The field's label, from the setting's `usage`: "At once". */
  label: string;
  used: number;
  limit: number;
  /** What `used` and `limit` count, from the setting's `unit`: null for plain numbers. */
  unit: SettingUnit | null;
  /** `near` from `NEAR_LIMIT`, `at` from the limit itself, null below both. */
  state: "near" | "at" | null;
}

/**
 * A level's meters: each usage field the level's value limits, against its count. A field with
 * no limit (`null`) or no count is left out, and a missing count reads as none in use.
 */
export function limitMeters(
  usage: Readonly<Record<string, string>>,
  value: unknown,
  counts: Readonly<Record<string, number>>,
  unit: SettingUnit | null = null,
): Array<SettingMeter> {
  return Object.entries(usage).flatMap(([field, label]) => {
    const limit = limitOf(value, field);
    if (limit === null) {
      return [];
    }
    const used = Object.hasOwn(counts, field) ? (counts[field] ?? 0) : 0;
    const state = used >= limit ? "at" : used >= limit * NEAR_LIMIT ? "near" : null;
    return [{ field, label, used, limit, unit, state }];
  });
}

/**
 * An amount as its unit reads, with the reader's number formats (`numberFormats(region)` from
 * `@graffiti/shared/format/format.js`): "$1,730.20" for dollars, "1,730.2" for plain numbers.
 */
export function amountText(
  formats: { number(value: number): string; dollars(amount: number): string },
  unit: SettingUnit | null | undefined,
  value: number,
): string {
  return unit === "usd" ? formats.dollars(value) : formats.number(value);
}

/** The meter nearest its limit, or null when every one is under `NEAR_LIMIT`. */
export function worstMeter(meters: ReadonlyArray<SettingMeter>): SettingMeter | null {
  const share = (meter: SettingMeter) => (meter.limit === 0 ? Infinity : meter.used / meter.limit);
  return meters
    .filter((meter) => meter.state !== null)
    .reduce<SettingMeter | null>(
      (worst, meter) => (worst === null || share(meter) > share(worst) ? meter : worst),
      null,
    );
}

/** A level's limit for `field`: the value itself when it's a number, or that field of it. */
function limitOf(value: unknown, field: string): number | null {
  if (typeof value === "number") {
    return value;
  }
  if (typeof value !== "object" || value === null || !Object.hasOwn(value, field)) {
    return null;
  }
  const limit: unknown = Object.getOwnPropertyDescriptor(value, field)?.value;
  return typeof limit === "number" ? limit : null;
}

/**
 * One level that decided something, as the people it affects may read it: the rule and why,
 * never who set it. Admins find that in the audit log.
 */
export interface SettingSource {
  key: string;
  /** The setting's label. */
  label: string;
  /** `default`, `everyone`, or a scope's name. */
  scope: string;
  /** null for the default and Everyone, `EACH` for an each row, or the scope's ID. */
  id: string | null;
  /** How the level reads: "Default", "Everyone", "Each person", or the scope's name for its ID. */
  name: string;
  /** The level's mark: its scope's, `Buildings` for Everyone, `Code` for the default. */
  icon: string;
  color: ToolColor | "gray";
  value: unknown;
  setAt: number | null;
  note: string | null;
  expiresAt: number | null;
}

/**
 * Whether a test passed at every level that applies, and the levels that failed it, narrowest
 * first. Carries only the target's own levels and none of a stored row's other fields, so it's
 * safe to send to the person it's about.
 */
export interface SettingDecision {
  allowed: boolean;
  blockedBy: Array<SettingSource>;
}

/** Counts by usage field: `{ atOnce: 31, hoursPerMonth: 1210 }`. */
export type SettingCounts = Readonly<Record<string, number>>;

/**
 * What's in use now under a limit setting, from the app's own counter: everyone's total, and
 * each ID's own by scope. An ID with nothing in use may be left out.
 */
export interface SettingUsage {
  everyone: SettingCounts;
  scopes?: Readonly<Record<string, Readonly<Record<string, SettingCounts>>>> | undefined;
}

/** One level of a limit setting, as admins read it, with its meters. */
export interface SettingUsageLevel {
  source: SettingSource;
  /** Under an each row, the ID whose own use is counted; null where the source says whose. */
  subject: { id: string; name: string } | null;
  meters: Array<SettingMeter>;
}

/** A limit setting's levels with their use, or null when its counter couldn't be read. */
export interface SettingUsageReport {
  key: string;
  label: string;
  levels: Array<SettingUsageLevel> | null;
}

/** A level at 80% or more of a limit, with the meter nearest it. */
export interface SettingLimitWarning extends SettingUsageLevel {
  key: string;
  label: string;
  meter: SettingMeter;
}

/** Every level at 80% or more of a limit, with its nearest meter: at the limit first, then nearest. */
export function limitWarnings(
  reports: ReadonlyArray<SettingUsageReport>,
): Array<SettingLimitWarning> {
  const share = ({ meter }: SettingLimitWarning) =>
    meter.limit === 0 ? Infinity : meter.used / meter.limit;
  return reports
    .flatMap(({ key, label, levels }) =>
      (levels ?? []).flatMap((level) => {
        const meter = worstMeter(level.meters);
        return meter ? [{ ...level, key, label, meter }] : [];
      }),
    )
    .toSorted((a, b) => share(b) - share(a));
}
