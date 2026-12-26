import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import type { Shortcut } from "@graffiti/shared/shortcuts/define.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import type { Icon } from "@phosphor-icons/react";
import { GearSixIcon, UsersThreeIcon } from "@phosphor-icons/react";
import type { LinkProps } from "@void/react";

import { defineGoToShortcut } from "../../shared/anywhere-shortcuts";
import { canOpenEstateSettings, ESTATE_SETTINGS_PATH } from "../../shared/estate-settings";

/** A part of the app that isn't a tool. */
export type AppPlace = {
  name: string;
  /** Every page under it belongs to the place. */
  href: LinkProps["href"];
  icon: Icon;
  color: ToolColor;
  /** What opens it from any page. */
  shortcut?: Shortcut;
  /** Pages its home switches to and from, so they have no way back to it. */
  switchesTo?: ReadonlyArray<string>;
};

const SETTINGS: AppPlace = {
  name: "Settings",
  href: "/settings",
  icon: GearSixIcon,
  color: "grape",
  shortcut: defineGoToShortcut({ id: "settings", name: "Settings", icon: GearSixIcon, key: "S" }),
  switchesTo: [ESTATE_SETTINGS_PATH],
};

const ESTATE_SETTINGS: AppPlace = {
  name: "Estate settings",
  href: ESTATE_SETTINGS_PATH,
  icon: UsersThreeIcon,
  color: "grape",
};

/** The places in the navigation, whatever the person's role. */
export const APP_PLACES: ReadonlyArray<AppPlace> = [SETTINGS];

/** The places the search finds for a role. Someone with no membership still has their own account's settings. */
export const getSearchedPlaces = (access: MemberAccess | null): ReadonlyArray<AppPlace> =>
  access !== null && canOpenEstateSettings(access) ? [SETTINGS, ESTATE_SETTINGS] : [SETTINGS];

export const getPlaceForPath = (path: string): AppPlace | null =>
  APP_PLACES.find(({ href }) => path === href || path.startsWith(`${href}/`)) ?? null;
