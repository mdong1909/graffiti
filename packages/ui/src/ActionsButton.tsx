import { useKeepRow } from "@graffiti/client/long-list/keepRow.ts";
import { useMountOnOpen } from "@graffiti/client/useMountOnOpen.ts";
import { ActionIcon, Menu } from "@mantine/core";
import { DotsThreeIcon } from "@phosphor-icons/react";
import { useId, useImperativeHandle, useRef, useState } from "react";
import type { Ref, RefObject } from "react";

import { ActionConfirm } from "./ActionConfirm.tsx";
import { ActionMenuDropdown } from "./ActionMenuDropdown.tsx";
import { withLinkActions } from "./actions.ts";
import type { Action } from "./actions.ts";

import classes from "./ActionsButton.module.css";

/**
 * A surface's ⋯ button, opening the same `actions` as its right-click `ContextMenu`, with Open in
 * new tab and Copy link for its `href`. On a card, a header, or a post it's always shown. Inside an
 * element marked `data-actions-host` (`ListRow` marks its rows) it takes no room where the pointer
 * can right-click, showing only from the keyboard, laid over the host's end at `--actions-top`
 * and `--actions-end`; on touch screens it's always shown, in its place.
 *
 * At rest it's only the button: its menu mounts the first time it's opened, since a long list has
 * one on every row.
 */
export function ActionsButton({
  actions,
  href,
  label = "More actions",
  size = "md",
  variant = "subtle",
}: {
  actions: () => ReadonlyArray<Action>;
  href?: string | undefined;
  /** Its accessible name: “More for Priya Shah”. */
  label?: string | undefined;
  size?: "sm" | "md" | undefined;
  /** `default` at the end of a row of `xs` buttons, to look like one of them and stand as tall. */
  variant?: "subtle" | "default" | undefined;
}) {
  const [opened, setOpened] = useState(false);
  const [confirming, setConfirming] = useState<Action | null>(null);
  const menu = useMountOnOpen(opened);
  // A long list would otherwise drop the row, and the open menu with it, as it scrolls away.
  useKeepRow(opened || confirming !== null);
  const button = useRef<HTMLButtonElement>(null);
  // Mantine's menu is named by its target's id, and its dropdown's id follows from it.
  const id = useId();
  const close = () => {
    setOpened(false);
    // Mantine gives focus back only to a menu whose dropdown stays mounted.
    button.current?.focus({ preventScroll: true });
  };
  return (
    <>
      <ActionIcon
        ref={button}
        id={id}
        variant={variant}
        {...(variant === "subtle" && { color: "gray" })}
        size={variant === "default" ? 30 : size}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={opened}
        aria-controls={opened ? `${id}-dropdown` : undefined}
        className={classes.button}
        onClick={(event) => {
          // A click on the button never reaches a row link or card around it.
          event.stopPropagation();
          setOpened(!opened);
        }}
      >
        <DotsThreeIcon size={size === "sm" || variant === "default" ? 16 : 18} weight="bold" />
      </ActionIcon>
      {menu.mounted && (
        <Menu
          id={id}
          opened={menu.opened}
          onChange={close}
          closeOnEscape={false}
          position="bottom-end"
          width={240}
          shadow="md"
        >
          <Menu.Target>
            <MenuAnchor to={button} />
          </Menu.Target>
          {opened && (
            <ActionMenuDropdown
              levels={[
                {
                  // Copied links are whole addresses, like the right-click menu's.
                  actions: withLinkActions(
                    actions(),
                    href && new URL(href, window.location.href).href,
                  ),
                },
              ]}
              onClose={close}
              onConfirm={setConfirming}
            />
          )}
        </Menu>
      )}
      <ActionConfirm action={confirming} onClose={() => setConfirming(null)} />
    </>
  );
}

/** Hangs a menu from the button that opened it, which is on the page before the menu is. */
function MenuAnchor({
  to,
  ref,
}: {
  to: RefObject<HTMLButtonElement | null>;
  ref?: Ref<HTMLButtonElement | null> | undefined;
}) {
  useImperativeHandle<HTMLButtonElement | null, HTMLButtonElement | null>(ref, () => to.current, [
    to,
  ]);
  return null;
}
