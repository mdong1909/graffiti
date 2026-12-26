import { Menu, Tooltip } from "@mantine/core";
import { CaretDownIcon, CaretUpDownIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import type { LinkProps } from "@void/react";
import { useId, useState } from "react";
import type { ReactNode, Ref } from "react";

import { AppearanceMenuItem } from "./appearance/AppearanceMenuItem.tsx";
import { ColorSchemeControl } from "./ColorSchemeControl.tsx";

import classes from "./AccountMenu.module.css";

export interface AccountMenuProps {
  /** Who's signed in, or null for nobody: the menu then holds only Appearance and `footer`. */
  user: { name: string | null; email: string } | null;
  /** Their photo or initials, drawn by the app. */
  avatar: ReactNode;
  /**
   * Their profile in the app. With one, the avatar links to it and a caret beside it opens the
   * menu; without, the avatar and caret are one button that opens it.
   */
  profileHref?: LinkProps["href"] | null | undefined;
  /** The avatar link's tip, such as their name and handle. */
  avatarTip?: string | undefined;
  /** The avatar link's accessible name. */
  avatarLabel?: string | undefined;
  /** Runs before the avatar link navigates; call `preventDefault()` to do something else. */
  onAvatarClick?: ((event: { preventDefault: () => void }) => void) | undefined;
  /** Hangs from the avatar, like a hint, told whether the menu is open. */
  besideAvatar?: ((menuOpen: boolean) => ReactNode) | undefined;
  /** A button at the end of the name row, like Edit profile, given a function to close the menu. */
  summaryAction?: ((close: () => void) => ReactNode) | undefined;
  /** The app's items after the name row, like its connections. Shown only when signed in. */
  children?: ReactNode | undefined;
  /**
   * What it offers for how the app looks: `panel` (the default), an item that opens
   * `AppearancePanel`, or `theme`, a row with light, dark and system, for an app that saves only
   * those.
   */
  appearance?: "panel" | "theme" | undefined;
  /** The app's items after Appearance, like Help. */
  footer?: ReactNode | undefined;
  /** On the root, for the app's own placement, such as hiding it on phones. */
  className?: string | undefined;
  /** A tour step's target name, set as `data-tour` on the root. */
  tourTarget?: string | undefined;
  /**
   * Where it sits: `header` (the default), or `sidebar`, as the last row of `Sidebar`'s `bottom`,
   * where the whole row opens the menu up and to the right and the profile is the menu's name row.
   */
  placement?: "header" | "sidebar" | undefined;
  /** In the sidebar, whether it's open: the name and email show beside the avatar. */
  expanded?: boolean | undefined;
  /** The menu's width in pixels, for an app whose `children` are more than items. */
  width?: number | undefined;
}

/**
 * The account menu: the avatar, and a menu with who's signed in, the app's items, Appearance
 * (which opens `AppearancePanel`) or a Theme row, and the app's footer items. The app draws the avatar and its items; the menu draws the rest and
 * closes itself when an item is chosen. In the header by default, or the sidebar's last row.
 */
export function AccountMenu({
  user,
  avatar,
  profileHref,
  avatarTip,
  avatarLabel,
  onAvatarClick,
  besideAvatar,
  summaryAction,
  children,
  appearance = "panel",
  footer,
  className,
  tourTarget,
  placement = "header",
  expanded = false,
  width = 236,
}: AccountMenuProps) {
  const [opened, setOpened] = useState(false);
  const close = () => setOpened(false);
  const name = user?.name ?? user?.email ?? null;

  const inSidebar = placement === "sidebar";
  const summaryText = user && (
    <>
      <span className={classes.name}>{name}</span>
      <span className={classes.email}>{user.email}</span>
    </>
  );

  const rootClass = inSidebar ? classes.sidebarRoot : classes.root;
  return (
    <div className={className ? `${rootClass} ${className}` : rootClass} data-tour={tourTarget}>
      {!inSidebar && profileHref && (
        <span className={classes.avatarSpot}>
          <Tooltip
            label={avatarTip ?? name ?? "Profile"}
            position="bottom"
            offset={6}
            openDelay={250}
          >
            <Link
              href={profileHref}
              className={classes.avatarLink}
              onClick={onAvatarClick}
              aria-label={avatarLabel ?? (name ? `View profile for ${name}` : "View profile")}
            >
              {avatar}
            </Link>
          </Tooltip>
          {besideAvatar?.(opened)}
        </span>
      )}

      <Menu
        opened={opened}
        onChange={setOpened}
        position={inSidebar ? "right-end" : "bottom-end"}
        offset={inSidebar ? 12 : 8}
        width={width}
        shadow="md"
      >
        <Menu.Target>
          {inSidebar ? (
            <SidebarAccountRow
              avatar={avatar}
              name={name}
              email={user?.email ?? null}
              expanded={expanded}
              opened={opened}
            />
          ) : profileHref ? (
            <button
              type="button"
              className={classes.caretButton}
              data-open={opened ? "true" : undefined}
              aria-label={name ? `Account menu (${name})` : "Account menu"}
            >
              <CaretDownIcon size={12} weight="bold" className={classes.caret} aria-hidden />
            </button>
          ) : (
            <button
              type="button"
              className={classes.trigger}
              data-open={opened ? "true" : undefined}
              aria-label="Account and appearance"
            >
              {avatar}
              <CaretDownIcon size={12} weight="bold" className={classes.caret} aria-hidden />
            </button>
          )}
        </Menu.Target>

        <Menu.Dropdown className={classes.dropdown}>
          {user && (
            <>
              <div className={classes.summaryRow}>
                {profileHref ? (
                  <Link href={profileHref} className={classes.summary} onClick={close}>
                    {summaryText}
                  </Link>
                ) : (
                  <div className={classes.summary}>{summaryText}</div>
                )}
                {summaryAction?.(close)}
              </div>
              {children}
              <Menu.Divider />
            </>
          )}
          {appearance === "theme" ? <ThemeRow /> : <AppearanceMenuItem />}
          {footer && (
            <>
              <Menu.Divider />
              {footer}
            </>
          )}
        </Menu.Dropdown>
      </Menu>
      {inSidebar && besideAvatar?.(opened)}
    </div>
  );
}

/** Light, dark or system, changed without closing the menu. */
function ThemeRow() {
  const labelId = useId();
  return (
    <div className={classes.themeRow}>
      <span id={labelId}>Theme</span>
      <ColorSchemeControl aria-labelledby={labelId} />
    </div>
  );
}

/**
 * The sidebar's account row: the avatar alone on the rail, with its name as a tip, and the name
 * and email beside it when the sidebar is open. The whole row opens the menu. Takes the menu
 * target's ref and handlers through `rest`.
 */
function SidebarAccountRow({
  avatar,
  name,
  email,
  expanded,
  opened,
  ref,
  ...rest
}: {
  avatar: ReactNode;
  name: string | null;
  email: string | null;
  expanded: boolean;
  opened: boolean;
  ref?: Ref<HTMLButtonElement> | undefined;
}) {
  return (
    <Tooltip
      label={name ?? "Appearance"}
      position="right"
      offset={10}
      openDelay={120}
      disabled={expanded || opened}
    >
      <button
        {...rest}
        ref={ref}
        type="button"
        className={classes.row}
        data-expanded={expanded ? "true" : undefined}
        data-open={opened ? "true" : undefined}
        aria-label={name ? `Account menu (${name})` : "Account and appearance"}
      >
        <span className={classes.rowAvatar}>{avatar}</span>
        {expanded && (
          <>
            <span className={classes.rowText}>
              <span className={classes.rowName}>{name ?? "Appearance"}</span>
              {email && name !== email && <span className={classes.rowEmail}>{email}</span>}
            </span>
            <CaretUpDownIcon size={14} className={classes.rowCaret} aria-hidden />
          </>
        )}
      </button>
    </Tooltip>
  );
}
