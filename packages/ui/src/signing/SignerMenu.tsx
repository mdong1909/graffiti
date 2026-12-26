import type { TRecipientColor } from "@graffiti/shared/recipient-colors.ts";
import { ActionIcon, Group, Menu, Text } from "@mantine/core";
import { ArrowRightIcon, CaretDownIcon, UserPlusIcon, UsersIcon } from "@phosphor-icons/react";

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
  const index = signers.findIndex(({ id }) => id === activeId);
  const active = signers[index];
  const next = signers.length > 1 ? signers[(index + 1) % signers.length] : undefined;

  return (
    <div>
      <Text size="xs" c="dimmed" mb={6} className={classes.heading}>
        Fields for
      </Text>
      {active ? (
        <Group gap="xs" wrap="nowrap">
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
                {next && (
                  <Text span size="xs" c="dimmed">
                    {index + 1} / {signers.length}
                  </Text>
                )}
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
          {next && (
            <ActionIcon
              variant="default"
              size={40}
              disabled={isDisabled}
              aria-label={"Next signer, " + next.label}
              title={"Next signer, " + next.label}
              onClick={() => onChoose(next.id)}
            >
              <ArrowRightIcon size={18} />
            </ActionIcon>
          )}
        </Group>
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
