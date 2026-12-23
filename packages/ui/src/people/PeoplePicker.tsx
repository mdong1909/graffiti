import { usePeopleSearch } from "@graffiti/client/people/peopleSearch.ts";
import { usePeopleStore } from "@graffiti/client/people/peopleStore.ts";
import { personHolderKey } from "@graffiti/shared/access.ts";
import type { AccessHolder } from "@graffiti/shared/access.ts";
import type { DirectoryPerson } from "@graffiti/shared/people/directory.ts";
import { useMemo, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { AccountAvatar } from "../AccountAvatar.tsx";
import { HolderPicker } from "../HolderPicker.tsx";
import { personHolder } from "./usePeopleCandidates.tsx";

/**
 * A field that picks people as chips with faces (`HolderPicker`), searching the nearest
 * `PeopleProvider`'s source as you type: each match shows their face, name, and title (their
 * email without one). It offers only people the source knows, so it suits a mention as well as a
 * form; inviting someone by email is `ManageAccess`'s. Backspace in the empty field removes the
 * last chip. It holds no data: the app passes who's picked and gets the new list back.
 *
 * ```tsx
 * <PeoplePicker value={picked} onChange={setPicked} />
 * ```
 */
export function PeoplePicker({
  value,
  onChange,
  placeholder = "Add people by name or email",
  presence,
  disabled = false,
}: {
  value: ReadonlyArray<DirectoryPerson>;
  onChange: (people: ReadonlyArray<DirectoryPerson>) => void;
  /** Shown while no one is picked, and the field's label for screen readers. */
  placeholder?: string | undefined;
  /**
   * Wraps each match's 32px face, to add the app's presence dot:
   * `(person, face) => <AvatarPresence id={person.id} avatar={32}>{face}</AvatarPresence>`.
   */
  presence?: ((person: DirectoryPerson, face: ReactElement) => ReactNode) | undefined;
  disabled?: boolean | undefined;
}) {
  const { source } = usePeopleStore();
  const [query, setQuery] = useState("");
  const found = usePeopleSearch(source, query);
  const candidates = useMemo(
    () =>
      found.map((person): AccessHolder => {
        const holder = personHolder(person);
        const face = <AccountAvatar name={person.name} src={person.image} size={32} />;
        return presence ? { ...holder, mark: presence(person, face) } : holder;
      }),
    [found, presence],
  );
  // Who each chip and match is, by holder key, to hand people back rather than holders.
  const people = new Map(
    [...value, ...found].map((person) => [personHolderKey(person.id), person]),
  );
  return (
    <HolderPicker
      value={value.map(personHolder)}
      onChange={(holders) => onChange(holders.flatMap((holder) => people.get(holder.key) ?? []))}
      candidates={candidates}
      onSearch={setQuery}
      placeholder={placeholder}
      disabled={disabled}
    />
  );
}
