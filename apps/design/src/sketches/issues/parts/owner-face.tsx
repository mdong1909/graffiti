import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { Button, Menu } from "@mantine/core";
import { CaretDownIcon, UserPlusIcon } from "@phosphor-icons/react";

import { PEOPLE, VIEWER } from "../../../estate/settings/people";

type OwnerFaceProps = {
  owner: string;
  size?: number;
};

export const OwnerFace = ({ owner, size = 28 }: OwnerFaceProps) => (
  <AccountAvatar name={owner} size={size} aria-label={owner} />
);

type OwnerMenuProps = {
  owner: string;
  onChange: (owner: string) => void;
};

/** Who has it, to press and give to someone else. */
export const OwnerMenu = ({ owner, onChange }: OwnerMenuProps) => (
  <Menu position="bottom-start">
    <Menu.Target>
      <Button
        variant="subtle"
        color="gray"
        size="compact-sm"
        leftSection={<OwnerFace owner={owner} size={20} />}
        rightSection={<CaretDownIcon size={12} />}
      >
        {owner}
      </Button>
    </Menu.Target>
    <Menu.Dropdown>
      {owner !== VIEWER && (
        <>
          <Menu.Item leftSection={<UserPlusIcon size={14} />} onClick={() => onChange(VIEWER)}>
            Take it
          </Menu.Item>
          <Menu.Divider />
        </>
      )}
      {PEOPLE.filter(({ name }) => name !== owner && name !== VIEWER).map(({ name }) => (
        <Menu.Item
          key={name}
          leftSection={<AccountAvatar name={name} size={20} />}
          onClick={() => onChange(name)}
        >
          {name}
        </Menu.Item>
      ))}
    </Menu.Dropdown>
  </Menu>
);
