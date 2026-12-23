/**
 * Permalinks on the page: the stable link to anything a person might point at on a page (a comment, a
 * message, a step, a log row), the highlight the item gets when an address names it, and the Copy
 * link its menu offers. An item's id comes from its record's id, never its place in a list, so
 * the link still reaches it after a reload or a live update. Sections and headings link the same
 * way, by their anchors (`sectionAnchor.ts`). The links themselves, which servers build too, are
 * `@graffiti/shared/permalinks.ts`.
 */

import { LongListRowContext } from "@graffiti/client/long-list/keepRow.ts";
import { overflowingParent } from "@graffiti/client/scrollParent.ts";
import { untilReaderMoves } from "@graffiti/client/settling.ts";
import { absoluteHref, hashTargetIds, permalinkHref } from "@graffiti/shared/permalinks.ts";
import { LinkSimpleIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { createContext, useCallback, useContext, useSyncExternalStore } from "react";
import type { RefCallback } from "react";

import type { Action } from "./actions.ts";

import classes from "./permalink.module.css";

/**
 * Whether sections and permalinks here are linked to. Off where a link can't open what's inside:
 * a form in a modal (`FormSection`), a demo of the app on its landing page or in a preview.
 */
export const SectionLinks = createContext(true);

/**
 * The right-click item that copies `href`, read against `base` (the address of the page the menu
 * opens on). Sections label theirs Copy link to section.
 */
export function permalinkCopyAction(href: string, base: string, label = "Copy link"): Action {
  return { label, icon: LinkSimpleIcon, group: "copy", copy: absoluteHref(href, base) };
}

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
  };
}

const currentHash = () => window.location.hash;
const noHash = () => "";

/** The address's hash, kept current as it changes; empty on the server. */
function useHash(): string {
  // Void moves between pages, and to a hash on the same page, without a `hashchange`; reading
  // the router re-renders here on each of those, and the snapshot reads the hash afresh.
  useRouter();
  return useSyncExternalStore(subscribe, currentHash, noHash);
}

/**
 * The ids the address names, kept current as it changes: for a list that folds items away to
 * unfold when one it hides is named, or a transcript that stops following new rows.
 */
export function usePermalinkTargets(): ReadonlyArray<string> {
  return hashTargetIds(useHash());
}

/** What `usePermalinkTarget` gives the item to spread on itself. */
export type PermalinkTargetProps = {
  id: string;
  ref: RefCallback<HTMLElement>;
  className: string;
  "data-permalink-target": true | undefined;
};

/**
 * Props for the element a permalink names: its `id`, and its highlight while the address names
 * it or `highlighted` is set (a post the viewer just wrote). The highlight plays once, as the item
 * opens from a link or appears after its data loads, and plays again only when the address moves
 * away and back. While named, the item stays in view as the page settles around it. Spread them on
 * the item, adding `className` to its own.
 */
export function usePermalinkTarget(id: string, highlighted = false): PermalinkTargetProps {
  const named = hashTargetIds(useHash()).includes(id);
  const targeted = highlighted || named;
  // A long list goes to the row an address names itself, drawn or not. Something else in a row is
  // for this to go to, though not again as someone scrolls back past it and it's drawn once more.
  const row = useContext(LongListRowContext);
  const goesTo = row === null ? targeted : named && row.key !== id;
  // Void scrolls to a hash's target that renders late, but sections above it that finish loading
  // afterward push it down, out of view. While it's named, it stays in view as the page settles.
  const ref = useCallback(
    (element: HTMLElement | null) =>
      goesTo && element && !row?.isDoneWith(id) ? keepInView(element) : undefined,
    [goesTo, row, id],
  );
  return {
    id,
    ref,
    className: classes.target ?? "",
    "data-permalink-target": targeted || undefined,
  };
}

/**
 * What a row in a frame spreads on itself to be linked to, in place of `permalink.target`: it lights
 * up to the frame's edges, where an item on its own lights up with a margin and rounded corners.
 */
export function rowTarget(
  permalink: Permalink | null | undefined,
): PermalinkTargetProps | undefined {
  const target = permalink?.target;
  return target && { ...target, className: `${target.className} ${classes.row}` };
}

/**
 * The permalink of the item around: a `ClockTime`, or a `RelativeTime` without an `href`, inside it
 * links here. The components that take a `permalink` set it around their time (a message's meta, a
 * request card's time), never around their body, so only the item's own time links to it.
 */
export const PermalinkTime = createContext<string | undefined>(undefined);

/**
 * An item's right-click menu, with Copy link first among its copy items when it has a
 * permalink, then `more`: what `MessageRow`, `StepRow`, and `RequestCard` open.
 */
export function permalinkMenu(
  permalink: Permalink | null | undefined,
  more: (() => ReadonlyArray<Action>) | undefined,
  label?: string,
): (() => ReadonlyArray<Action>) | undefined {
  if (!permalink && !more) {
    return undefined;
  }
  return () => [...(permalink ? [permalink.copyAction(label)] : []), ...(more?.() ?? [])];
}

/** Everything an item needs to be linked to, from `usePermalink`. */
export interface Permalink {
  /** Spread on the item's element: its id, and its highlight while the address names it. */
  target: PermalinkTargetProps;
  /** The item's link, for its time (`RelativeTime href`). */
  href: string;
  /** Copy link, for the item's right-click menu; call it as the menu opens. */
  copyAction: (label?: string) => Action;
}

/**
 * Makes an item linkable: its id on the page, the highlight when the address names it, the link
 * its time points to, and Copy link for its menu. Hand it whole to a component that takes
 * `permalink` (`MessageRow`, `StepRow`, `RequestCard`), which does all three. `id` is `permalinkId(kind, recordId)`, or null
 * while the item has no record yet (a message still sending), which has no link, as is everything
 * inside `SectionLinks value={false}`. Pass `page` when the item belongs to a page of its own
 * wherever it's shown (a thread's message in the Inbox).
 *
 * ```tsx
 * const link = usePermalink(permalinkId("message", message.id), { page: `/threads/${thread}` });
 * <MessageRow permalink={link} menu={() => [copyText]} meta={<RelativeTime at={at} />} />
 * ```
 */
export function usePermalink(
  id: string | null,
  { page, highlighted = false }: { page?: string | undefined; highlighted?: boolean } = {},
): Permalink | null {
  const linked = useContext(SectionLinks);
  const target = usePermalinkTarget(id ?? "", highlighted);
  if (id === null || !linked) {
    return null;
  }
  const href = page === undefined ? permalinkHref(id) : permalinkHref(id, page);
  return {
    target,
    href,
    copyAction: (label) => permalinkCopyAction(href, window.location.href, label),
  };
}

/** How long a named item is kept in view as the page around it settles. */
const SETTLE_MS = 5000;

/**
 * Centers `element` whenever it's out of view of the box that scrolls it, as the page grows
 * around it, for `SETTLE_MS` or until the reader scrolls, clicks, or types. One taller than the box
 * shows from its start. Returns the stop.
 */
function keepInView(element: HTMLElement): () => void {
  const scroller = overflowingParent(element);
  const center = () => {
    const box = scroller.getBoundingClientRect();
    const { top, bottom } = element.getBoundingClientRect();
    const visibleTop = Math.max(box.top, 0);
    const visibleBottom = Math.min(box.bottom, window.innerHeight);
    if (bottom - top > visibleBottom - visibleTop) {
      if (top < visibleTop || top >= visibleBottom) {
        element.scrollIntoView({ block: "start" });
      }
    } else if (top < visibleTop || bottom > visibleBottom) {
      element.scrollIntoView({ block: "center" });
    }
  };
  const observer = new ResizeObserver(center);
  observer.observe(scroller.firstElementChild ?? scroller);
  const stopWaiting = untilReaderMoves(() => observer.disconnect(), SETTLE_MS);
  center();
  return () => {
    stopWaiting();
    observer.disconnect();
  };
}
