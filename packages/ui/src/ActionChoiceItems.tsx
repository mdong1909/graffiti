import { isExternalHref } from "@graffiti/shared/links.ts";
import { Menu } from "@mantine/core";
import { ArrowUpRightIcon, CheckIcon } from "@phosphor-icons/react";

import type { ActionChoice } from "./actions.ts";
import { AppLink } from "./AppLink.tsx";

import classes from "./ActionMenuDropdown.module.css";

/** An action's `choices` as menu items, the one that's set now checked: in a submenu, or a button's own menu. */
export function ActionChoiceItems({ choices }: { choices: ReadonlyArray<ActionChoice> }) {
  return choices.map((choice) => {
    const shared = {
      leftSection: choice.mark ?? <choice.icon size={14} />,
      // Bold, since a regular-weight check at 14px is too light to read over the hover highlight.
      rightSection: choice.current ? (
        <CheckIcon size={14} weight="bold" className={classes.check} />
      ) : isExternalHref(choice.href ?? "") ? (
        <ArrowUpRightIcon size={12} weight="bold" color="var(--mantine-color-dimmed)" aria-hidden />
      ) : null,
      children: choice.label,
    };
    return choice.href === undefined ? (
      <Menu.Item key={choice.label} {...shared} onClick={choice.onSelect} />
    ) : (
      <Menu.Item key={choice.label} {...shared} component={AppLink} href={choice.href} />
    );
  });
}
