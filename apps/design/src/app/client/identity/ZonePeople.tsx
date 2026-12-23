import { OverlapStack } from "@graffiti/ui/OverlapStack";
import { useViews } from "react-fate";
import type { ViewRef } from "react-fate";

import { PersonAvatar } from "./PersonAvatar.tsx";
import { PersonName } from "./PersonName.tsx";
import { PersonRowView } from "./views.ts";

const MAX_AVATARS = 4;

/** Who's in a time zone, for a `ZoneLabel`: a few faces, then "+N" for the rest. */
export function ZonePeople({ people: refs }: { people: ReadonlyArray<ViewRef<"Person">> }) {
  const people = useViews(PersonRowView, refs);
  return (
    <OverlapStack
      size={18}
      max={MAX_AVATARS}
      items={people.map((person) => ({
        key: String(person.id),
        name: person.name ?? String(person.id),
        mark: <PersonAvatar person={person} size={18} focusable />,
        label: <PersonName person={person} size="sm" avatar={false} />,
      }))}
    />
  );
}
