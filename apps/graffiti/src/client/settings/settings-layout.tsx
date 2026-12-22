import type { SettingsNavItem, SettingsNavScope } from "@graffiti/shared/utils/settings-nav.ts";
import { NavLink, Stack, Text } from "@mantine/core";
import { Link, useRouter } from "@void/react";
import type { ReactNode } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { toHref } from "~/client/url/href";

import classes from "./settings-layout.module.css";

type SettingsLayoutGroup = {
  heading: string | null;
  /** Under the heading, e.g. the team switcher. */
  switcher?: ReactNode;
  items: Array<SettingsNavItem>;
  scope: SettingsNavScope;
};

export type SettingsLayoutProps = {
  /** The sidebar's groups of pages: account and team settings, or the admin panel's. */
  groups: Array<SettingsLayoutGroup>;
  /** The item for the current page, from `findActiveSettingsNav`. May belong to any group. */
  activeItem: SettingsNavItem | null;
  /** Replaces the sidebar under 768px. */
  mobileSidebar: ReactNode;
  "data-testid"?: string;
  children: ReactNode;

  /**
   * `wide` suits pages of tables and charts: less padding and a wider
   * content column.
   */
  width?: "default" | "wide";

  /**
   * Makes the content pane a size container, so content can fit itself to the visible pane with
   * `cqh` units (`vh` also counts the header and banners above it).
   */
  isSizeContainer?: boolean;
};

/**
 * Every settings area's frame: the account, team and admin settings share it. A sidebar of the
 * area's pages, drawn as gravity's settings list (the current page washed, its icon duotone),
 * beside an internally scrolling content pane.
 *
 * Only fills the viewport when its route sets `layoutMode: 'settings'` in its `handle`, which is
 * what makes the parent layouts render a full-height flex column for it to grow into.
 */
export const SettingsLayout = ({
  groups,
  activeItem,
  mobileSidebar,
  "data-testid": testId,
  width = "default",
  isSizeContainer = false,
  children,
}: SettingsLayoutProps) => {
  const router = useRouter();
  const locationKey = router.url.href;
  const pathname = router.path;

  const contentPaneRef = useRef<HTMLElement>(null);

  const scrollPositionsRef = useRef(new Map<string, number>());
  const currentLocationKeyRef = useRef(locationKey);
  const currentPathnameRef = useRef(pathname);
  const isPopRef = useRef(false);

  useEffect(() => {
    const contentPane = contentPaneRef.current;

    if (!contentPane) {
      return;
    }

    const onScroll = () => {
      scrollPositionsRef.current.set(currentLocationKeyRef.current, contentPane.scrollTop);
    };

    const onPopState = () => {
      isPopRef.current = true;
    };

    contentPane.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("popstate", onPopState);

    return () => {
      contentPane.removeEventListener("scroll", onScroll);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  // The pane scrolls instead of the window, so the router's scroll restoration never reaches it.
  // This mirrors it: back/forward returns to the URL's saved position and a path change starts at
  // the top. The Void router exposes neither history keys nor push versus replace, so positions are
  // kept per URL and a query-only change (pagination, debounced search boxes) keeps its position.
  // A layout effect, so the URL changes before the browser reports the new page's scroll, which
  // would otherwise overwrite the previous URL's saved position.
  useLayoutEffect(() => {
    const contentPane = contentPaneRef.current;

    if (!contentPane || currentLocationKeyRef.current === locationKey) {
      return;
    }

    const isPathChange = currentPathnameRef.current !== pathname;
    const isPop = isPopRef.current;

    currentLocationKeyRef.current = locationKey;
    currentPathnameRef.current = pathname;
    isPopRef.current = false;

    if (isPop) {
      contentPane.scrollTo(0, scrollPositionsRef.current.get(locationKey) ?? 0);
      return;
    }

    if (isPathChange) {
      contentPane.scrollTo(0, 0);
    }
  }, [locationKey, pathname]);

  return (
    <div className={classes.root} data-width={width}>
      <aside className={classes.sidebar}>
        <div className={classes.sidebarInner}>
          <div className={classes.desktopSidebar}>
            <div className={classes.groups} data-testid={testId}>
              {groups.map((group, index) => (
                <SettingsNavGroup
                  key={group.heading ?? index}
                  group={group}
                  activeItem={activeItem}
                />
              ))}
            </div>
          </div>
          <div className={classes.mobileSidebar}>{mobileSidebar}</div>
        </div>
      </aside>

      <main ref={contentPaneRef} className={classes.main} data-size-container={isSizeContainer}>
        <div className={classes.content} data-testid="settings-content">
          {children}
        </div>
      </main>
    </div>
  );
};

type SettingsNavGroupProps = {
  group: SettingsLayoutGroup;
  activeItem: SettingsNavItem | null;
};

const SettingsNavGroup = ({ group, activeItem }: SettingsNavGroupProps) => (
  <Stack gap={6} className={classes.group} data-testid="settings-sidebar-group">
    {group.heading && (
      <Text size="xs" c="dimmed" fw={500} className={classes.heading}>
        {group.heading}
      </Text>
    )}
    {group.switcher}

    <nav className={classes.nav} aria-label={group.heading ?? "Settings"}>
      {groupNavEntries(group.items).map((entry) =>
        entry.kind === "flat" ? (
          <SettingsNavLink
            key={`${entry.item.key}-${entry.item.path}`}
            item={entry.item}
            isActive={entry.item === activeItem}
            scope={group.scope}
          />
        ) : (
          <SettingsNavParent
            key={`${entry.parent.key}-${entry.parent.path}`}
            parent={entry.parent}
            childItems={entry.children}
            activeItem={activeItem}
            scope={group.scope}
          />
        ),
      )}
    </nav>
  </Stack>
);

type SettingsNavLinkProps = {
  item: SettingsNavItem;
  isActive: boolean;
  scope: SettingsNavScope;
};

const SettingsNavLink = ({ item, isActive, scope }: SettingsNavLinkProps) => {
  const ItemIcon = item.icon;

  return (
    <NavLink
      component={Link}
      href={toHref(item.path)}
      label={item.label}
      active={isActive}
      aria-current={isActive ? "page" : undefined}
      leftSection={ItemIcon && <ItemIcon size={16} weight={isActive ? "duotone" : "regular"} />}
      data-testid={`settings-nav-${scope}-${item.key}`}
    />
  );
};

type SettingsNavParentProps = {
  parent: SettingsNavItem;
  childItems: Array<SettingsNavItem>;
  activeItem: SettingsNavItem | null;
  scope: SettingsNavScope;
};

const SettingsNavParent = ({ parent, childItems, activeItem, scope }: SettingsNavParentProps) => {
  const hasActiveChild = activeItem !== null && childItems.includes(activeItem);

  const [isOpen, setIsOpen] = useState(hasActiveChild);
  const [hadActiveChild, setHadActiveChild] = useState(hasActiveChild);

  // Opens on arriving at a child page; closing it there is kept until the user leaves and returns.
  if (hasActiveChild !== hadActiveChild) {
    setHadActiveChild(hasActiveChild);

    if (hasActiveChild) {
      setIsOpen(true);
    }
  }

  const ParentIcon = parent.icon;

  return (
    <NavLink
      component="button"
      type="button"
      label={parent.label}
      opened={isOpen}
      onChange={setIsOpen}
      data-has-active-child={hasActiveChild || undefined}
      leftSection={
        ParentIcon && <ParentIcon size={16} weight={hasActiveChild ? "duotone" : "regular"} />
      }
      childrenOffset={26}
      data-testid={`settings-nav-${scope}-${parent.key}`}
    >
      {childItems.map((child) => (
        <SettingsNavLink
          key={`${child.key}-${child.path}`}
          item={child}
          isActive={child === activeItem}
          scope={scope}
        />
      ))}
    </NavLink>
  );
};

type GroupedNavEntry =
  | { kind: "flat"; item: SettingsNavItem }
  | { kind: "collapsible"; parent: SettingsNavItem; children: Array<SettingsNavItem> };

/** Groups consecutive `isSubNav` items under the `isSubNavParent` before them. */
const groupNavEntries = (items: Array<SettingsNavItem>): Array<GroupedNavEntry> => {
  const entries: Array<GroupedNavEntry> = [];
  let currentCollapsible: { parent: SettingsNavItem; children: Array<SettingsNavItem> } | null =
    null;

  for (const item of items) {
    if (item.isSubNavParent) {
      currentCollapsible = { parent: item, children: [] };
      entries.push({ kind: "collapsible", ...currentCollapsible });
      continue;
    }

    if (item.isSubNav && currentCollapsible) {
      currentCollapsible.children.push(item);
      continue;
    }

    currentCollapsible = null;
    entries.push({ kind: "flat", item });
  }

  return entries;
};
