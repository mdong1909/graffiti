import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import { getActiveMembership } from "../../server/team/get-active-team";

/** The id of the person’s team, once they may do this to its vendors. */
export const requireVendorsTeam = async (
  userId: number,
  permission: "vendors.update" | "vendors.merge" | "people.manage",
) => {
  const membership = await getActiveMembership(userId);

  if (!membership || !hasPermission(membership, permission)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Not authorized to perform this action.",
    });
  }

  return membership.estateId;
};
