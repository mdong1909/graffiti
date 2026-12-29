import { hasSomePermission } from "@graffiti/shared/constants/permissions.ts";
import type { Permission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import { getActiveMembership } from "../../server/team/get-active-team";

type IssuesPermission = Extract<Permission, `issues.${string}`>;

/**
 * The membership of someone who may use the estate's issues this way. With several permissions, holding one is enough:
 * then only `isVisibleIssue` says which issues.
 */
export const requireIssuesMembership = async (
  userId: number,
  permission: IssuesPermission | ReadonlyArray<IssuesPermission>,
) => {
  const membership = await getActiveMembership(userId);

  if (!membership || !hasSomePermission(membership, permission)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Not authorized to perform this action.",
    });
  }

  return membership;
};
