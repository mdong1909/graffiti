import { ToolHomePage } from "@graffiti/shell/layouts/ToolHomePage.tsx";
import { PeopleDirectory } from "@graffiti/ui/people/PeopleDirectory";
import { useNow } from "@graffiti/ui/TimeProvider";

import { PEOPLE, VIEWER } from "../../estate/settings/people";
import type { Role } from "../../estate/settings/people";
import { FEED_EVENTS } from "../feed/parts/feed-events";
import type { SketchInfo } from "../sketch";

export const sketch: SketchInfo = {
  title: "Everyone",
  summary:
    "You, the estate with who’s been active this week, then the managing agents and the council, with the last thing each did. A face opens the person’s page.",
  tradeOff: "Nothing here can be changed. Members are managed in the estate’s settings.",
  status: "mirror",
  order: 1,
};

export const Sketch = () => {
  const now = useNow() ?? 0;

  const listRole = (role: Role) =>
    PEOPLE.filter((person) => person.role === role).map(({ id, name, isAdmin }) => {
      const last = FEED_EVENTS.find(({ actorName }) => actorName === name);

      return {
        id,
        name,
        href: "/tools/people/person",
        role: isAdmin ? `${role}, admin` : role,
        isViewer: name === VIEWER,
        lastEvent: last ? { ...last, at: now - last.minutesAgo * 60_000 } : null,
      };
    });

  return (
    <ToolHomePage tool={{ name: () => "People" }}>
      <PeopleDirectory
        estate={{ id: "1", name: "Example Gardens" }}
        groups={[
          { title: "Managing agents", people: listRole("Agent") },
          { title: "Council", people: listRole("Council") },
        ]}
      />
    </ToolHomePage>
  );
};
