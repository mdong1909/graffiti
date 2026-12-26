import { Button, Menu } from "@mantine/core";
import { CaretDownIcon, CheckIcon, UserPlusIcon } from "@phosphor-icons/react";
import { useRef } from "react";
import type { ReactNode } from "react";

import { ShortcutHint } from "../ShortcutHint.tsx";
import { ShortcutPress } from "../ShortcutPress.tsx";
import { useShortcut, useShortcutProps } from "../shortcuts/react.tsx";
import { CHANGE_ISSUE_OWNER, TAKE_ISSUE } from "./shortcuts.ts";

export type IssuePerson = {
  id: string;
  name: string;
  /** Their picture, 20px. */
  face: ReactNode;
};

type IssueOwnerMenuProps = {
  owner: IssuePerson;
  /** Everyone it can be given to. */
  people: ReadonlyArray<IssuePerson>;
  /** Whoever is looking, who can take it. */
  viewerId: string;
  onChange: (id: string) => void;
  /** Whether its keys work, for the one issue that's open. */
  hasShortcut?: boolean;
};

/** Who has an issue, to press and give to someone else. Whoever has it is in the menu too, ticked. */
export const IssueOwnerMenu = ({
  owner,
  people,
  viewerId,
  onChange,
  hasShortcut = false,
}: IssueOwnerMenuProps) => {
  const canTake = owner.id !== viewerId && people.some(({ id }) => id === viewerId);

  const dropdown = useRef<HTMLDivElement>(null);
  const takeItem = useRef<HTMLButtonElement>(null);

  useShortcut(TAKE_ISSUE, () => onChange(viewerId), { when: hasShortcut && canTake });

  // An open menu has the keys to itself, so the one it shows is bound for it too.
  useShortcut(TAKE_ISSUE, () => takeItem.current?.click(), {
    when: hasShortcut && canTake,
    layer: dropdown,
  });

  const takeProps = useShortcutProps(hasShortcut ? TAKE_ISSUE : null);

  return (
    <Menu position="bottom-start">
      <ShortcutPress shortcut={hasShortcut ? CHANGE_ISSUE_OWNER : undefined}>
        <Menu.Target>
          <Button
            variant="subtle"
            color="gray"
            size="compact-sm"
            maw="100%"
            aria-label={`Owner: ${owner.name}`}
            leftSection={owner.face}
            rightSection={<CaretDownIcon size={12} />}
          >
            {owner.name}
          </Button>
        </Menu.Target>
      </ShortcutPress>
      <Menu.Dropdown ref={dropdown}>
        {canTake && (
          <>
            <Menu.Item
              ref={takeItem}
              {...takeProps}
              leftSection={<UserPlusIcon size={14} />}
              rightSection={hasShortcut && <ShortcutHint shortcut={TAKE_ISSUE} />}
              onClick={() => onChange(viewerId)}
            >
              Take it
            </Menu.Item>
            <Menu.Divider />
          </>
        )}
        {people.map(
          ({ id, name, face }) =>
            // "Take it" stands for the viewer.
            (id === owner.id || id !== viewerId) && (
              <Menu.Item
                key={id}
                leftSection={face}
                rightSection={id === owner.id && <CheckIcon size={14} />}
                aria-current={id === owner.id || undefined}
                onClick={() => {
                  if (id !== owner.id) {
                    onChange(id);
                  }
                }}
              >
                {name}
              </Menu.Item>
            ),
        )}
      </Menu.Dropdown>
    </Menu>
  );
};
