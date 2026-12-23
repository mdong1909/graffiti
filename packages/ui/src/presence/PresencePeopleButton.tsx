import { UnstyledButton } from "@mantine/core";
import type { ReactNode } from "react";

import { Popover } from "../Popover.tsx";
import { PresencePeopleList } from "./PresencePeopleList.tsx";
import type { PresencePeopleListProps } from "./PresencePeopleList.tsx";

import classes from "./Presence.module.css";

/**
 * Any presence mark that opens the people list on click: `PresenceStack` is one, and a composer's
 * watchers or `TypingIndicator` go inside one. `label` names the mark for screen readers.
 */
export function PresencePeopleButton({
  label,
  children,
  ...list
}: PresencePeopleListProps & {
  /** The button's accessible name, since the mark inside is faces: "5 people here". */
  label: string;
  children: ReactNode;
}) {
  return (
    <Popover label={list.title} position="bottom-end" shadow="md">
      <Popover.Target>
        <UnstyledButton className={classes.trigger} aria-label={label}>
          {children}
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown>
        <PresencePeopleList {...list} />
      </Popover.Dropdown>
    </Popover>
  );
}
