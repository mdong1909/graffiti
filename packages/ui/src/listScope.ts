import type { ListScope } from "./ScopeSwitch.tsx";

/** The scope a list opens on, and whether it widened to everyone's because its own had nothing. */
export type OpeningScope = { scope: ListScope; widened: boolean };

/**
 * The scope a list opens on. One someone chose (in the address, or by picking it) always holds,
 * empty or not. Otherwise the list opens on its default, unless the default has nothing to show:
 * then it opens on the widest scope (All of the company, or Everyone in an app with none),
 * `widened`, so the switch shows that and a note says why.
 * While it's still unknown whether the default is empty (`defaultEmpty` undefined), it stays on
 * the default.
 */
export function openingScope({
  chosen,
  fallback,
  defaultEmpty,
}: {
  chosen: ListScope | null;
  /** The scope the list opens on when no one chose one. */
  fallback: ListScope;
  defaultEmpty: boolean | undefined;
}): OpeningScope {
  if (chosen !== null) {
    return { scope: chosen, widened: false };
  }
  if (defaultEmpty === true && fallback !== "all") {
    return { scope: "all", widened: true };
  }
  return { scope: fallback, widened: false };
}
