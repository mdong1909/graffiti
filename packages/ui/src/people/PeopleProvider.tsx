import { PeopleContext, createPeopleStore } from "@graffiti/client/people/peopleStore.ts";
import type { PeopleDirectory } from "@graffiti/shared/people/directory.ts";
import { useMemo } from "react";
import type { ReactNode } from "react";

/**
 * Where `usePeople`, `PeoplePicker`, and anything else that names coworkers find them: the app's
 * people source in the browser, set once around the app. It keeps everyone it has read while
 * it's mounted, so keep `source` the same object (a module constant or `useMemo`).
 *
 * ```tsx
 * <PeopleProvider source={appPeople}>{children}</PeopleProvider>
 * ```
 */
export function PeopleProvider({
  source,
  children,
}: {
  source: Pick<PeopleDirectory, "search" | "people">;
  children: ReactNode;
}) {
  const store = useMemo(() => createPeopleStore(source), [source]);
  return <PeopleContext value={store}>{children}</PeopleContext>;
}
