import { lineText, withoutActor } from "@graffiti/shared/lines/lineSentence.ts";

import { AccountAvatar } from "../AccountAvatar.tsx";
import { Badge } from "../Badge.tsx";
import { ListRow } from "../ListRow.tsx";
import { RelativeTime } from "../RelativeTime.tsx";
import { RowList } from "../RowList.tsx";
import { Section } from "../Section.tsx";
import { Sections } from "../Sections.tsx";

export type DirectoryPerson = {
  id: string;
  name: string;
  /** Their picture. Without one they get their initials. */
  src?: string | undefined;
  /** Their own page. */
  href: string;
  isAdmin: boolean;
  isViewer: boolean;
  /** The latest thing they did, or null for nothing yet. */
  lastEvent: { title: string; sentence: string; at: number } | null;
};

type PeopleDirectoryProps = {
  /** A group with nobody in it is left out. */
  groups: ReadonlyArray<{
    title: string;
    people: ReadonlyArray<DirectoryPerson>;
  }>;
};

/** Everyone, in a card for each group, with the last thing each did. A row opens the person's log. */
export const PeopleDirectory = ({ groups }: PeopleDirectoryProps) => (
  <Sections>
    {groups
      .filter(({ people }) => people.length > 0)
      .map(({ title, people }) => (
        <Section key={title} title={title}>
          <RowList bordered>
            {people.map(({ id, name, src, href, isAdmin, isViewer, lastEvent }) => (
              <ListRow
                key={id}
                href={href}
                mark={<AccountAvatar name={name} src={src} size={36} />}
                title={isViewer ? `${name} (you)` : name}
                summary={
                  lastEvent
                    ? lineText(withoutActor(lastEvent.sentence), { target: lastEvent.title })
                    : "Nothing yet"
                }
                time={lastEvent ? <RelativeTime at={lastEvent.at} /> : undefined}
                status={isAdmin ? <Badge size="xs">Admin</Badge> : undefined}
              />
            ))}
          </RowList>
        </Section>
      ))}
  </Sections>
);
