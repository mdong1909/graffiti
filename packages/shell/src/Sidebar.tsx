import { linkAttributes } from "@graffiti/shared/links.ts";
import { ACCENT_CLASS, accentStyle, BRAND_COLOR } from "@graffiti/shared/theme/color.ts";
import type { AccentColor } from "@graffiti/shared/theme/color.ts";
import { InsideLink } from "@graffiti/ui/InsideLink";
import { KeyCaps } from "@graffiti/ui/KeyCaps";
import { RedactedText } from "@graffiti/ui/RedactedSecret";
import { useNextKey, useShortcutProps } from "@graffiti/ui/shortcuts";
import type { Shortcut } from "@graffiti/ui/shortcuts";
import { ShortcutTooltip } from "@graffiti/ui/ShortcutTooltip";
import { NavLink, Tooltip, UnstyledButton } from "@mantine/core";
import {
  CaretDownIcon,
  CaretLeftIcon,
  CaretRightIcon,
  LockSimpleIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import type { LinkProps } from "@void/react";
import { isValidElement, use, useCallback, useState } from "react";
import type { ButtonHTMLAttributes, HTMLAttributes, ReactElement, ReactNode } from "react";

import { useShownLinkActive } from "./navigation.ts";
import { SidebarEntryContext } from "./sidebarEntryContext.ts";

import classes from "./Sidebar.module.css";

/**
 * Class names for entries an app draws itself (a draggable row, a folder), so they match the
 * ones `SidebarLink` and `SidebarButton` draw: `item` on a Mantine `NavLink`, given the icon as
 * `leftSection` and the name as `label`, and `soon` on a stage badge in its `rightSection`.
 */
export const sidebarItemClasses = {
  item: classes.item,
  soon: classes.soon,
  /** @deprecated Put `item` on a `NavLink`, which resets a button itself. */
  button: classes.item,
  /** @deprecated Pass the icon as the `NavLink`'s `leftSection`; this is `item`. */
  icon: classes.item,
  /** @deprecated Pass the name as the `NavLink`'s `label`; this is `item`. */
  label: classes.item,
};

export interface SidebarProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** Shows labels beside the icons. */
  expanded: boolean;
  /** Opened over the page rather than beside it, keeping the collapsed rail's place. */
  overlay?: boolean | undefined;
  /** Entries that always come first, ruled off from the rest. */
  top?: ReactNode | undefined;
  /** The app's own entries. */
  children?: ReactNode | undefined;
  /** Entries at the foot, under a divider. */
  bottom?: ReactNode | undefined;
  /** Under `bottom`, last: a `SidebarFoot`, the panel with who's signed in. */
  foot?: ReactNode | undefined;
  /** Expands or collapses it from its right edge. Leave it out to hide the toggle. */
  onToggle?: (() => void) | undefined;
  /** Long names wrap to a second line before they're cut short, instead of cut short on one. */
  wrap?: boolean | undefined;
}

/**
 * The column of entries down the left of every page: a rail of icons, or icons and labels when
 * expanded. Hidden on phones, where `TabBar` takes its place.
 */
export function Sidebar({
  expanded,
  overlay = false,
  top,
  children,
  bottom,
  foot,
  onToggle,
  wrap = false,
  className,
  ...rest
}: SidebarProps) {
  return (
    <aside
      {...rest}
      className={className ? `${classes.sidebar} ${className}` : classes.sidebar}
      data-window-edge="left"
      data-expanded={expanded ? "true" : undefined}
      data-overlay={overlay ? "true" : undefined}
      data-wrap={wrap ? "true" : undefined}
    >
      {top && <div className={classes.top}>{top}</div>}
      {children}
      {(bottom || foot) && (
        <div className={classes.bottom}>
          {bottom && (
            <>
              <SidebarDivider />
              {bottom}
            </>
          )}
          {foot && <div className={classes.foot}>{foot}</div>}
        </div>
      )}
      {onToggle && (
        <Tooltip label={expanded ? "Collapse sidebar" : "Expand sidebar"} position="right">
          <button
            type="button"
            className={classes.edgeToggle}
            onClick={onToggle}
            aria-expanded={expanded}
            aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
          >
            <span className={classes.edgePill} aria-hidden="true">
              {expanded ? <CaretLeftIcon size={12} /> : <CaretRightIcon size={12} />}
            </span>
          </button>
        </Tooltip>
      )}
    </aside>
  );
}

/** A rule between groups of entries. */
export function SidebarDivider() {
  return <div className={classes.divider} role="separator" />;
}

export interface SidebarGroupLabelProps {
  children: string;
  expanded: boolean;
  /** Whether the group's entries show, for a label given `onToggle`. */
  open?: boolean | undefined;
  /** Folds or unfolds the group; the caller shows or hides its entries. */
  onToggle?: (() => void) | undefined;
}

/**
 * The name of a group of entries ("Projects", "Hosts"), over its first entry. The rail has no
 * room for words, so there it's a `SidebarDivider`. Given `onToggle`, it folds the group: the
 * same label as a button, with a caret that turns while the group is folded.
 */
export function SidebarGroupLabel({
  children,
  expanded,
  open = true,
  onToggle,
}: SidebarGroupLabelProps) {
  if (!expanded) {
    return <SidebarDivider />;
  }
  if (!onToggle) {
    return <div className={classes.groupLabel}>{children}</div>;
  }
  return (
    <UnstyledButton
      className={`${classes.groupLabel} ${classes.groupToggle}`}
      aria-expanded={open}
      onClick={onToggle}
    >
      <CaretDownIcon size={10} weight="bold" className={classes.groupCaret} />
      {children}
    </UnstyledButton>
  );
}

/**
 * What an entry shows at its right, after its name, as its `NavLink`'s `rightSection`: a number
 * is drawn as a count, anything else (a `StatusDot`) as it is, inside `InsideLink` as the icon
 * is. Only the expanded sidebar has room for it.
 */
function entryEnd(end: ReactNode): ReactNode {
  if (end === undefined || end === null || end === false) {
    return undefined;
  }
  return (
    <span className={classes.end} data-count={typeof end === "number" ? "true" : undefined}>
      <InsideLink>{end}</InsideLink>
    </span>
  );
}

/** The name as a tip beside the collapsed rail, where there's no label. */
function RailTip({
  label,
  expanded,
  children,
}: {
  label: string;
  expanded: boolean;
  children: ReactNode;
}) {
  return (
    <Tooltip label={label} position="right" offset={10} openDelay={120} disabled={expanded}>
      {children}
    </Tooltip>
  );
}

/**
 * What an entry shows before its name: a Phosphor icon, drawn at 18px (duotone on the page
 * shown), or any element, like an `AccountAvatar` for a person or a repository's owner, centered
 * in a 20px box so it lines up with the icons. An element is hidden from screen readers, since
 * the entry's name says what it is, and drawn inside `InsideLink`, so a part that links on its own
 * (a `PersonAvatar`) stays plain instead of nesting a link in the entry's.
 */
export type SidebarIcon = Icon | ReactElement;

/** An entry's icon, as `SidebarIcon` says. */
function SidebarEntryIcon({ icon, active = false }: { icon: SidebarIcon; active?: boolean }) {
  if (isValidElement(icon)) {
    return (
      // Decorative, like the icons: the entry's name says what it is, so an avatar's initials
      // stay out of it.
      <span className={classes.mark} aria-hidden="true">
        <InsideLink>{icon}</InsideLink>
      </span>
    );
  }
  const IconComponent = icon;
  return <IconComponent size={18} weight={active ? "duotone" : "regular"} />;
}

// `onChange` is NavLink's own (a group opening), and means nothing on a link or button.
export interface SidebarLinkProps extends Omit<
  LinkProps,
  "href" | "children" | "className" | "onChange" | "activeMatch"
> {
  href: LinkProps["href"];
  name: string;
  icon: SidebarIcon;
  /**
   * The accent its entry takes while it's the page shown, a palette color or an identity accent:
   * the active wash behind it and the accent's text color on its icon.
   */
  color?: AccentColor | undefined;
  /** Whether the sidebar is expanded: the rail shows the name as a tip instead. */
  expanded: boolean;
  /** `exact` for Home; `prefix`, the default, for a tool and every page under it. */
  activeMatch?: "exact" | "prefix" | undefined;
  /** The tip on the rail, when it should say more than the name: a shortcut. */
  tip?: string | undefined;
  /**
   * At the right, after the name, which truncates before it: a number for a count (Home's
   * waiting items) or a `StatusDot`. Hidden on the rail.
   */
  end?: ReactNode | undefined;
  /**
   * How deep it sits in a tree of entries, indented 16px a level, highlight included. The rail
   * shows only the top level, so it leaves out an entry deeper than 0.
   */
  depth?: SidebarDepth | undefined;
  /** Dimmed further, for something idle or finished, like a worker with nothing to do. */
  muted?: boolean | undefined;
  /**
   * What opens it, shown in its tip, which then shows, without the name, when the sidebar is open too. Once the first
   * key of a sequence (G) is pressed, the key left to press is in place of `end`, or in the tip on
   * the rail. The app binds it.
   */
  shortcut?: Shortcut | undefined;
  /** A lock at its right, for something that can't be used until it's set up. Its page says how. */
  isLocked?: boolean | undefined;
  /** Wraps the icon, to mark it: an unread dot. */
  mark?: ((icon: ReactNode) => ReactNode) | undefined;
}

/** How deep a `SidebarLink` sits in a tree of entries: the top level, or one or two under it. */
export type SidebarDepth = 0 | 1 | 2;

/**
 * An entry that opens a page. It's active for the page shown, or the one on its way after a
 * click, so a slow page still reads as heard.
 */
export function SidebarLink({
  href,
  name,
  icon,
  color,
  expanded,
  activeMatch = "prefix",
  tip,
  end,
  depth = 0,
  muted = false,
  isLocked = false,
  shortcut,
  mark,
  disabled,
  onClick,
  onKeyDown,
  ...rest
}: SidebarLinkProps) {
  const shortcutProps = useShortcutProps(shortcut ?? null);
  const nextKey = useNextKey(shortcut ?? null);
  const active = useShownLinkActive(href, { activeMatch });
  const inEntry = use(SidebarEntryContext);
  if (!expanded && depth > 0) {
    return null;
  }
  const shownName = isLocked ? `${name} (locked)` : name;
  const entryIcon = <SidebarEntryIcon icon={icon} active={active} />;
  const link = (
    <NavLink
      {...shortcutProps}
      {...rest}
      // A drag that starts on a link is the browser's own, of its address, not the entry's.
      {...(inEntry && { draggable: false })}
      {...(disabled !== undefined && { disabled })}
      {...(onClick !== undefined && { onClick })}
      {...(onKeyDown !== undefined && { onKeyDown })}
      component={Link}
      href={href}
      // Another site, like another Void app's tool, opens in a new tab; Void leaves its click alone.
      {...linkAttributes(href)}
      activeMatch={activeMatch}
      active={active}
      className={active ? `${classes.item} ${ACCENT_CLASS}` : classes.item}
      style={active ? accentStyle(color ?? BRAND_COLOR) : undefined}
      data-depth={depth > 0 ? depth : undefined}
      data-muted={muted || isLocked ? "true" : undefined}
      aria-label={expanded ? undefined : shownName}
      leftSection={mark ? mark(entryIcon) : entryIcon}
      label={<RedactedText text={name} />}
      rightSection={
        nextKey ? (
          // `aria-keyshortcuts` has the keys already, and they would change the link's name.
          <span className={classes.end} aria-hidden="true">
            <KeyCaps keys={nextKey} />
          </span>
        ) : (
          entryEnd(isLocked ? <LockSimpleIcon size={14} aria-label="Locked" /> : end)
        )
      }
    />
  );
  return shortcut && !inEntry ? (
    <ShortcutTooltip
      shortcut={shortcut}
      label={tip ?? (expanded ? null : shownName)}
      showsKeys={expanded && nextKey !== null}
      position="right"
      openDelay={expanded ? 600 : 120}
    >
      {link}
    </ShortcutTooltip>
  ) : (
    <RailTip label={tip ?? shownName} expanded={expanded || inEntry}>
      {link}
    </RailTip>
  );
}

export interface SidebarButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "children" | "className" | "type" | "onChange"
> {
  name: string;
  icon: SidebarIcon;
  expanded: boolean;
  /** At the right, after the name, as `SidebarRow`'s: a count or a status, never a key. */
  end?: ReactNode | undefined;
  /** The tip on the rail, when it should say more than the name. */
  tip?: string | undefined;
  /**
   * What the button's shortcut is. The sidebar is always on screen, so its keys show only in
   * the tip, which then shows, without the name, when the sidebar is open too.
   */
  shortcut?: Shortcut | undefined;
}

/** An entry that does something rather than open a page, like Customize or Help. */
export function SidebarButton({
  name,
  icon,
  expanded,
  end,
  tip,
  shortcut,
  color,
  disabled,
  onClick,
  onKeyDown,
  ...rest
}: SidebarButtonProps) {
  const shortcutProps = useShortcutProps(shortcut ?? null);
  const entry = (
    <NavLink
      component="button"
      aria-label={name}
      {...shortcutProps}
      {...rest}
      {...(color !== undefined && { color })}
      {...(disabled !== undefined && { disabled })}
      {...(onClick !== undefined && { onClick })}
      {...(onKeyDown !== undefined && { onKeyDown })}
      className={classes.item}
      leftSection={<SidebarEntryIcon icon={icon} />}
      label={name}
      rightSection={entryEnd(end)}
    />
  );
  return shortcut ? (
    <ShortcutTooltip
      shortcut={shortcut}
      label={tip ?? (expanded ? null : name)}
      position="right"
      openDelay={120}
    >
      {entry}
    </ShortcutTooltip>
  ) : (
    <RailTip label={tip ?? name} expanded={expanded}>
      {entry}
    </RailTip>
  );
}

export interface SidebarRowProps {
  name: string;
  icon: SidebarIcon;
  expanded: boolean;
  /** At the right, after the name: a `StatusDot` (a host online or offline) or a count. */
  end?: ReactNode | undefined;
  /** The tip on the rail, when it should say more than the name. */
  tip?: string | undefined;
  /** A dimmed second line under the name, shown only when expanded: a host's system and memory. */
  detail?: ReactNode | undefined;
  /** `warning` tints the row, for something that needs the person, like a host gone offline. */
  tone?: "warning" | undefined;
  /**
   * A small glyph just before the name, when `icon` already shows something else: a host's kind
   * of device (a 14px Phosphor laptop or desktop) beside its owner's face. Decorative, since the
   * name says what it is.
   */
  nameIcon?: ReactNode | undefined;
}

/**
 * An entry that shows something without opening it, like a host and whether it's online:
 * dimmed, with no hover, since there's nothing to click.
 */
export function SidebarRow({
  name,
  icon,
  expanded,
  end,
  tip,
  detail,
  nameIcon,
  tone,
}: SidebarRowProps) {
  const shownDetail = expanded && detail !== undefined && detail !== null && detail !== false;
  return (
    <RailTip label={tip ?? name} expanded={expanded}>
      <NavLink
        component="div"
        className={`${classes.item} ${classes.row}`}
        aria-label={expanded ? undefined : name}
        data-detail={shownDetail ? "true" : undefined}
        data-tone={tone}
        leftSection={<SidebarEntryIcon icon={icon} />}
        label={
          nameIcon === undefined || nameIcon === null || nameIcon === false ? (
            <RedactedText text={name} />
          ) : (
            <>
              <span className={classes.nameIcon} aria-hidden>
                {nameIcon}
              </span>
              {name}
            </>
          )
        }
        description={shownDetail ? detail : undefined}
        rightSection={entryEnd(end)}
      />
    </RailTip>
  );
}

/**
 * Whether the sidebar is expanded, kept in a cookie so the server can render it the way it was
 * left. `initial` is the cookie as the server read it.
 */
export function useSidebarExpanded(
  initial: boolean,
  cookie: string,
): [boolean, (expanded: boolean) => void] {
  const [expanded, setState] = useState(initial);
  const setExpanded = useCallback(
    (next: boolean) => {
      setState(next);
      document.cookie = `${cookie}=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
    },
    [cookie],
  );
  return [expanded, setExpanded];
}
