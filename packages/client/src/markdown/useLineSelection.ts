import {
  formatLineHash,
  nextSelections,
  parseLineHash,
  shiftRanges,
} from "@graffiti/shared/markdown/lineSelection.ts";
import type { LineRange } from "@graffiti/shared/markdown/lineSelection.ts";
import type { SelectedLineRange } from "@pierre/diffs";
import { useRef, useSyncExternalStore } from "react";
import type { PointerEvent } from "react";

/** Sent when a code view rewrites the hash, which `replaceState` doesn't announce. */
const HASH_CHANGE = "graffiti-line-hash";

function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  window.addEventListener(HASH_CHANGE, onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener(HASH_CHANGE, onChange);
  };
}

/** The address as a click on a line last left it: what it selects is already on screen. */
let clickedAddress: string | null = null;

function writeSelections(selections: ReadonlyMap<string, ReadonlyArray<LineRange>>) {
  const hash = formatLineHash(selections);
  history.replaceState(history.state, "", hash ? `#${hash}` : location.pathname + location.search);
  clickedAddress = location.href;
  window.dispatchEvent(new Event(HASH_CHANGE));
}

const NO_RANGES: ReadonlyArray<LineRange> = [];

/**
 * A block's selected lines, read from and written to the address (`lineSelection.ts`). A plain
 * click replaces the selection everywhere on the page; cmd- or ctrl-click adds to it, or takes a
 * selected range away. `linked` is the range to scroll to: the first in the address, when a link
 * brought it rather than a click on the page's own lines.
 *
 * A block numbered from `startLine` (an excerpt of a file) writes the numbers it shows, and its
 * `ranges` are Pierre's, counted from 1 and kept to its `lines`.
 */
export function useLineSelection(block: string, startLine = 1, lines = Infinity) {
  const hash = useSyncExternalStore(
    subscribeHash,
    () => location.hash,
    () => "",
  );
  const all = parseLineHash(hash);
  const ranges = shiftRanges(all.get(block) ?? NO_RANGES, 1 - startLine, lines);
  const first = [...all.keys()][0] === block ? ranges[0] : undefined;
  const linked = first && location.href !== clickedAddress ? first : undefined;
  const adding = useRef(false);
  // Pierre also reports the selection it was handed; only a person's click changes the address.
  const pointing = useRef(false);
  const onPointerDown = (event: PointerEvent) => {
    pointing.current = true;
    adding.current = event.metaKey || event.ctrlKey;
  };
  const onSelected = (range: SelectedLineRange | null) => {
    if (!pointing.current) {
      return;
    }
    pointing.current = false;
    const shown = range && {
      ...range,
      start: range.start + startLine - 1,
      end: range.end + startLine - 1,
    };
    writeSelections(nextSelections(parseLineHash(location.hash), block, shown, adding.current));
  };
  return { ranges, linked, onPointerDown, onSelected };
}
