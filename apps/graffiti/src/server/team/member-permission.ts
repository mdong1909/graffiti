import {
  adminHasPermission,
  getRolesWithPermission,
} from "@graffiti/shared/constants/permissions.ts";
import type { Permission } from "@graffiti/shared/constants/permissions.ts";
import { eq, inArray, or } from "drizzle-orm";

import type { teamMembers } from "../../../db/schema/index";

/** `hasPermission` for a query: limits it to the members who hold `permission`, by their role or as an admin. */
export const memberHasPermission = (
  member: Pick<typeof teamMembers, "role" | "isAdmin">,
  permission: Permission,
) =>
  or(
    inArray(member.role, getRolesWithPermission(permission)),
    adminHasPermission(permission) ? eq(member.isAdmin, true) : undefined,
  );
