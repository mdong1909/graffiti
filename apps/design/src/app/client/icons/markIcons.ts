import type { Icon } from "@phosphor-icons/react";

import type { PickedIconSet } from "../../shared/icon-code.ts";
import { SERVICE_LOOKS } from "../services/looks.generated.ts";

/** A mark that can be picked as an icon: a service's. */
export type PickableMark = {
  set: PickedIconSet;
  /**
   * The code's name: its id in its set, in lowercase words with dashes so Markdown reads it as a
   * shortcode (`jira`, `release-manager`, `1-1-1-1`).
   */
  name: string;
  label: string;
  icon: Icon;
};

/**
 * Every mark the picker offers, read from the registries that already
 * draw them, so a new service is pickable with no change here. Loaded
 * with the picker or a drawn mark, never with every page.
 */
export const PICKABLE_MARKS: Readonly<Record<PickableMark["set"], ReadonlyArray<PickableMark>>> = {
  brand: idsOf(SERVICE_LOOKS).map((id) => ({
    set: "brand",
    name: codeName(id),
    label: SERVICE_LOOKS[id].name,
    icon: SERVICE_LOOKS[id].icon,
  })),
};

const BY_CODE = new Map(
  Object.values(PICKABLE_MARKS)
    .flat()
    .map((mark) => [`${mark.set}-${mark.name}`, mark]),
);

/** The mark `set` and `name` name, or undefined when there's no such mark. */
export function pickableMark(set: PickableMark["set"], name: string): PickableMark | undefined {
  return BY_CODE.get(`${set}-${name}`);
}

/** An id as a code's name: `releaseManager` → `release-manager`, `1.1.1.1` → `1-1-1-1`. */
function codeName(id: string): string {
  return id
    .replaceAll(/([a-z\d])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .split(/[^a-z\d]+/)
    .filter(Boolean)
    .join("-");
}

/** A registry's ids, typed as its keys. */
function idsOf<Id extends string, Value>(record: Readonly<Record<Id, Value>>): Array<Id> {
  return Object.keys(record).filter((key): key is Id => Object.hasOwn(record, key));
}
