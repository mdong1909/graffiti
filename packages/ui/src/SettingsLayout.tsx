import { scrollParent } from "@graffiti/client/scrollParent.ts";
import { permalinkHref } from "@graffiti/shared/permalinks.ts";
import { ACCENT_CLASS, accentStyle, tintText } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { NavLink, Text } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import { isLinkActive, useNavigation, useRouter } from "@void/react";
import type { LinkProps } from "@void/react";
import { useEffect, useState } from "react";
import type { ComponentPropsWithoutRef, CSSProperties, ReactNode } from "react";

import { Badge } from "./Badge.tsx";
import type { RowLinkComponent } from "./ListRow.tsx";
import { SideColumnLayout } from "./SideColumnLayout.tsx";

import classes from "./Settings.module.css";

/**
 * One of the app's tools, as its definition declares it (any `BaseTool` from `@graffiti/shell/index.ts`
 * fits): a settings list colors an icon only by the tool it stands for, never by a color picked
 * for the link.
 */
export type SettingsTool = { icon: Icon; color?: ToolColor | undefined };

/** A color an entry in a settings list takes while current: a palette color, or gray. */
export type SettingsEntryColor = ToolColor | "gray";

/**
 * A section's mark: its own `icon` and `color` (a concept's look), or the `tool` it's about,
 * whose icon and color it then draws. Never both, so a tool's section can't drift from the tool.
 */
export type SettingsSectionMark =
  | { icon?: Icon | undefined; color?: SettingsEntryColor | undefined; tool?: undefined }
  | { tool: SettingsTool; icon?: undefined; color?: undefined };

export type SettingsNavItem = SettingsSectionMark & {
  /** The section's id, as `SettingsSection` was given it. */
  id: string;
  label: string;
  /** How many things there need someone, drawn beside the label. */
  count?: number | undefined;
  /**
   * Where the section is when it's on another page (`/admin#general`), for a page of its own
   * that keeps the settings' list beside it. Such a section is never marked current.
   */
  href?: string | undefined;
};

/** The icon a section draws: its tool's, or its own. */
export function settingsSectionIcon(mark: SettingsSectionMark): Icon | undefined {
  return mark.tool ? mark.tool.icon : mark.icon;
}

export type SettingsNavLink = {
  label: string;
  href: LinkProps["href"];
  icon?: Icon | undefined;
  /** The color it takes while current, from its concept. */
  color?: SettingsEntryColor | undefined;
  /** Drawn at the end, like a count of what's waiting there. */
  aside?: ReactNode | undefined;
  /**
   * When the link counts as the current page: `exact` (the default) for its own address only,
   * `prefix` for pages under it too.
   */
  activeMatch?: "exact" | "prefix" | undefined;
};

/**
 * Whether a link points at the page shown, or the one on its way while a link loads, so the
 * list follows a click at once, as the sidebar does.
 */
function useShownLinkActive(href: LinkProps["href"], activeMatch: "exact" | "prefix"): boolean {
  const router = useRouter();
  const navigation = useNavigation();
  const shown =
    navigation.state === "loading" && navigation.location
      ? { ...router, url: navigation.location }
      : router;
  return isLinkActive(shown, href, { activeMatch });
}

/**
 * The id of the last section whose top has passed the top third of the screen, as whatever
 * holds the sections (the shell's main area, not the window) scrolls.
 */
function useCurrentSection(ids: ReadonlyArray<string>): string | null {
  const [current, setCurrent] = useState<string | null>(ids[0] ?? null);
  const key = ids.join(" ");
  useEffect(() => {
    const first = ids[0] ? document.getElementById(ids[0]) : null;
    if (!first) {
      return;
    }
    const scroller = scrollParent(first);
    const target = scroller === document.documentElement ? window : scroller;
    // A few sections measured per scroll event: cheap enough to need no frame scheduling.
    const update = () => {
      const line = window.innerHeight / 3;
      let found = ids[0] ?? null;
      for (const id of ids) {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        if (top !== undefined && top <= line) {
          found = id;
        }
      }
      // Scrolled to the end, the last sections can't reach the line: the last one is current.
      if (
        scroller.scrollTop > 0 &&
        scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2
      ) {
        found = ids.at(-1) ?? found;
      }
      setCurrent(found);
    };
    update();
    target.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      target.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
    // `key` stands for `ids`, which callers rebuild on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return current;
}

/**
 * A settings page's body: its sections, with a list of them beside that follows the scroll
 * and, under it, `links` to pages of their own (a review queue, the audit log). Narrow, the
 * list goes, the links sit above the sections, and the sections stand alone. Fill it with
 * `SettingsSection`s. The list looks like the app's sidebar (the theme's `NavLink`): icons
 * neutral, and the current entry filled with its color's wash and its icon in that color, as the
 * sidebar colors the tool you're in. Its color is its concept's (`color`) or its `tool`'s; an
 * entry with neither tints only its icon, in the page's `tool` color or else the page's accent.
 * A link to the page shown is marked current the same way, so an app whose settings are pages of their own can pass only
 * `links`, and a page of its own beside the settings can keep their list by giving each section
 * its `href`.
 */
export function SettingsLayout({
  top,
  sections,
  links,
  linksLabel,
  linkComponent,
  tool,
  accent,
  children,
}: {
  /** Goes above the list of sections, as wide as it, and stays in view with it. Narrow, it goes above the sections. */
  top?: ReactNode | undefined;
  sections: ReadonlyArray<SettingsNavItem>;
  links?: ReadonlyArray<SettingsNavLink> | undefined;
  /** A quiet heading over `links`; without one, a line sets them apart from the sections. */
  linksLabel?: string | undefined;
  /** The app's router link, so `links` open without a full page load. */
  linkComponent?: RowLinkComponent | undefined;
  /** The tool the page belongs to, whose color the current section's icon takes. */
  tool?: SettingsTool | undefined;
  /**
   * @deprecated Pass the page's `tool` instead, so the color is the tool's. A CSS color, used
   * only without a `tool`.
   */
  accent?: string | undefined;
  children: ReactNode;
}) {
  const current = useCurrentSection(
    sections.flatMap((section) => (section.href ? [] : [section.id])),
  );
  const accentStyle = navAccent(toolAccent(tool) ?? accent ?? PAGE_ACCENT);
  return (
    <SideColumnLayout
      sideWidth={180}
      narrow="hide"
      side={
        <>
          {top && <div className={classes.top}>{top}</div>}
          <nav
            className={classes.nav}
            aria-label={sections.length > 0 ? "Sections" : (linksLabel ?? "Settings")}
            style={accentStyle}
          >
            {sections.map((section) => {
              const active = section.id === current;
              const SectionIcon = settingsSectionIcon(section);
              const renderRoot = section.href ? routerLink(linkComponent, section.href) : undefined;
              return (
                <NavLink
                  key={section.id}
                  href={section.href ?? permalinkHref(section.id)}
                  label={section.label}
                  active={active}
                  aria-current={active ? "location" : undefined}
                  {...entryAccent(section.tool?.color ?? section.color)}
                  leftSection={
                    SectionIcon && <SectionIcon size={18} weight={active ? "duotone" : "regular"} />
                  }
                  rightSection={section.count ? <Count count={section.count} /> : undefined}
                  {...(renderRoot && { renderRoot })}
                />
              );
            })}
            {links && links.length > 0 && (
              <>
                {(sections.length > 0 || linksLabel) && (
                  <div className={classes.navGroup} data-first={sections.length === 0 || undefined}>
                    {linksLabel && (
                      <Text size="xs" c="dimmed" fw={500}>
                        {linksLabel}
                      </Text>
                    )}
                  </div>
                )}
                {links.map((link) => (
                  <PageLink key={link.href} link={link} component={linkComponent} />
                ))}
              </>
            )}
          </nav>
        </>
      }
    >
      <div className={classes.content}>
        {top && <div className={classes.narrowTop}>{top}</div>}
        {links && links.length > 0 && (
          <div className={classes.narrowLinks}>
            {links.map((link) => (
              <PageLink key={link.href} link={link} component={linkComponent} narrow />
            ))}
          </div>
        )}
        {children}
      </div>
    </SideColumnLayout>
  );
}

function PageLink({
  link,
  component,
  narrow = false,
}: {
  link: SettingsNavLink;
  component: RowLinkComponent | undefined;
  /** One of a row of links, as wide as its words. */
  narrow?: boolean | undefined;
}) {
  const LinkIcon = link.icon;
  const active = useShownLinkActive(link.href, link.activeMatch ?? "exact");
  const renderRoot = routerLink(component, link.href);
  return (
    <NavLink
      href={link.href}
      label={link.label}
      active={active}
      aria-current={active ? "page" : undefined}
      {...entryAccent(link.color)}
      leftSection={LinkIcon && <LinkIcon size={18} weight={active ? "duotone" : "regular"} />}
      rightSection={link.aside}
      w={narrow ? "auto" : undefined}
      {...(renderRoot && { renderRoot })}
    />
  );
}

/** The page's accent (`PageAccent`), or the words' color on a page without one. */
const PAGE_ACCENT = "var(--graffiti-accent-text, currentColor)";

/** The shade a tool's icon takes in the list, or nothing for a tool without a color. */
function toolAccent(tool: SettingsTool | undefined): string | undefined {
  return tool?.color && tintText(tool.color);
}

/** Tints a link's icon while it's current (`NavLink.module.css`). */
function navAccent(color: string): CSSProperties & Record<"--nav-accent", string> {
  return { "--nav-accent": color };
}

/**
 * An entry's own color while current (`Settings.module.css`): the accent of its color, which
 * fills it with the wash and its icon with the accent's text, as the sidebar's entries are.
 */
function entryAccent(color: SettingsEntryColor | undefined) {
  if (!color) {
    return {};
  }
  return {
    className: `${ACCENT_CLASS} ${classes.colored}`,
    style: accentStyle(color === "gray" ? "var(--mantine-color-gray-6)" : color),
  };
}

/** Renders a `NavLink` as the app's router link to `href`, when the app gave one. */
function routerLink(Link: RowLinkComponent | undefined, href: string) {
  return Link
    ? // NavLink's own props (its classes, data-active) pass through to the router link.
      ({ children, ...props }: ComponentPropsWithoutRef<"a">) => (
        <Link {...props} href={href}>
          {children}
        </Link>
      )
    : undefined;
}

function Count({ count }: { count: number }) {
  return (
    <Badge size="xs" tone="warning">
      {count}
    </Badge>
  );
}
