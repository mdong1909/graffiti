import { ToolHomePage } from "@graffiti/shell/layouts/ToolHomePage.tsx";
import { PeopleDirectory } from "@graffiti/ui/people/PeopleDirectory";
import { useNow } from "@graffiti/ui/TimeProvider";

import { PEOPLE, VIEWER } from "../../estate/settings/people";
import type { Role } from "../../estate/settings/people";
import { EVENTS } from "../feed/parts/estate-feed";
import type { SketchInfo } from "../sketch";

export const sketch: SketchInfo = {
  title: "Everyone",
  summary:
    "The managing agents and the council, with the last thing each did. A row opens the person’s log.",
  tradeOff: "Nothing here can be changed. Members are managed in the estate’s settings.",
  status: "mirror",
  order: 1,
};

export const Sketch = () => {
  const now = useNow() ?? 0;

  const listRole = (role: Role) =>
    PEOPLE.filter((person) => person.role === role).map(({ id, name, isAdmin }) => {
      const last = EVENTS.find(({ actorName }) => actorName === name);

      return {
        id,
        name,
        href: "/tools/people/person",
        isAdmin,
        isViewer: name === VIEWER,
        lastEvent: last ? { ...last, at: now - last.minutesAgo * 60_000 } : null,
      };
    });

  return (
    <ToolHomePage tool={{ name: () => "People" }}>
      <PeopleDirectory
        groups={[
          { title: "Managing agents", people: listRole("Agent") },
          { title: "Council", people: listRole("Council") },
        ]}
      />
    </ToolHomePage>
  );
};
