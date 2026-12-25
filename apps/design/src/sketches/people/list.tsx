import { ToolHomePage } from "@graffiti/shell/layouts/ToolHomePage.tsx";
import { PeopleDirectory } from "@graffiti/ui/people/PeopleDirectory";

import { PEOPLE, VIEWER } from "../../estate/settings/people";
import type { Role } from "../../estate/settings/people";
import type { SketchInfo } from "../sketch";

export const sketch: SketchInfo = {
  title: "Everyone",
  summary:
    "Gravity’s People page for one estate: you, then the managing agents and the council in columns. A row opens the person’s page.",
  tradeOff: "Nothing here can be changed. Members are managed in the estate’s settings.",
  status: "mirror",
  order: 1,
};

export const Sketch = () => (
  <ToolHomePage tool={{ name: () => "People" }}>
    <PeopleDirectory
      groups={[
        {
          title: "You",
          people: PEOPLE.filter(({ name }) => name === VIEWER).map(({ id, name, role }) => ({
            id,
            name,
            href: PERSON_HREF,
            caption: `${role}, admin`,
          })),
        },
        { title: "Managing agents", people: listRole("Agent") },
        { title: "Council", people: listRole("Council") },
      ]}
    />
  </ToolHomePage>
);

const PERSON_HREF = "/tools/people/person";

const listRole = (role: Role) =>
  PEOPLE.filter((person) => person.role === role && person.name !== VIEWER).map(
    ({ id, name, email, isAdmin }) => ({
      id,
      name,
      href: PERSON_HREF,
      caption: email,
      detail: isAdmin ? "Admin" : undefined,
    }),
  );
