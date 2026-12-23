import { matchTier } from "@graffiti/shared/search/rank.ts";
import type { Icon } from "@phosphor-icons/react";

import type { PickedIconSet } from "../../shared/icon-code.ts";

/** One thing the picker offers, as its grid draws it and its search finds it. */
export type PickerItem =
  | {
      kind: "emoji";
      /** The emoji without a skin tone, which is also what's matched as selected. */
      key: string;
      emoji: string;
      label: string;
      /** Light to dark, when it has them. */
      skins: ReadonlyArray<string> | null;
      /** Its tags and shortcodes, for search. */
      terms: ReadonlyArray<string>;
    }
  | {
      kind: "company";
      /** Its `:shortcode:`, what picking it hands back. */
      key: string;
      label: string;
      src: string;
      stillSrc: string | null;
      terms: ReadonlyArray<string>;
    }
  | {
      kind: "icon";
      /** Its code without a color: `brand-jira`. */
      key: string;
      set: PickedIconSet;
      name: string;
      label: string;
      /** The mark's glyph. */
      icon: Icon;
      terms: ReadonlyArray<string>;
    }
  | {
      kind: "recent";
      /** What was picked, as `onSelect` handed it back: an emoji, `:shortcode:`, or `:brand-…:`. */
      key: string;
      label: string;
      terms: ReadonlyArray<string>;
    };

/** A section of the grid: its items, or null while they load, laid out at `size` until then. */
export type PickerSection = {
  id: string;
  label: string;
  icon: Icon;
  items: ReadonlyArray<PickerItem> | null;
  size: number;
  /** Whether the color controls head it: the first icon section. */
  styled?: boolean;
};

/**
 * The items `query` finds in each section, best first, and the sections with none dropped:
 * ranked as search ranks results (`matchTier`), by an item's name before its tags. Recent picks
 * are left out, since what they are shows in the sections below.
 */
export function searchSections(
  sections: ReadonlyArray<PickerSection>,
  query: string,
): Array<PickerSection> {
  const q = query.trim().toLowerCase();
  return sections.flatMap((section) => {
    if (section.id === "recent" || !section.items) {
      return [];
    }
    const found = section.items
      .map((item) => ({ item, tier: itemTier(item, q) }))
      .filter(({ tier }) => tier < NO_MATCH)
      .sort((a, b) => a.tier - b.tier)
      .map(({ item }) => item);
    return found.length > 0 ? [{ ...section, items: found, size: found.length }] : [];
  });
}

const NO_MATCH = 6;

/** How well `item` matches `query`: its name first, a tag or shortcode a tier behind. */
export function itemTier(item: PickerItem, query: string): number {
  const name = matchTier(item.label, query);
  const terms = Math.min(NO_MATCH, ...item.terms.map((term) => matchTier(term, query) + 1));
  return Math.min(name, terms);
}
