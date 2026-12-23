import { TOOL_COLORS } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";

/**
 * An icon someone picked, written as a code: `brand-jira`, `brand-jira-orange`.
 * Markdown stores it between colons (`:brand-jira:`), and a team's or a bookmark's
 * icon stores the same code, so anything that can't draw it still reads it.
 *
 * The set comes first, then the mark's id, then its color when it has one. Parsing needs no list
 * of marks: an unknown id parses, and draws as its text (`PickedIcon`). A code of a set Graffiti
 * no longer offers, like Phosphor's `ph-rocket`, isn't a code.
 */
export type PickedIconCode = {
  set: PickedIconSet;
  /** The mark's name in its set, its id in lowercase words with dashes (`jira`, `release-manager`). */
  name: string;
  /** A palette color, drawn in each mode's own shade; null for the color of what's around it. */
  color: ToolColor | null;
};

/** Where an icon comes from: a service's mark. */
export type PickedIconSet = "brand";

const SETS: ReadonlySet<string> = new Set<PickedIconSet>(["brand"]);
const COLORS: ReadonlySet<string> = new Set(TOOL_COLORS);
const CODE = /^([a-z]+)-([a-z\d]+(?:-[a-z\d]+)*)$/;

/** The icon a code names, or null when it isn't one: `brand-jira-orange` → Jira's mark, orange. */
export function parseIconCode(code: string): PickedIconCode | null {
  const match = CODE.exec(code);
  const [, set = "", rest = ""] = match ?? [];
  if (!match || !isSet(set)) {
    return null;
  }
  const parts = rest.split("-");
  let color: ToolColor | null = null;
  const last = parts.at(-1) ?? "";
  if (parts.length > 1 && isColor(last)) {
    color = last;
    parts.pop();
  }
  return { set, name: parts.join("-"), color };
}

/** The code for an icon, leaving out the color when it has none. */
export function formatIconCode(icon: PickedIconCode): string {
  return [icon.set, icon.name, icon.color].filter(Boolean).join("-");
}

function isSet(value: string): value is PickedIconSet {
  return SETS.has(value);
}

function isColor(value: string): value is ToolColor {
  return COLORS.has(value);
}
