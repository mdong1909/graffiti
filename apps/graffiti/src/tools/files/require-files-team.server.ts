import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { Permission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import { getActiveMembership } from "../../server/team/get-active-team";

type FilesPermission = Extract<Permission, `files.${string}`>;

/** The id of the team whose files the person may use this way. */
export const requireFilesTeam = async (userId: number, permission: FilesPermission) => {
  const membership = await getActiveMembership(userId);

  if (!membership || !hasPermission(membership.role, permission)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Not authorized to perform this action.",
    });
  }

  return membership.teamId;
};
