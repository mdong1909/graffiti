import type { Icon } from "@phosphor-icons/react";
import {
  ChartBarIcon,
  ChartLineIcon,
  FilesIcon,
  GearIcon,
  LockIcon,
  SlidersHorizontalIcon,
  TrophyIcon,
  UserIcon,
  UsersIcon,
  UsersThreeIcon,
  WarningIcon,
} from "@phosphor-icons/react";

import { hasPermission } from "../constants/permissions.ts";
import type { TeamMemberRole } from "../records/enums.ts";

export type SettingsNavScope = "team" | "account" | "admin";

export type SettingsNavItem = {
  key: string;
  path: string;

  /**
   * Other paths whose pages belong to this item, for pages with no nav item of their own.
   */
  activeOnPaths?: Array<string>;
  label: string;
  icon?: Icon;
  isSubNav?: boolean;
  isSubNavParent?: boolean;
};

export type SettingsNavGroup = {
  scope: SettingsNavScope;
  /**
   * Heading for scopes split into several groups, such as admin. The team and account headings
   * are rendered by the sidebar itself.
   */
  label?: string;
  items: Array<SettingsNavItem>;
};

export type SettingsNavGroups = {
  team: SettingsNavGroup | null;
  account: SettingsNavGroup;
};

export type UnifiedSettingsScope = keyof SettingsNavGroups;

export type GetSettingsNavGroupsArgs = {
  /**
   * The viewer's role in their team, or null when they belong to none now.
   */
  role: TeamMemberRole | null;
};

/**
 * Build the nav-group structure for the unified settings sidebar.
 *
 * Pure data helper: given the viewer's role, returns the items that should appear in each scope group. A group the
 * user has no manage permission for is `null` (not an empty array) so consumers can branch on visibility.
 *
 * Item ordering and which sections are scope-specific are encoded here as the
 * single source of truth for the unified-settings sidebar.
 */
export const getSettingsNavGroups = ({ role }: GetSettingsNavGroupsArgs): SettingsNavGroups => {
  const canManageTeam = role !== null && hasPermission(role, "estate.manage");

  const teamGroup: SettingsNavGroup | null = canManageTeam
    ? {
        scope: "team",
        items: [
          {
            key: "general",
            path: "/settings/general",
            label: "General",
            icon: GearIcon,
          },
          {
            key: "preferences",
            path: "/settings/document",
            label: "Preferences",
            icon: SlidersHorizontalIcon,
            isSubNavParent: true,
          },
          {
            key: "preferences-document",
            path: "/settings/document",
            label: "General",
            isSubNav: true,
          },
          {
            key: "preferences-email",
            path: "/settings/email",
            label: "Email",
            isSubNav: true,
          },
          {
            key: "preferences-reminders",
            path: "/settings/reminders",
            label: "Reminders",
            isSubNav: true,
          },
          {
            key: "preferences-certificates",
            path: "/settings/certificates",
            label: "Certificates",
            isSubNav: true,
          },
          {
            key: "members",
            path: "/settings/members",
            label: "Members",
            icon: UsersIcon,
          },
        ],
      }
    : null;

  const accountGroup: SettingsNavGroup = {
    scope: "account",
    items: [
      {
        key: "profile",
        path: "/settings/profile",
        label: "Profile",
        icon: UserIcon,
      },
      {
        key: "teams",
        path: "/settings/teams",
        label: "Teams",
        icon: UsersThreeIcon,
      },
      {
        key: "security",
        path: "/settings/security",
        label: "Security",
        icon: LockIcon,
      },
    ],
  };

  return { team: teamGroup, account: accountGroup };
};

const TEAM_SETTINGS_PATHS = [
  "/settings/general",
  "/settings/document",
  "/settings/email",
  "/settings/reminders",
  "/settings/certificates",
  "/settings/members",
];

/**
 * Whether a settings page is about the team, which takes `estate.manage`, or about the person's own account.
 */
export const getSettingsScope = (pathname: string): UnifiedSettingsScope =>
  TEAM_SETTINGS_PATHS.some((path) => isPathWithin(pathname, path)) ? "team" : "account";

export const getAdminNavGroups = (): Array<SettingsNavGroup> => [
  {
    scope: "admin",
    label: "Insights",
    items: [
      {
        key: "stats",
        path: "/admin/stats",
        label: "Stats",
        icon: ChartBarIcon,
      },
      {
        key: "team-insights",
        path: "/admin/team-insights",
        label: "Team Insights",
        icon: TrophyIcon,
      },
      {
        key: "team-stats",
        path: "/admin/team-stats",
        label: "Team Stats",
        icon: ChartLineIcon,
      },
    ],
  },
  {
    scope: "admin",
    label: "Accounts",
    items: [
      {
        key: "teams",
        path: "/admin/teams",
        label: "Teams",
        icon: UsersIcon,
      },
      {
        key: "users",
        path: "/admin/users",
        label: "Users",
        icon: UsersIcon,
      },
    ],
  },
  {
    scope: "admin",
    label: "Documents",
    items: [
      {
        key: "documents",
        path: "/admin/documents",
        label: "Documents",
        icon: FilesIcon,
      },
      {
        key: "unsealed-documents",
        path: "/admin/unsealed-documents",
        label: "Unsealed Documents",
        icon: WarningIcon,
      },
    ],
  },
  {
    scope: "admin",
    label: "Settings",
    items: [
      {
        key: "site-settings",
        path: "/admin/site-settings",
        label: "Site Settings",
        icon: GearIcon,
      },
    ],
  },
];

const isPathWithin = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path}/`);

/**
 * Find the nav item for the current page: the item whose path is the pathname or one of its
 * parents, preferring the longest so `/settings/security/passkeys` resolves to Security. Sub-nav
 * parents are skipped because they share their first child's path.
 */
export const findActiveSettingsNavItem = (
  items: Array<SettingsNavItem>,
  pathname: string,
): SettingsNavItem | null => {
  let activeItem: SettingsNavItem | null = null;
  let activeMatchLength = 0;

  for (const item of items) {
    if (item.isSubNavParent) {
      continue;
    }

    for (const path of [item.path, ...(item.activeOnPaths ?? [])]) {
      if (isPathWithin(pathname, path) && path.length > activeMatchLength) {
        activeItem = item;
        activeMatchLength = path.length;
      }
    }
  }

  return activeItem;
};

/**
 * The parent a sub-nav item is listed under: the nearest `isSubNavParent` before it, which is
 * how the sidebar groups them.
 */
export const findSettingsNavParent = (
  items: Array<SettingsNavItem>,
  target: SettingsNavItem,
): SettingsNavItem | null => {
  let parent: SettingsNavItem | null = null;

  for (const item of items) {
    if (item.isSubNavParent) {
      parent = item;
    } else if (!item.isSubNav) {
      parent = null;
    }

    if (item === target) {
      return item.isSubNav ? parent : null;
    }
  }

  return null;
};

export type ActiveSettingsNav = {
  group: SettingsNavGroup;
  item: SettingsNavItem;
};

/**
 * The nav item for the current page across all of a layout's groups, with the group it is in.
 * Layouts work this out once so the sidebar, section picker and breadcrumb can't disagree.
 */
export const findActiveSettingsNav = (
  groups: Array<SettingsNavGroup>,
  pathname: string,
): ActiveSettingsNav | null => {
  const item = findActiveSettingsNavItem(
    groups.flatMap((group) => group.items),
    pathname,
  );

  const group = item ? groups.find((candidate) => candidate.items.includes(item)) : undefined;

  return item && group ? { group, item } : null;
};

/**
 * Breadcrumb labels for the current page, e.g. `['Preferences', 'Branding']` or `['Members']`.
 */
export const getSettingsNavCrumbs = (activeNav: ActiveSettingsNav | null): Array<string> => {
  if (!activeNav) {
    return [];
  }

  const parent = findSettingsNavParent(activeNav.group.items, activeNav.item);

  return parent ? [parent.label, activeNav.item.label] : [activeNav.item.label];
};
