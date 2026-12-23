import { permalinkHref } from "@graffiti/shared/permalinks.ts";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { TimePlace } from "@graffiti/ui/timePlace";
import { Text } from "@mantine/core";
import type { ReactNode } from "react";

import type { PersonLike, PersonRef } from "./person.ts";
import { PersonName } from "./PersonName.tsx";

import classes from "./Byline.module.css";

/**
 * Who wrote a comment or post and when, over what it says: the author's full name, linking to
 * their profile with their card, the viewer's own as much as anyone's, then the time, which
 * links to the item itself (`#<target>`, the id `usePermalinkTarget` gives it), and "(edited)"
 * when it changed since. Anything after, like a Hidden badge, goes in `children`. It sits beside
 * the author's photo, so the name draws no avatar of its own.
 */
export function Byline({
  person,
  at,
  target,
  verb = "Posted",
  edited = false,
  children,
}: {
  /** The author, or null when the source doesn't say ("Someone"). */
  person: PersonRef | PersonLike | null;
  /** When it was written, in ms since the epoch. */
  at: number | null;
  /** The item's id on the page, from `permalinkId`. */
  target: string;
  /** What the time is of, said first in its tooltip: "Posted", "Commented". */
  verb?: string | undefined;
  edited?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={classes.byline}>
      {person ? (
        <PersonName person={person} size="sm" fw={600} avatar={false} className={classes.name} />
      ) : (
        <Text span size="sm" fw={600}>
          Someone
        </Text>
      )}
      {at !== null && (
        <span className={classes.meta}>
          <TimePlace value="conversation">
            <RelativeTime at={at} verb={verb} href={permalinkHref(target)} />
          </TimePlace>
          {edited && <span>(edited)</span>}
        </span>
      )}
      {children}
    </div>
  );
}
