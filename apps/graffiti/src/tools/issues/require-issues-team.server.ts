import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { Permission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import { getActiveMembership } from "../../server/team/get-active-team";

type IssuesPermission = Extract<Permission, `issues.${string}`>;

/** The id of the team whose issues the person may use this way. */
export const requireIssuesTeam = async (userId: number, permission: IssuesPermission) =>
  (await requireIssuesMembership(userId, permission)).estateId;

/** The same, for a change that also depends on what else the person may do. */
export const requireIssuesMembership = async (userId: number, permission: IssuesPermission) => {
  const membership = await getActiveMembership(userId);

  if (!membership || !hasPermission(membership, permission)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Not authorized to perform this action.",
    });
  }

  return membership;
};
