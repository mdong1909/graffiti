import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import type { Icon } from "@phosphor-icons/react";
import { GearIcon, ShieldIcon } from "@phosphor-icons/react";

/** A part of the app that isn't a tool. */
export type AppPlace = {
  name: string;
  /** Every page under it belongs to the place. The address itself redirects to its first page. */
  href: string;
  icon: Icon;
};

const SETTINGS: AppPlace = {
  name: "Settings",
  href: "/settings",
  icon: GearIcon,
};

const ADMIN: AppPlace = {
  name: "Admin panel",
  href: "/admin",
  icon: ShieldIcon,
};

/** The places a role may open. Someone with no membership still has their own account's settings. */
export const getAppPlaces = (role: TeamMemberRole | null): ReadonlyArray<AppPlace> =>
  role !== null && hasPermission(role, "site.manage") ? [ADMIN, SETTINGS] : [SETTINGS];

export const getPlaceForPath = (path: string): AppPlace | null =>
  [SETTINGS, ADMIN].find(({ href }) => path === href || path.startsWith(`${href}/`)) ?? null;
