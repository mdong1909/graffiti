import { avatarHere, PRESENCE_STATE_WORDS } from "@graffiti/shared/presence/person.ts";
import type { PresencePerson, PresenceState } from "@graffiti/shared/presence/person.ts";
import { Text } from "@mantine/core";
import { EyeIcon, MoonIcon, PencilSimpleIcon, UsersThreeIcon } from "@phosphor-icons/react";

import { AccountAvatar } from "../AccountAvatar.tsx";
import { TypingHops } from "./TypingHops.tsx";

import classes from "./Presence.module.css";

const PRESENCE_GROUPS: ReadonlyArray<{ state: PresenceState; icon: typeof EyeIcon }> = [
  { state: "writing", icon: PencilSimpleIcon },
  { state: "viewing", icon: UsersThreeIcon },
  { state: "idle", icon: MoonIcon },
];

/** The words for `live` people: an eye's label, and the legend under the list. */
export const LIVE_NOTE = "Sees drafts as they’re written";

export type PresencePeopleListProps = {
  people: ReadonlyArray<PresencePerson>;
  /** What they're all on, heading the list: "On this thread", "On this page". */
  title: string;
  /** What `live` means where it's used, for the eye and the legend: "Sees prompts as they’re written". */
  liveNote?: string;
};

/**
 * The one list every presence mark opens: everyone here, grouped by writing, viewing, and idle,
 * each face in their color, writers with hops, and an eye on people who see drafts as they're
 * written, with a legend under the list when anyone does. `PresencePeopleButton` opens it.
 */
export function PresencePeopleList({
  people,
  title,
  liveNote = LIVE_NOTE,
}: PresencePeopleListProps) {
  return (
    <div className={classes.list}>
      <div className={classes.listHead}>
        <Text fz="sm" fw={600}>
          {title}
        </Text>
        <Text fz="xs" c="dimmed">
          {people.length} here
        </Text>
      </div>
      {PRESENCE_GROUPS.map((group) => {
        const rows = people.filter((person) => person.state === group.state);
        if (rows.length === 0) {
          return null;
        }
        return (
          <div key={group.state} className={classes.group}>
            <div className={classes.groupHead}>
              <group.icon size={12} weight="bold" aria-hidden />
              {PRESENCE_STATE_WORDS[group.state]}
            </div>
            {rows.map((person) => (
              <div
                key={person.id}
                className={classes.row}
                data-idle={person.state === "idle" || undefined}
              >
                <AccountAvatar
                  name={person.name}
                  src={person.src}
                  size={24}
                  here={avatarHere(person)}
                />
                <span className={classes.rowName}>{person.name}</span>
                {person.state === "writing" && <TypingHops size={5} />}
                {person.live && (
                  <EyeIcon size={15} className={classes.live} aria-label={liveNote} role="img" />
                )}
              </div>
            ))}
          </div>
        );
      })}
      {people.some((person) => person.live) && (
        <div className={classes.legend}>
          <EyeIcon size={13} className={classes.live} aria-hidden />
          <Text fz="xs" c="dimmed">
            {liveNote}
          </Text>
        </div>
      )}
    </div>
  );
}
