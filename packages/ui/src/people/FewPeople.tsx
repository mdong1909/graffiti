import { UnstyledButton, VisuallyHidden } from "@mantine/core";
import { fbs } from "fbtee";
import type { ReactNode } from "react";

import { useInsideLink } from "../InsideLink.tsx";
import { OverlapStack } from "../OverlapStack.tsx";
import { TipPopover } from "../TipPopover.tsx";
import { fewPeopleText, shortNameOf } from "./fewPeopleText.ts";
import type { IdentityPerson } from "./identity.tsx";
import { PersonAvatar } from "./PersonAvatar.tsx";
import { PersonName } from "./PersonName.tsx";

import classes from "./FewPeople.module.css";

/** How many faces show before the rest are +N. */
const FACES = 3;

/** A team or a project named before the people, with its own mark. */
export interface FewPeopleGroup {
  readonly name: string;
  /** Its mark, `size` pixels: a `TeamMark`, a project's icon. */
  readonly mark: ReactNode;
  /** Its name as a link with its card, such as a `TeamName`; the plain name without one. */
  readonly label?: ReactNode | undefined;
}

/**
 * Who, in a few words after their faces, where a bare count would say only how many: "Hiroshi",
 * "Hiroshi and SamSample", "Hiroshi and 2 others", or a `group` first, "Traffic Flow and 2 people".
 * Each name links to its page with its card, and "2 others" lists everyone on hover or a tap. A
 * name too long for its place is cut before the count is. On a phone only the marks show, and the
 * words are read out. It takes the text around it, so a chip or a line sets its size and color.
 */
export function FewPeople({
  people,
  group,
  size = 18,
}: {
  /** Whoever matters most first. Someone nobody knows by name yet has their email as their name. */
  people: ReadonlyArray<IdentityPerson>;
  group?: FewPeopleGroup | undefined;
  /** Each face, in pixels. */
  size?: number;
}) {
  const [first, second] = people;
  const named = group === undefined ? first : undefined;
  const rest = people.length - (named === undefined ? 0 : 1);
  const next = group === undefined ? second : first;
  const lead = (
    <Name>
      {group === undefined
        ? named !== undefined && <ShortName person={named} />
        : (group.label ?? group.name)}
    </Name>
  );
  return (
    <span className={classes.root}>
      {group?.mark}
      <OverlapStack
        size={size}
        max={FACES}
        items={people.map((person) => ({
          key: person.id ?? person.name,
          name: person.name,
          mark: <PersonAvatar person={person} size={size} />,
          label: <PersonName person={person} avatar={false} size="sm" />,
        }))}
      />
      <span className={classes.words}>
        {rest > 1 ? (
          <fbt desc="Three people or more, or a team and two or more, such as who something is shared with. first: the first person's or the team's name; others: how many more, like 2 others or 2 people">
            <fbt:param name="first">{lead}</fbt:param> and{" "}
            <fbt:param name="others">
              <Others people={people}>
                {group === undefined
                  ? fbs(
                      [fbs.param("count", rest), " others"],
                      "After someone's name and “and”: how many more people, always 2 or more. Lists everyone",
                    )
                  : fbs(
                      [fbs.param("count", rest), " people"],
                      "After a team's name and “and”: how many people, always 2 or more. Lists everyone",
                    )}
              </Others>
            </fbt:param>
          </fbt>
        ) : rest === 1 && next !== undefined ? (
          <fbt desc="Two people, or a team and a person, named together, such as who something is shared with">
            <fbt:param name="first">{lead}</fbt:param> and{" "}
            <fbt:param name="second">
              <Name>
                <ShortName person={next} />
              </Name>
            </fbt:param>
          </fbt>
        ) : (
          lead
        )}
      </span>
      <VisuallyHidden component="span" className={classes.read}>
        {fewPeopleText(people, group?.name)}
      </VisuallyHidden>
    </span>
  );
}

/** A name that's cut before what follows it is. */
function Name({ children }: { children: ReactNode }) {
  return <span className={classes.name}>{children}</span>;
}

function ShortName({ person }: { person: IdentityPerson }) {
  return (
    <PersonName person={person} avatar={false} inherit fw="inherit" c="inherit">
      {shortNameOf(person)}
    </PersonName>
  );
}

/** "2 others", which lists everyone, or inside a link, the words alone. */
function Others({
  people,
  children,
}: {
  people: ReadonlyArray<IdentityPerson>;
  children: ReactNode;
}) {
  return useInsideLink() ? (
    <span className={classes.others}>{children}</span>
  ) : (
    <TipPopover variant="card" content={<Everyone people={people} />}>
      <UnstyledButton className={classes.others}>{children}</UnstyledButton>
    </TipPopover>
  );
}

function Everyone({ people }: { people: ReadonlyArray<IdentityPerson> }) {
  return (
    <ul className={classes.list}>
      {people.map((person) => (
        <li key={person.id ?? person.name}>
          <PersonName person={person} size="sm" />
        </li>
      ))}
    </ul>
  );
}
