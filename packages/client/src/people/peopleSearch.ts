import type { DirectoryPerson, PeopleDirectory } from "@graffiti/shared/people/directory.ts";
import { useEffect, useState } from "react";

/** How long typing pauses before the source is searched. */
const DEBOUNCE_MS = 150;

/** How many people a search lists. */
export const PEOPLE_SEARCH_LIMIT = 8;

/**
 * Who `source` finds for `query`, searched once typing pauses: nothing for a blank query, while
 * a newer query is on its way, or when the search fails. Shared by the add field's candidates
 * and `PeoplePicker`.
 */
export function usePeopleSearch(
  source: Pick<PeopleDirectory, "search">,
  query: string,
): ReadonlyArray<DirectoryPerson> {
  // What was found, and for which query, so a newer query never shows an older one's people.
  const [answer, setAnswer] = useState<{
    query: string;
    found: ReadonlyArray<DirectoryPerson>;
  }>({ query: "", found: [] });
  const trimmed = query.trim();
  useEffect(() => {
    if (!trimmed) {
      return;
    }
    let current = true;
    const timer = setTimeout(() => {
      source.search(trimmed, { limit: PEOPLE_SEARCH_LIMIT }).then(
        (found) => current && setAnswer({ query: trimmed, found }),
        () => current && setAnswer({ query: trimmed, found: [] }),
      );
    }, DEBOUNCE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [source, trimmed]);
  return answer.query === trimmed ? answer.found : [];
}
