import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import { getActiveMembership } from "../../server/team/get-active-team";

/** The id of the team whose equipment the person may change. */
export const requireEquipmentTeam = async (userId: number) => {
  const membership = await getActiveMembership(userId);

  if (!membership || !hasPermission(membership, "equipment.update")) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Not authorized to perform this action.",
    });
  }

  return membership.estateId;
};
