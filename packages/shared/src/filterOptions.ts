import type { ReactNode } from "react";

/** One choice in a `FilterMenu`. */
export type FilterMenuOption = {
  value: string;
  label: string;
  icon?: ReactNode | undefined;
  /** The heading it's listed under; options without one come first. */
  group?: string | undefined;
  /** Why it can't be picked right now ("Pick a person or team"): listed, but not checkable. */
  unavailable?: string | undefined;
};

/** `options` under their headings, in the order each heading first appears; ungrouped first. */
export function filterMenuGroups(
  options: ReadonlyArray<FilterMenuOption>,
): Array<{ group: string | null; items: Array<FilterMenuOption> }> {
  const groups: Array<{ group: string | null; items: Array<FilterMenuOption> }> = [];
  for (const option of options) {
    const group = option.group ?? null;
    const existing = groups.find((each) => each.group === group);
    if (existing) {
      existing.items.push(option);
    } else if (group === null) {
      groups.unshift({ group, items: [option] });
    } else {
      groups.push({ group, items: [option] });
    }
  }
  return groups;
}

export function sameValues(a: ReadonlyArray<string>, b: ReadonlyArray<string>): boolean {
  return a.length === b.length && a.every((value) => b.includes(value));
}

/** `values` in the options' order, without any `options` doesn't have or can't pick. */
export function inOrder(
  options: ReadonlyArray<FilterMenuOption>,
  values: ReadonlyArray<string>,
): Array<string> {
  return options.flatMap((option) =>
    !option.unavailable && values.includes(option.value) ? [option.value] : [],
  );
}
