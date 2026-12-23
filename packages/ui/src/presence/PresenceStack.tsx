import { avatarHere, hereCount, presenceTip } from "@graffiti/shared/presence/person.ts";
import { Tooltip } from "@mantine/core";

import { AccountAvatar } from "../AccountAvatar.tsx";
import { OverlapStack } from "../OverlapStack.tsx";
import { PersonShortName } from "../PersonShortName.tsx";
import { PresencePeopleButton } from "./PresencePeopleButton.tsx";
import type { PresencePeopleListProps } from "./PresencePeopleList.tsx";

import classes from "./Presence.module.css";

/** A face in the strip, 22px beside a first name and 24px in the faces past `max`. */
const NAMED_FACE = 22;
const STACKED_FACE = 24;

/**
 * Who else is on this thing, for its header: each face in their color with their first name, up
 * to `max`, then faces and +N past it. Idle people fade. Hovering a face names that one person,
 * and clicking opens the people list. Draws nothing when nobody else is here; never you.
 */
export function PresenceStack({
  people,
  max = 3,
  ...list
}: PresencePeopleListProps & {
  /** How many get a first name before the strip turns to faces and +N. */
  max?: number;
}) {
  if (people.length === 0) {
    return null;
  }
  return (
    <PresencePeopleButton people={people} label={hereCount(people.length)} {...list}>
      {people.length > max ? (
        <OverlapStack
          size={STACKED_FACE}
          max={max}
          items={people.map((person) => ({
            key: person.id,
            name: person.name,
            mark: (
              <Tooltip label={presenceTip(person)}>
                <AccountAvatar
                  name={person.name}
                  src={person.src}
                  size={STACKED_FACE}
                  here={avatarHere(person)}
                />
              </Tooltip>
            ),
          }))}
          aria-hidden
        />
      ) : (
        <span className={classes.names}>
          {people.map((person) => (
            <PersonShortName
              key={person.id}
              name={person.name}
              idle={person.state === "idle"}
              avatar={
                <AccountAvatar
                  name={person.name}
                  src={person.src}
                  size={NAMED_FACE}
                  here={avatarHere(person)}
                />
              }
              tip={presenceTip(person)}
            />
          ))}
        </span>
      )}
    </PresencePeopleButton>
  );
}
