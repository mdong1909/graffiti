import { usePhone } from "@graffiti/client/phone.ts";
import { COPY_REFUSED, copyText } from "@graffiti/shared/copy.ts";
import { EXTERNAL_LINK, linkAttributes } from "@graffiti/shared/links.ts";
import type { Shortcut } from "@graffiti/shared/shortcuts/define.ts";
import { Menu } from "@mantine/core";
import { CaretLeftIcon, CaretRightIcon, WarningIcon } from "@phosphor-icons/react";
import { Fragment, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";

import { ActionChoiceItems } from "./ActionChoiceItems.tsx";
import { actionLabel, groupActions } from "./actions.ts";
import type { Action } from "./actions.ts";
import { KeyCaps } from "./KeyCaps.tsx";
import { ShortcutHint } from "./ShortcutHint.tsx";
import { useShortcutProps } from "./shortcuts/react.tsx";

import classes from "./ActionMenuDropdown.module.css";

/**
 * One level of a menu: a surface's actions under the label they take when they follow an inner
 * surface's, or (until every menu moves to actions) items rendered by hand.
 */
export interface MenuLevel {
  label?: string | undefined;
  actions?: ReadonlyArray<Action> | undefined;
  items?: ReactNode | undefined;
}

/** Phones, where a submenu replaces the menu instead of flying out past a narrow screen. */

/**
 * A menu's dropdown drawn from actions, for `ContextMenu` and `ActionsButton`. It orders each
 * level's actions into groups, labels outer levels, ends the menu with what can't be undone in
 * red, and hands a destructive action to `onConfirm` instead of running it.
 *
 * Choices open as a submenu: → opens it, ← and Esc close it (Esc closes one level at a time, so
 * the menu it belongs to must set `closeOnEscape={false}`), and hovering waits 100ms with a safe
 * path to it. On a phone the submenu replaces the menu under a back row.
 */
export function ActionMenuDropdown({
  levels,
  onClose,
  onConfirm,
}: {
  levels: ReadonlyArray<MenuLevel>;
  onClose: () => void;
  onConfirm: (action: Action) => void;
}) {
  const phone = usePhone() === true;
  const [openSub, setOpenSub] = useState<Action | null>(null);
  const parents = useRef(new Map<Action, HTMLButtonElement>());

  const onKeyDownCapture = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape") {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (openSub) {
      const parent = parents.current.get(openSub);
      setOpenSub(null);
      parent?.focus();
    } else {
      onClose();
    }
  };

  if (phone && openSub?.choices) {
    const back = openSub;
    return (
      <Menu.Dropdown onKeyDownCapture={onKeyDownCapture}>
        <Menu.Item
          closeMenuOnClick={false}
          className={classes.back}
          leftSection={<CaretLeftIcon size={14} />}
          onClick={() => setOpenSub(null)}
        >
          {back.label}
        </Menu.Item>
        <Menu.Divider />
        <ActionChoiceItems choices={openSub.choices} />
      </Menu.Dropdown>
    );
  }

  return (
    <Menu.Dropdown onKeyDownCapture={onKeyDownCapture}>
      {levels.map((level, index) => (
        <Fragment key={index}>
          {index > 0 && <Menu.Divider />}
          {index > 0 && level.label && <Menu.Label>{level.label}</Menu.Label>}
          {level.items}
          {groupActions(level.actions ?? []).map((group, groupIndex) => (
            <Fragment key={groupIndex}>
              {(groupIndex > 0 || level.items) && <Menu.Divider />}
              {group.map((action) =>
                action.choices ? (
                  phone ? (
                    <Menu.Item
                      key={action.label}
                      closeMenuOnClick={false}
                      leftSection={<action.icon size={14} />}
                      rightSection={<CaretRightIcon size={12} />}
                      onClick={() => setOpenSub(action)}
                    >
                      {action.label}
                    </Menu.Item>
                  ) : (
                    <Menu.Sub
                      key={action.label}
                      opened={openSub === action}
                      onChange={(opened) =>
                        setOpenSub((current) =>
                          opened ? action : current === action ? null : current,
                        )
                      }
                      openDelay={100}
                    >
                      <Menu.Sub.Target>
                        <Menu.Sub.Item
                          ref={(node: HTMLButtonElement | null) => {
                            if (node) {
                              parents.current.set(action, node);
                            } else {
                              parents.current.delete(action);
                            }
                          }}
                          leftSection={<action.icon size={14} />}
                        >
                          {action.label}
                        </Menu.Sub.Item>
                      </Menu.Sub.Target>
                      <Menu.Sub.Dropdown>
                        <ActionChoiceItems choices={action.choices} />
                      </Menu.Sub.Dropdown>
                    </Menu.Sub>
                  )
                ) : action.copy !== undefined ? (
                  <CopyItem key={action.label} action={action} onCopied={onClose} />
                ) : (
                  <ActionItem key={action.label} action={action} onConfirm={onConfirm} />
                ),
              )}
            </Fragment>
          ))}
        </Fragment>
      ))}
    </Menu.Dropdown>
  );
}

function ActionItem({
  action,
  onConfirm,
}: {
  action: Action;
  onConfirm: (action: Action) => void;
}) {
  const shared = {
    ...(action.group === "destructive" && { color: "red" }),
    leftSection: <action.icon size={14} />,
    rightSection: <ActionKeys action={action} />,
    children: actionLabel(action),
    ...useShortcutProps(shortcutOf(action)),
  };
  if (action.href !== undefined && !action.confirm) {
    return (
      <Menu.Item
        {...shared}
        component="a"
        href={action.href}
        {...(action.newTab ? EXTERNAL_LINK : linkAttributes(action.href))}
        onClick={action.onSelect}
      />
    );
  }
  return (
    <Menu.Item
      {...shared}
      onClick={() => (action.confirm ? onConfirm(action) : action.onSelect?.())}
    />
  );
}

/**
 * An item that copies text, then runs its `onSelect` and closes. When the browser blocks the
 * clipboard, the menu stays open and the item says so, rather than closing as if it worked.
 */
function CopyItem({ action, onCopied }: { action: Action; onCopied: () => void }) {
  const [failed, setFailed] = useState(false);
  return (
    <Menu.Item
      closeMenuOnClick={false}
      {...(failed && { color: "red" })}
      leftSection={failed ? <WarningIcon size={14} /> : <action.icon size={14} />}
      rightSection={failed ? null : <ActionKeys action={action} />}
      title={failed ? COPY_REFUSED : undefined}
      onClick={() => {
        void copyText(action.copy ?? "").then((copied) => {
          if (!copied) {
            setFailed(true);
            return;
          }
          action.onSelect?.();
          onCopied();
        });
      }}
    >
      {failed ? "Couldn’t copy" : actionLabel(action)}
    </Menu.Item>
  );
}

/** The keys at an item’s end: its shortcut’s while bound, or the keys it lists. */
function ActionKeys({ action }: { action: Action }) {
  const shortcut = shortcutOf(action);
  if (shortcut) {
    return <ShortcutHint shortcut={shortcut} />;
  }
  const keys = action.shortcut;
  return keys && !("defaults" in keys) ? <KeyCaps keys={keys} /> : null;
}

function shortcutOf(action: Action): Shortcut | null {
  const shortcut = action.shortcut;
  return shortcut && "defaults" in shortcut ? shortcut : null;
}
