import { Tooltip, UnstyledButton, VisuallyHidden } from "@mantine/core";
import { fbs } from "fbtee";
import { useCallback, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

import { useInsideLink } from "../InsideLink.tsx";
import { OverlapStack } from "../OverlapStack.tsx";
import { TipPopover } from "../TipPopover.tsx";
import { fewPeopleText, shortNameOf } from "./fewPeopleText.ts";
import type { IdentityPerson } from "./identity.tsx";
import { PersonAvatar } from "./PersonAvatar.tsx";
import { PersonName } from "./PersonName.tsx";

import classes from "./FewPeople.module.css";

const rootVars = (size: number): CSSProperties & Record<"--few-people-size", string> => ({
  "--few-people-size": `${size}px`,
});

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
 * name is never cut: where the words don't fit, and on a phone, only the marks show, the words are
 * read out, and the marks list everyone. It takes the text around it, so a chip or a line sets its
 * size and color.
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
  const [marksAlone, watch] = useMarksAlone();
  const insideLink = useInsideLink();
  const [first, second] = people;
  const named = group === undefined ? first : undefined;
  const rest = people.length - (named === undefined ? 0 : 1);
  const next = group === undefined ? second : first;
  const lead =
    group === undefined
      ? named !== undefined && <ShortName person={named} />
      : (group.label ?? group.name);
  const marks = (
    <>
      {group?.mark}
      <OverlapStack
        size={size}
        max={FACES}
        aria-hidden
        items={people.map((person) => ({
          key: person.id ?? person.name,
          name: person.name,
          mark: <PersonAvatar person={person} size={size} />,
        }))}
      />
      <VisuallyHidden component="span" className={classes.read}>
        {fewPeopleText(people, group?.name)}
      </VisuallyHidden>
    </>
  );
  return (
    <span
      ref={watch}
      className={classes.root}
      data-marks-alone={marksAlone || undefined}
      style={rootVars(size)}
    >
      {!marksAlone ? (
        <span className={classes.marks}>{marks}</span>
      ) : insideLink ? (
        <Tooltip label={<Names people={people} group={group} />}>
          <span className={classes.marks}>{marks}</span>
        </Tooltip>
      ) : (
        <TipPopover variant="card" content={<Everyone people={people} group={group} />}>
          <UnstyledButton className={classes.marks}>{marks}</UnstyledButton>
        </TipPopover>
      )}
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
              <ShortName person={next} />
            </fbt:param>
          </fbt>
        ) : (
          lead
        )}
      </span>
    </span>
  );
}

/**
 * Whether only the marks show: the words wrapped under them, where the style hides them, or aren't
 * drawn on a phone. The style does both by itself, so this only gives the marks their list.
 */
function useMarksAlone() {
  const [alone, setAlone] = useState(false);
  const watch = useCallback((root: HTMLSpanElement) => {
    const words = root.querySelector<HTMLElement>(":scope > :last-child");
    if (words === null) {
      return undefined;
    }
    const observer = new ResizeObserver(() =>
      setAlone(words.offsetHeight === 0 || words.offsetTop >= root.offsetTop + root.offsetHeight),
    );
    observer.observe(root);
    observer.observe(words);
    return () => observer.disconnect();
  }, []);
  return [alone, watch] as const;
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

/** Everyone by name, a line each, where a link can't hold more of them. */
function Names({
  people,
  group,
}: {
  people: ReadonlyArray<IdentityPerson>;
  group: FewPeopleGroup | undefined;
}) {
  return (
    <span className={classes.names}>
      {[...(group === undefined ? [] : [group]), ...people].map(({ name }) => name).join("\n")}
    </span>
  );
}

function Everyone({
  people,
  group,
}: {
  people: ReadonlyArray<IdentityPerson>;
  group?: FewPeopleGroup | undefined;
}) {
  return (
    <ul className={classes.list}>
      {group === undefined ? null : (
        <li className={classes.group}>
          {group.mark}
          {group.label ?? group.name}
        </li>
      )}
      {people.map((person) => (
        <li key={person.id ?? person.name}>
          <PersonName person={person} size="sm" />
        </li>
      ))}
    </ul>
  );
}
