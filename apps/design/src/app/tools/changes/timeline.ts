import { DEPLOY_KINDS } from "./changelog.ts";
import type { DeployKind } from "./changelog.ts";
import { CHANGE_KINDS } from "./changes.ts";
import type { ChangeKind } from "./changes.ts";
import type { DeployScope } from "./ids.ts";

/*
 * What the Changes page's address and toolbar pick: kinds and how far back. Pure, so the page,
 * cfi, and their tests share it.
 */

/** Any kind of change the page lists: a kind of release, or another kind of change. */
export type AnyKind = DeployKind | ChangeKind;

export const ALL_KINDS: ReadonlyArray<AnyKind> = [...DEPLOY_KINDS, ...CHANGE_KINDS];

/** How far back the page looks, as the address and the toolbar write it. */
export type WindowId = "1h" | "6h" | "1d" | "3d" | "7d" | "30d";

const HOUR = 60 * 60_000;

export const WINDOW_MS: Record<WindowId, number> = {
  "1h": HOUR,
  "6h": 6 * HOUR,
  "1d": 24 * HOUR,
  "3d": 72 * HOUR,
  "7d": 168 * HOUR,
  "30d": 720 * HOUR,
};

/**
 * The windows a scope offers, shortest first: company-wide the last few days, since that's what
 * the Changelog is read for; a service or team the last month.
 */
export function windowChoices(scope: DeployScope): ReadonlyArray<WindowId> {
  return scope.kind === "all" ? ["1h", "6h", "1d", "3d"] : ["1d", "7d", "30d"];
}

/** The window an address's `?since=` asks for, or the scope's default when it names none it offers. */
export function parseWindow(value: string | null, scope: DeployScope): WindowId {
  const choices = windowChoices(scope);
  return choices.find((choice) => choice === value) ?? (scope.kind === "all" ? "1d" : "30d");
}

/** The kinds an address's `?kind=a,b` picks, in the page's order; none (all) when it picks none. */
export function parseChangeKinds(value: string | null): Array<AnyKind> {
  const picked = new Set(value?.split(",").map((kind) => kind.trim()));
  return ALL_KINDS.filter((kind) => picked.has(kind));
}

/**
 * The kinds picked whose list was cut short after `since`, each with the time of the oldest it
 * kept: before then, changes of that kind are missing from the page, not absent.
 */
export function cutShort(
  truncated: Partial<Record<ChangeKind, number>>,
  { kinds, since }: { kinds: ReadonlyArray<AnyKind>; since: number },
): Array<{ kind: ChangeKind; at: number }> {
  return CHANGE_KINDS.flatMap((kind) => {
    const at = truncated[kind];
    return at !== undefined && at > since && (kinds.length === 0 || kinds.includes(kind))
      ? [{ kind, at }]
      : [];
  });
}
