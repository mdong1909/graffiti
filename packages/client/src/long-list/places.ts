import { entryKeyOf, navigationApi } from "../historyEntry.ts";
import { untilReaderMoves } from "../settling.ts";

/** Where someone was in a list: the row at the top of the screen, and how far below the top it was. */
export interface ListPlace {
  readonly key: string;
  readonly y: number;
}

/** How many places this tab keeps. */
const KEPT_PLACES = 100;
/** How long after going back a list may still be on its way, in milliseconds. */
const RETURN_MS = 5000;

/**
 * Where each list was left, by its history entry, for as long as the tab is open. Going back finds
 * the row again however its neighbors measured, where a scroll position in pixels would land on
 * another once their heights are guesses again.
 */
const places = new Map<string, ListPlace>();

/** The history entry someone has just come back to, until they start to read. */
let returnedTo: string | null = null;
let stopReturning: (() => void) | null = null;
let watched: Navigation | null = null;

/**
 * Where `list` was left on the page at `pathname`, when someone has just come back to it; null when
 * they haven't. A list in a dialog or a popover that's closed and opened again starts at its top.
 */
export function leftAt(pathname: string, list: string): ListPlace | null {
  const entry = entryKeyOf(pathname);
  return entry === null || entry !== returnedTo ? null : (places.get(`${entry} ${list}`) ?? null);
}

/** Notes where `list` is left, or with null, that it's at its top. */
export function leaveAt(pathname: string, list: string, place: ListPlace | null): void {
  const entry = entryKeyOf(pathname);
  if (entry === null) {
    return;
  }
  watchReturns();
  const id = `${entry} ${list}`;
  places.delete(id);
  if (place !== null) {
    places.set(id, place);
    const oldest = places.keys().next().value;
    if (places.size > KEPT_PLACES && oldest !== undefined) {
      places.delete(oldest);
    }
  }
}

/** Notes each entry someone goes back or forward to, once there's a place to come back to. */
function watchReturns(): void {
  const navigation = navigationApi();
  if (navigation === undefined || navigation === watched) {
    return;
  }
  watched = navigation;
  navigation.addEventListener("currententrychange", (event) => {
    // A page also writes its filters to the entry it's on, and that's no return to it.
    if (event.navigationType !== "traverse") {
      return;
    }
    stopReturning?.();
    returnedTo = navigation.currentEntry?.key ?? null;
    stopReturning = untilReaderMoves(() => {
      returnedTo = null;
    }, RETURN_MS);
  });
}
