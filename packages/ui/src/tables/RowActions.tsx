import { usePhone } from "@graffiti/client/phone.ts";
import { ActionIcon, Menu, Tooltip } from "@mantine/core";
import { DotsThreeIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useRef, useState } from "react";

import { AppLink } from "../AppLink.tsx";

import classes from "./RowActions.module.css";

export type RowAction = {
  label: string;
  icon: Icon;
  isDisabled?: boolean;
} & ({ href: string; onSelect?: undefined } | { href?: undefined; onSelect?: () => void });

export type RowIconAction = RowAction & {
  /** The one a phone keeps beside the menu, which takes the others. */
  isMain?: boolean;
  /** The row is waiting on the reader, so it's tinted. */
  isYourTurn?: boolean;
};

export type RowMenuAction = RowAction & {
  isDestructive?: boolean;
};

type RowActionsProps = {
  /** What the row is called, for the menu button: "More for Lift contract". */
  name: string;
  /** Icons in the strip. The ones every row has go last, so they line up down the column. */
  actions: ReadonlyArray<RowIconAction>;
  /** Everything else. One already in the strip is left out. */
  menu?: ReadonlyArray<RowMenuAction>;
};

/**
 * What can be done to a table's row: icons in one strip, ending in a ⋯ menu for the rest. Goes in the
 * table's last column, with `isNumber` to sit at its end. The menu opens beside the column, never
 * over another row's icons. A phone keeps the main icon beside the menu, which takes the others.
 */
export const RowActions = ({ name, actions, menu = [] }: RowActionsProps) => {
  const isPhone = usePhone() === true;
  const strip = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [offset, setOffset] = useState(MENU_GAP);

  const menuActions = menu.filter(
    ({ label }) => !actions.some((action) => action.label === label && !action.isDisabled),
  );
  const phoneActions = actions.filter((action) => !action.isMain && !action.isDisabled);
  const items: ReadonlyArray<RowMenuAction> = isPhone
    ? [...phoneActions, ...menuActions]
    : menuActions;

  const onOpenChange = (isOpening: boolean) => {
    if (isOpening && strip.current) {
      setOffset(getStripsWidth(strip.current) + MENU_GAP);
    }

    setIsOpen(isOpening);
  };

  if (actions.length === 0 && menuActions.length === 0) {
    return null;
  }

  return (
    <div
      ref={strip}
      role="group"
      aria-label={`Actions for ${name}`}
      className={classes.strip}
      data-row-actions
      onClick={(event) => event.stopPropagation()}
    >
      {actions.map((action) => (
        <StripIcon key={action.label} action={action} />
      ))}

      {(menuActions.length > 0 || phoneActions.length > 0) && (
        <Menu
          opened={isOpen}
          onChange={onOpenChange}
          position="left-start"
          offset={offset}
          width={208}
        >
          <Menu.Target>
            <ActionIcon
              variant="default"
              size={28}
              className={classes.icon}
              aria-label={`More for ${name}`}
              data-phone-only={menuActions.length === 0 || undefined}
            >
              <DotsThreeIcon size={16} weight="bold" />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            {items.map((action) => (
              <MenuItem key={action.label} action={action} />
            ))}
          </Menu.Dropdown>
        </Menu>
      )}
    </div>
  );
};

const StripIcon = ({ action }: { action: RowIconAction }) => {
  const { label, icon: Glyph, isDisabled = false, isMain = false, isYourTurn = false } = action;

  const shared = {
    variant: isYourTurn ? "light" : "default",
    color: isYourTurn ? "accent" : undefined,
    size: 28,
    className: classes.icon,
    "aria-label": label,
    "data-wide-only": !isMain || undefined,
    "data-your-turn": isYourTurn || undefined,
  };

  return (
    <Tooltip label={label}>
      {action.href !== undefined && !isDisabled ? (
        <ActionIcon {...shared} component={AppLink} href={action.href}>
          <Glyph size={16} />
        </ActionIcon>
      ) : (
        // Not `disabled`, which would keep the pointer from its tooltip.
        <ActionIcon
          {...shared}
          aria-disabled={isDisabled || undefined}
          data-disabled={isDisabled || undefined}
          onClick={isDisabled ? undefined : action.onSelect}
        >
          <Glyph size={16} />
        </ActionIcon>
      )}
    </Tooltip>
  );
};

const MenuItem = ({ action }: { action: RowMenuAction }) => {
  const { label, icon: Glyph, isDisabled, isDestructive } = action;

  const shared = {
    leftSection: <Glyph size={14} />,
    color: isDestructive ? "red" : undefined,
    disabled: isDisabled,
  };

  return action.href !== undefined && !isDisabled ? (
    <Menu.Item {...shared} component={AppLink} href={action.href}>
      {label}
    </Menu.Item>
  ) : (
    <Menu.Item {...shared} onClick={action.onSelect}>
      {label}
    </Menu.Item>
  );
};

const MENU_GAP = 6;

/**
 * From the ⋯ button back to the start of the table's widest strip, since a row with more icons than this
 * one reaches further than this one's own.
 */
const getStripsWidth = (strip: HTMLElement) => {
  const strips = strip.closest("table")?.querySelectorAll("[data-row-actions]") ?? [strip];
  const starts = Array.from(strips, (each) => each.getBoundingClientRect().left);
  const button = strip.lastElementChild ?? strip;

  return button.getBoundingClientRect().left - Math.min(...starts);
};
