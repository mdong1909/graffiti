import type { TRecipientColor } from "@graffiti/shared/recipient-colors.ts";
import { Menu, Text } from "@mantine/core";
import { CaretDownIcon, UserPlusIcon, UsersIcon } from "@phosphor-icons/react";

import { SignerDot, signerColorStyle } from "./SignerDot.tsx";

import classes from "./SignerMenu.module.css";

export type MenuSigner = {
  id: number | string;
  label: string;
  color: TRecipientColor;
};

type SignerMenuProps = {
  /** Whoever can have fields. */
  signers: ReadonlyArray<MenuSigner>;
  activeId: MenuSigner["id"] | null;
  onChoose: (id: MenuSigner["id"]) => void;
  onManage: () => void;
  isDisabled?: boolean;
};

/** Who the next fields are for, with a way to change who signs. With nobody yet, it goes straight there. */
export const SignerMenu = ({
  signers,
  activeId,
  onChoose,
  onManage,
  isDisabled = false,
}: SignerMenuProps) => {
  const active = signers.find(({ id }) => id === activeId);

  return (
    <div>
      <Text size="xs" c="dimmed" mb={6} className={classes.heading}>
        Fields for
      </Text>
      {active ? (
        <Menu width="target" position="bottom-start">
          <Menu.Target>
            <button
              type="button"
              aria-label={`Fields for ${active.label}`}
              className={classes.signer}
              style={signerColorStyle(active.color)}
              disabled={isDisabled}
            >
              <SignerDot color={active.color} />
              <span className={classes.name}>{active.label}</span>
              <CaretDownIcon size={12} weight="bold" />
            </button>
          </Menu.Target>
          <Menu.Dropdown>
            {signers.map((signer) => (
              <Menu.Item
                key={signer.id}
                leftSection={<SignerDot color={signer.color} />}
                onClick={() => onChoose(signer.id)}
              >
                {signer.label}
              </Menu.Item>
            ))}
            <Menu.Divider />
            <Menu.Item leftSection={<UsersIcon size={14} />} onClick={onManage}>
              Manage signers
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      ) : (
        <button
          type="button"
          className={classes.signer}
          data-empty
          disabled={isDisabled}
          onClick={onManage}
        >
          <UserPlusIcon size={16} />
          <span className={classes.name}>Add who signs</span>
        </button>
      )}
    </div>
  );
};
