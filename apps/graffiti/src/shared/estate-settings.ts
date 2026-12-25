import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { MemberAccess, Permission } from "@graffiti/shared/constants/permissions.ts";

export const ESTATE_SETTINGS_PATH = "/settings/estate";

/** Any one of these opens the estate's settings. The page shows only the sections it allows: Categories for `files.manage`, the rest for `estate.manage`. */
export const ESTATE_SETTINGS_PERMISSIONS: ReadonlyArray<Permission> = [
  "estate.manage",
  "files.manage",
];

export const canOpenEstateSettings = (access: MemberAccess) =>
  ESTATE_SETTINGS_PERMISSIONS.some((permission) => hasPermission(access, permission));
