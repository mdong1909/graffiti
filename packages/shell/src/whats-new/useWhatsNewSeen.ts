import type { WhatsNewEntry } from "@graffiti/shared/whats-new/entries.ts";
import { useEffect, useState } from "react";

/**
 * Once `entries` are on screen, tells the app the viewer has seen up to the newest one's day, if
 * that's past their `since`. The app moves their seen mark, so the dots clear everywhere else.
 * Returns the `since` the entries first showed with, so their dots stay for this visit: they'd
 * clear the moment they're seen otherwise, before anyone could tell which entries were new.
 */
export function useWhatsNewSeen(
  entries: ReadonlyArray<WhatsNewEntry>,
  since: number | null,
  onSeen: (at: number) => void,
): number | null {
  const [shownSince, setShownSince] = useState(since);
  if (shownSince === null && since !== null) {
    setShownSince(since);
  }
  const newest = entries[0]?.at;
  useEffect(() => {
    if (newest !== undefined && since !== null && newest > since) {
      onSeen(newest);
    }
  }, [newest, since, onSeen]);
  return shownSince ?? since;
}
