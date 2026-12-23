/**
 * A section's anchor: the id its URL hash names (`/~ada#activity`), so every section can be
 * linked to without the page choosing one.
 */

import { absoluteHref, permalinkHref } from "@graffiti/shared/permalinks.ts";
import { useEffect } from "react";

import type { Action } from "./actions.ts";
import { permalinkCopyAction } from "./permalink.ts";

export { SectionLinks } from "./permalink.ts";

/**
 * The section's id: the one it was given, or else its title as a slug (`"What’s new"` →
 * `whats-new`). A count goes in `count`, never the title, so the slug stays put as it changes.
 * None for a title that isn't text, or has no letters or digits, and no id.
 */
export function sectionAnchor(id: string | undefined, title: unknown): string | undefined {
  if (id !== undefined) {
    return id;
  }
  if (typeof title !== "string") {
    return undefined;
  }
  const slug = title
    .normalize("NFKD")
    .replaceAll(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll(/['’]/g, "")
    .replaceAll(/[^\p{L}\p{N}]+/gu, "-")
    .replaceAll(/^-+|-+$/g, "");
  return slug || undefined;
}

/**
 * What a section with a heading that isn't text, and no `id`, gets told in development: it can't
 * be linked to. A placeholder's heading is exempt, since nothing links to one.
 */
export const UNLINKED_SECTION_WARNING =
  "A section whose title isn’t text needs an id, or it can’t be linked to.";

/** The absolute URL of the section on the page at `base`, replacing any hash `base` has. */
export function sectionHref(anchor: string, base: string): string {
  return absoluteHref(permalinkHref(anchor), base);
}

/** The right-click item that copies the link to `anchor` on the page at `base`. */
export function anchorCopyAction(anchor: string, base: string): Action {
  return permalinkCopyAction(permalinkHref(anchor), base, "Copy link to section");
}

/**
 * What a page with this anchor on it more than once gets told in development: a hash can only
 * name the first, so the second section needs an `id` of its own.
 */
export function duplicateAnchorWarning(anchor: string, count: number): string | null {
  return count > 1
    ? `${count} elements on this page have the id "${anchor}", so #${anchor} only reaches the first. Give the other section an id of its own.`
    : null;
}

/**
 * In development, logs an error when the page has another element with `anchor` as its id, or
 * when something that should be linked to (`needsAnchor`) has no anchor: its title isn't text,
 * and it has no `id`.
 */
export function useAnchorChecks(anchor: string | undefined, needsAnchor: boolean): void {
  useEffect(() => {
    if (!import.meta.env.DEV) {
      return;
    }
    const warning = anchor
      ? duplicateAnchorWarning(
          anchor,
          document.querySelectorAll(`[id="${CSS.escape(anchor)}"]`).length,
        )
      : needsAnchor
        ? UNLINKED_SECTION_WARNING
        : null;
    if (warning) {
      // oxlint-disable-next-line no-console -- a mistake on the page, told to whoever is building it
      console.error(warning);
    }
  }, [anchor, needsAnchor]);
}
