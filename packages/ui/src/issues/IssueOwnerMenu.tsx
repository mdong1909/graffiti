import { Button, Menu } from "@mantine/core";
import { CaretDownIcon, CheckIcon, UserPlusIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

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
};

/** Who has an issue, to press and give to someone else. Whoever has it is in the menu too, ticked. */
export const IssueOwnerMenu = ({ owner, people, viewerId, onChange }: IssueOwnerMenuProps) => (
  <Menu position="bottom-start">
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
    <Menu.Dropdown>
      {owner.id !== viewerId && people.some(({ id }) => id === viewerId) && (
        <>
          <Menu.Item leftSection={<UserPlusIcon size={14} />} onClick={() => onChange(viewerId)}>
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
