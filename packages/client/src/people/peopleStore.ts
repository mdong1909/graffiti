import type { DirectoryPerson, PeopleDirectory } from "@graffiti/shared/people/directory.ts";
import { createContext, useContext } from "react";

/**
 * The people `PeopleProvider` has read, for `usePeople` and `PeoplePicker`. Asks made in one
 * render (every mention in a thread) go to the source as one `people(ids)` call, and each person
 * is read once for as long as the provider is mounted.
 */
export interface PeopleStore {
  source: Pick<PeopleDirectory, "search" | "people">;
  subscribe: (listener: () => void) => () => void;
  /**
   * Everyone read so far, by lowercased email, null for someone the source doesn't know. A new
   * map after every read, for `useSyncExternalStore`.
   */
  snapshot: () => ReadonlyMap<string, DirectoryPerson | null>;
  /** Reads everyone in `ids` the store hasn't read or asked for yet. */
  want: (ids: ReadonlyArray<string>) => void;
}

/** How the store keys a person: their email, trimmed and lowercased. */
export const personKey = (id: string) => id.trim().toLowerCase();

export function createPeopleStore(source: Pick<PeopleDirectory, "search" | "people">): PeopleStore {
  let people: ReadonlyMap<string, DirectoryPerson | null> = new Map();
  const asked = new Set<string>();
  const listeners = new Set<() => void>();
  let queued: Array<string> = [];

  const flush = () => {
    const ids = queued;
    queued = [];
    source.people(ids).then(
      (found) => {
        const next = new Map(people);
        for (const id of ids) {
          next.set(id, null);
        }
        for (const person of found) {
          next.set(personKey(person.id), person);
        }
        people = next;
        for (const listener of listeners) {
          listener();
        }
      },
      () => {
        // Asked again the next time something wants them, rather than never.
        for (const id of ids) {
          asked.delete(id);
        }
      },
    );
  };

  return {
    source,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    snapshot: () => people,
    want: (ids) => {
      const fresh = ids.map(personKey).filter((id) => !people.has(id) && !asked.has(id));
      if (fresh.length === 0) {
        return;
      }
      for (const id of fresh) {
        asked.add(id);
      }
      if (queued.length === 0) {
        // After every effect in this commit has asked, so they share one read.
        queueMicrotask(flush);
      }
      queued.push(...new Set(fresh));
    },
  };
}

export const PeopleContext = createContext<PeopleStore | null>(null);

export function usePeopleStore(): PeopleStore {
  const store = useContext(PeopleContext);
  if (!store) {
    throw new Error("Draw people inside a PeopleProvider, which says where to find them.");
  }
  return store;
}
