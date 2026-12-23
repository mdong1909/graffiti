import type { PresencePerson } from "@graffiti/shared/presence/person.ts";
import { seenByLabel } from "@graffiti/shared/presence/seen.ts";
import { ACCENT_CLASS, accentStyle } from "@graffiti/shared/theme/color.ts";
import { Tooltip, VisuallyHidden } from "@mantine/core";
import { ChecksIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { AccountAvatar } from "../AccountAvatar.tsx";
import { OverlapStack } from "../OverlapStack.tsx";

import classes from "./Presence.module.css";

/** Faces drawn before the rest are +N. */
const SEEN_FACES = 5;
const FACE = 16;

/**
 * A message with who has seen it, or `null` while no one has, under its end. The mark hangs in the
 * space between messages, which has to be at least 18px, so nothing on the page moves as people
 * read and it goes from one message to the next. Put every message in one, seen or not.
 */
export function SeenUnder({
  seen,
  className,
  children,
}: {
  seen: Parameters<typeof SeenBy>[0] | null;
  className?: string | undefined;
  /** The message. */
  children: ReactNode;
}) {
  return (
    <div className={[classes.seenUnder, className].filter(Boolean).join(" ")}>
      {children}
      {seen && (
        <div className={classes.seenPlace}>
          <SeenBy {...seen} />
        </div>
      )}
    </div>
  );
}

/**
 * Who has seen something, under it: the blue double check, then their faces, with first names
 * beside them for one or two people, or "Seen by everyone", always the same check. Nothing until
 * someone has seen it, never you (`seenBy` leaves you out), and never a bare number. Past two,
 * the tip names everyone. Under a message, `SeenUnder` places it.
 */
export function SeenBy({
  people,
  everyone = false,
}: {
  /** Everyone but you who has seen it, from `seenBy`. */
  people: ReadonlyArray<Pick<PresencePerson, "id" | "name" | "src" | "color">>;
  /** Every member but you has seen it. */
  everyone?: boolean;
}) {
  if (people.length === 0) {
    return null;
  }
  const label = seenByLabel(people);
  const named = people.length <= 2;
  return (
    <Tooltip label={label} disabled={named && !everyone}>
      <span className={classes.seen}>
        <ChecksIcon size={14} className={classes.seenCheck} aria-hidden />
        {everyone ? (
          <span className={classes.seenText}>Seen by everyone</span>
        ) : (
          <>
            {!named && <VisuallyHidden component="span">{label}</VisuallyHidden>}
            <OverlapStack
              size={FACE}
              max={SEEN_FACES}
              items={people.map((person) => ({
                key: person.id,
                name: person.name,
                mark: (
                  <AccountAvatar
                    name={person.name}
                    src={person.src}
                    size={FACE}
                    variant="light"
                    color="accent"
                    className={ACCENT_CLASS}
                    style={accentStyle(person.color)}
                  />
                ),
              }))}
              aria-hidden
            />
            {named && <span className={classes.seenText}>{label}</span>}
          </>
        )}
      </span>
    </Tooltip>
  );
}
