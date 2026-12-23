import type { DirectoryPerson } from "@graffiti/shared/people/directory.ts";
import { useEffect, useMemo, useSyncExternalStore } from "react";

import { personKey, usePeopleStore } from "./peopleStore.ts";

/**
 * The people `ids` (emails) name, in that order, from the nearest `PeopleProvider`'s source.
 * Anyone not read yet, or whom the source doesn't know, is left out, so the list grows as they
 * arrive. Every call in one render shares one `people(ids)` read, and each person is read once.
 *
 * ```tsx
 * const [author] = usePeople([message.author]);
 * ```
 */
export function usePeople(ids: ReadonlyArray<string>): ReadonlyArray<DirectoryPerson> {
  const store = usePeopleStore();
  const people = useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
  // By value, so a new array of the same people neither reads nor redraws.
  const wanted = ids.join("\n");
  useEffect(() => {
    if (wanted) {
      store.want(wanted.split("\n"));
    }
  }, [store, wanted]);
  return useMemo(
    () => (wanted ? wanted.split("\n").flatMap((id) => people.get(personKey(id)) ?? []) : []),
    [people, wanted],
  );
}
