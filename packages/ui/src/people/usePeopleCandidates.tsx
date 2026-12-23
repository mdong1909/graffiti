import { usePeopleSearch } from "@graffiti/client/people/peopleSearch.ts";
import type { AccessHolder } from "@graffiti/shared/access.ts";
import { personHolderKey } from "@graffiti/shared/access.ts";
import type { DirectoryPerson, PeopleDirectory } from "@graffiti/shared/people/directory.ts";
import { useMemo, useState } from "react";

import { AccountAvatar } from "../AccountAvatar.tsx";

/** A person as Manage access lists them: their face, and their title or else their email. */
export function personHolder(person: DirectoryPerson): AccessHolder {
  return {
    key: personHolderKey(person.id),
    name: person.name,
    line: person.title ?? person.id,
    mark: <AccountAvatar name={person.name} src={person.image} size={32} />,
  };
}

/** What `usePeopleCandidates` returns, spread onto `ManageAccess`. */
export interface PeopleCandidates {
  candidates: ReadonlyArray<AccessHolder>;
  onSearch: (query: string) => void;
}

/**
 * `ManageAccess`'s `candidates` and `onSearch` from a people source: who it finds for what's
 * typed in the add field. A search that fails finds no one.
 *
 * ```tsx
 * <ManageAccessModal {...usePeopleCandidates(source)} holderKinds={["person", "invite"]} … />
 * ```
 */
export function usePeopleCandidates(source: Pick<PeopleDirectory, "search">): PeopleCandidates {
  const [query, setQuery] = useState("");
  const found = usePeopleSearch(source, query);
  const candidates = useMemo(() => found.map(personHolder), [found]);
  return { candidates, onSearch: setQuery };
}
