import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { Permission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import { getActiveMembership } from "../../server/team/get-active-team";

type MapPermission = Extract<Permission, `map.${string}`>;

/** The id of the team whose map the person may use this way. */
export const requireMapTeam = async (userId: number, permission: MapPermission) => {
  const membership = await getActiveMembership(userId);

  if (!membership || !hasPermission(membership, permission)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Not authorized to perform this action.",
    });
  }

  return membership.estateId;
};
