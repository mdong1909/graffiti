import type { Action } from "@graffiti/ui/actions";
import { Popover } from "@graffiti/ui/Popover";
import { ShortcutTooltip } from "@graffiti/ui/ShortcutTooltip";
import { StatusDotOn } from "@graffiti/ui/StatusDot";
import { ActionIcon, Menu, Tooltip } from "@mantine/core";
import type { MantineColor } from "@mantine/core";
import { CaretDownIcon, CaretRightIcon, CaretUpDownIcon, WarningIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { cloneElement, createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { AppearanceMenuItem } from "./appearance/AppearanceMenuItem.tsx";

import classes from "./SidebarFoot.module.css";

export interface SidebarFootProps {
  /** Whether the sidebar is open. On the rail only `lead` and the face show; the face opens the rest. */
  expanded: boolean;
  /**
   * Who's signed in: the identity row and its menu show the face, name, and email. `avatar` is a
   * 32px avatar that takes a `size` prop (Mantine's `Avatar`, `AccountAvatar`), which the menu
   * sets to 36.
   */
  person: { name: string; email: string; avatar: ReactElement<{ size?: number | undefined }> };
  /** One line under the name, cut with an ellipsis, such as where they are and their time. */
  status?: ReactNode | undefined;
  /** A `StatusDot` on the face, for apps with presence. */
  presence?: MantineColor | undefined;
  /** The identity menu's items, after Appearance. */
  menu?: ReactNode | undefined;
  /** The app's own bell and its popover, at the identity row's end. */
  bell?: ReactNode | undefined;
  /** How many notifications are unread, only for the dot on the rail's face. */
  unread?: number | undefined;
  /** The first icon in the action row, with its shortcut in its tip, and the one kept on the rail. */
  lead?: Action | undefined;
  /** The icon buttons after `lead`, each with its label as a tip. */
  actions?: ReadonlyArray<Action> | undefined;
  /** At the action row's end, such as a usage ring. */
  actionsEnd?: ReactNode | undefined;
  /**
   * Rows (`SidebarRow`) and `SidebarFootSection`s over the identity row, shown only while the
   * sidebar is open. Leave out anything with nothing to show.
   */
  children?: ReactNode | undefined;
  /**
   * The cookie that remembers which sections the person folded or opened, by id: its `name`, from
   * the app (`app.cookie("sidebar-foot")`), and its `value` as the server read it, so a section
   * they folded renders folded. Without it, folds last until the page reloads.
   */
  cookie?: { name: string; value: string | undefined } | undefined;
  /** A tour step's target name, set as `data-tour` on the identity row. */
  tourTarget?: string | undefined;
  /** Hangs from the face, like a hint, told whether the identity menu is open. */
  beside?: ((menuOpen: boolean) => ReactNode) | undefined;
}

/** What the foot's sections share: the remembered folds, and which sections need attention. */
interface FootSections {
  folds: ReadonlyMap<string, boolean>;
  setFold: (id: string, open: boolean) => void;
  attend: (id: string, attention: boolean) => void;
}

const FootSectionsContext = createContext<FootSections | null>(null);

/**
 * A panel at the foot of the sidebar that each app fills: its rows and sections, then who's signed
 * in with the app's bell, then a row of actions. On the rail it folds to `lead` over the face,
 * which opens the whole panel beside the sidebar and carries a red dot while anything is unread or
 * a section needs attention. Outside a `Sidebar`, such as in a phone's menu, render it `expanded`.
 */
export function SidebarFoot(props: SidebarFootProps) {
  const { expanded, cookie, children } = props;
  const [folds, setFolds] = useState(() => parseFolds(cookie?.value));
  const cookieName = cookie?.name;
  const [attending, setAttending] = useState<ReadonlySet<string>>(() => new Set());

  const setFold = useCallback(
    (id: string, open: boolean) => {
      setFolds((current) => {
        const next = new Map(current).set(id, open);
        if (cookieName !== undefined) {
          document.cookie = `${cookieName}=${formatFolds(next)}; path=/; max-age=31536000; samesite=lax`;
        }
        return next;
      });
    },
    [cookieName],
  );
  const attend = useCallback((id: string, attention: boolean) => {
    setAttending((current) => {
      if (current.has(id) === attention) {
        return current;
      }
      const next = new Set(current);
      if (attention) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }, []);

  const panel = (floating: boolean) => (
    <FootSectionsContext value={{ folds, setFold, attend }}>
      <FootPanel {...props} floating={floating}>
        {children}
      </FootPanel>
    </FootSectionsContext>
  );

  if (expanded) {
    return panel(false);
  }
  return (
    <RailFoot {...props} alert={(props.unread ?? 0) > 0 || attending.size > 0} panel={panel} />
  );
}

/** The open panel: rows and sections, the identity row, and the action row. */
function FootPanel({
  person,
  status,
  presence,
  menu,
  bell,
  lead,
  actions = [],
  actionsEnd,
  tourTarget,
  beside,
  floating,
  children,
}: SidebarFootProps & { floating: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    // Always open, so the sidebar entries inside it show their labels on the rail's flyout too.
    <div
      className={classes.panel}
      data-expanded="true"
      data-floating={floating ? "true" : undefined}
    >
      {children}
      <div className={classes.identity} data-tour={tourTarget}>
        <Menu opened={menuOpen} onChange={setMenuOpen} position="top-start" width={260} shadow="md">
          <Menu.Target>
            <button
              type="button"
              className={classes.person}
              data-open={menuOpen ? "true" : undefined}
              aria-label={`Account menu (${person.name})`}
            >
              <Face person={person} presence={presence} />
              <span className={classes.personText}>
                <span className={classes.name}>{person.name}</span>
                {status !== undefined && status !== null && status !== false && (
                  <span className={classes.status}>{status}</span>
                )}
              </span>
              <CaretUpDownIcon size={12} className={classes.caret} aria-hidden />
            </button>
          </Menu.Target>
          <Menu.Dropdown>
            <div className={classes.menuPerson}>
              {cloneElement(person.avatar, { size: 36 })}
              <span className={classes.personText}>
                <span className={classes.name}>{person.name}</span>
                <span className={classes.email}>{person.email}</span>
              </span>
            </div>
            <Menu.Divider />
            <AppearanceMenuItem />
            {menu !== undefined && menu !== null && menu !== false && (
              <>
                <Menu.Divider />
                {menu}
              </>
            )}
          </Menu.Dropdown>
        </Menu>
        {beside?.(menuOpen)}
        {bell}
      </div>
      {(lead !== undefined || actions.length > 0 || actionsEnd) && (
        <div className={classes.actions}>
          {lead && <FootAction action={lead} />}
          {actions.map((action) => (
            <FootAction key={action.label} action={action} />
          ))}
          {actionsEnd && <span className={classes.actionsEnd}>{actionsEnd}</span>}
        </div>
      )}
    </div>
  );
}

/** The rail: `lead`, then the face, which opens the whole panel beside the sidebar. */
function RailFoot({
  person,
  presence,
  lead,
  alert,
  panel,
}: SidebarFootProps & { alert: boolean; panel: (floating: boolean) => ReactNode }) {
  const [opened, setOpened] = useState(false);
  // The open sidebar's width where the rail is, since the flyout renders outside the sidebar.
  const [width, setWidth] = useState<string | null>(null);
  const toggle = (rail: HTMLElement) => {
    const expandedWidth = getComputedStyle(rail).getPropertyValue("--graffiti-rail-expanded");
    setWidth(expandedWidth === "" ? null : expandedWidth);
    setOpened((open) => !open);
  };
  return (
    <div className={classes.rail}>
      {lead && <FootAction action={lead} rail />}
      {/* Kept mounted while closed, so its sections can say when they need attention. */}
      <Popover
        label={person.name}
        opened={opened}
        onChange={setOpened}
        position="right-end"
        // Past the sidebar's edge toggle, which reaches 6px beyond its border.
        offset={22}
        keepMounted
      >
        <Popover.Target>
          <Tooltip label={person.name} position="right" offset={10} disabled={opened}>
            <button
              type="button"
              className={classes.railFace}
              data-open={opened ? "true" : undefined}
              aria-label={`${person.name}, open your panel`}
              aria-expanded={opened}
              onClick={(event) => toggle(event.currentTarget)}
            >
              <Face person={person} presence={alert ? "red" : presence} />
            </button>
          </Tooltip>
        </Popover.Target>
        <Popover.Dropdown
          className={classes.flyout}
          style={width === null ? undefined : { "--graffiti-rail-expanded": width }}
        >
          {panel(true)}
        </Popover.Dropdown>
      </Popover>
    </div>
  );
}

/** The person's face, with a dot in the corner when there's one to show. */
function Face({
  person,
  presence,
}: {
  person: SidebarFootProps["person"];
  presence: MantineColor | undefined;
}) {
  return (
    <StatusDotOn color={presence ?? "gray"} avatar={32} hidden={presence === undefined}>
      {person.avatar}
    </StatusDotOn>
  );
}

/** An action as an icon button with its label, and its keys when it has a shortcut, as a tip. */
function FootAction({ action, rail = false }: { action: Action; rail?: boolean }) {
  const { icon: ActionGlyph, label, href, onSelect, shortcut } = action;
  const button = href ? (
    <ActionIcon
      component={Link}
      href={href}
      variant="subtle"
      color="gray"
      size={rail ? 36 : 28}
      aria-label={label}
      onClick={onSelect}
    >
      <ActionGlyph size={rail ? 18 : 17} />
    </ActionIcon>
  ) : (
    <ActionIcon
      variant="subtle"
      color="gray"
      size={rail ? 36 : 28}
      aria-label={label}
      onClick={onSelect}
    >
      <ActionGlyph size={rail ? 18 : 17} />
    </ActionIcon>
  );
  const position = rail ? "right" : "top";
  // A list of keys is deprecated on actions, and draws whether or not the key works: tip only.
  const declared = shortcut !== undefined && "does" in shortcut ? shortcut : undefined;
  return declared ? (
    <ShortcutTooltip shortcut={declared} label={label} position={position}>
      {button}
    </ShortcutTooltip>
  ) : (
    <Tooltip label={label} position={position}>
      {button}
    </Tooltip>
  );
}

export interface SidebarFootSectionProps {
  /** Names it in the foot's `cookie`, which remembers whether the person folded it. */
  id: string;
  title: string;
  /** Beside the title, such as "2 of 3 online": all that shows while it's folded. */
  summary?: ReactNode | undefined;
  /** How it draws until the person folds or opens it. */
  defaultOpen?: boolean | undefined;
  /**
   * Something in it needs the person, like a host gone offline: it opens, even if folded, marks
   * its title, and puts a dot on the rail's face. Folded while this holds, it stays folded until
   * the attention clears and comes back.
   */
  attention?: boolean | undefined;
  children: ReactNode;
}

/** A part of `SidebarFoot` that folds by its title, for a list such as several hosts. */
export function SidebarFootSection({
  id,
  title,
  summary,
  defaultOpen = false,
  attention = false,
  children,
}: SidebarFootSectionProps) {
  const sections = useContext(FootSectionsContext);
  // Folded by the person while attention held; cleared when the attention does.
  const [dismissed, setDismissed] = useState(false);
  const [lastAttention, setLastAttention] = useState(attention);
  if (attention !== lastAttention) {
    setLastAttention(attention);
    if (!attention) {
      setDismissed(false);
    }
  }
  const attend = sections?.attend;
  useEffect(() => {
    if (!attend) {
      return;
    }
    attend(id, attention);
    return () => attend(id, false);
  }, [attend, id, attention]);

  const remembered = sections?.folds.get(id);
  const openedByAttention = attention && !dismissed;
  const open = openedByAttention || (remembered ?? defaultOpen);
  const toggle = () => {
    if (openedByAttention) {
      setDismissed(true);
    } else {
      sections?.setFold(id, !open);
    }
  };

  const Caret = open ? CaretDownIcon : CaretRightIcon;
  return (
    <section className={classes.section} aria-label={title}>
      <button type="button" className={classes.sectionHead} aria-expanded={open} onClick={toggle}>
        <Caret size={10} className={classes.sectionCaret} aria-hidden />
        <span className={classes.sectionTitle}>{title}</span>
        {attention && (
          <WarningIcon
            size={12}
            weight="fill"
            className={classes.attention}
            aria-label="Needs attention"
          />
        )}
        {summary !== undefined && <span className={classes.summary}>{summary}</span>}
      </button>
      {open && <div className={classes.sectionRows}>{children}</div>}
    </section>
  );
}

/** `hosts=1&usage=0`: the sections the person opened or folded. Anything else is left out. */
function parseFolds(cookie: string | undefined): ReadonlyMap<string, boolean> {
  const folds = new Map<string, boolean>();
  for (const [id, state] of new URLSearchParams(cookie ?? "")) {
    if (state === "0" || state === "1") {
      folds.set(id, state === "1");
    }
  }
  return folds;
}

function formatFolds(folds: ReadonlyMap<string, boolean>): string {
  return new URLSearchParams([...folds].map(([id, open]) => [id, open ? "1" : "0"])).toString();
}
