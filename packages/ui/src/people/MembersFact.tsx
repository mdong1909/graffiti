/// <reference types="fbtee/ReactTypes.d.ts" />

import { Anchor } from "@mantine/core";
import { UsersIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { FactDetail } from "../FactDetail.tsx";
import { OverlapStack } from "../OverlapStack.tsx";
import type { OverlapStackItem } from "../OverlapStack.tsx";
import { PageFact } from "../PageFact.tsx";

/** How many faces stand before how many people there are. */
const MEMBER_FACES = 3;
/** Each face's size: the mark every value in a `FactGrid` starts behind. */
const FACE_SIZE = 20;

/**
 * Who's on a team, among its page's facts: a few of their faces and how many there are, linking to
 * all of them further down the page. `children` adds what an app knows about them ("4 in Bastion"),
 * quieter.
 *
 * ```tsx
 * <MembersFact
 *   people={team.members}
 *   face={(person, size) => <PersonAvatar person={person} size={size} linked={false} />}
 *   count={team.memberCount}
 *   href={permalinkHref("members")}
 * />
 * ```
 */
export function MembersFact<Person extends { id: unknown; name: string | null }>({
  people,
  face,
  count,
  href,
  children,
}: {
  /** Its members, the lead first; only the first few are drawn. */
  people: ReadonlyArray<Person>;
  /** Draws someone's face at `size` pixels. */
  face: (person: Person, size: number) => ReactNode;
  /** How many there are, which may be more than `people` lists. */
  count: number;
  /** The section that lists them all. */
  href: string;
  children?: ReactNode | undefined;
}) {
  const faces = people.slice(0, MEMBER_FACES).map((person): OverlapStackItem => ({
    key: String(person.id),
    name: person.name ?? "",
    mark: face(person, FACE_SIZE),
  }));
  return (
    <PageFact
      mark={
        faces.length > 0 ? (
          <OverlapStack size={FACE_SIZE} max={MEMBER_FACES} aria-hidden items={faces} />
        ) : (
          <UsersIcon size={16} />
        )
      }
    >
      <Anchor href={href} inherit>
        <fbt desc="How many people are on a team, on its page">
          <fbt:plural count={count} many="people" showCount="yes">
            person
          </fbt:plural>
        </fbt>
      </Anchor>
      {children !== undefined && <FactDetail>{children}</FactDetail>}
    </PageFact>
  );
}
