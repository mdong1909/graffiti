import { hasSomePermission } from "@graffiti/shared/constants/permissions.ts";
import type { MemberAccess, Permission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import { getActiveMembership } from "../../server/team/get-active-team";

type FilesPermission = Extract<Permission, `files.${string}`>;

/** The id of the team whose files the person may use this way. */
export const requireFilesTeam = async (userId: number, permission: FilesPermission) =>
  checkFilesPermission(await getActiveMembership(userId), permission).estateId;

/** The same person's membership. With several permissions, holding one is enough: `isVisibleFile` says which files. */
export const requireFilesMembership = async (
  userId: number,
  permission: FilesPermission | ReadonlyArray<FilesPermission>,
) => checkFilesPermission(await getActiveMembership(userId), permission);

/** The membership, once it's known to allow this. */
export const checkFilesPermission = <Member extends MemberAccess>(
  membership: Member | null | undefined,
  permission: FilesPermission | ReadonlyArray<FilesPermission>,
) => {
  if (!membership || !hasSomePermission(membership, permission)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Not authorized to perform this action.",
    });
  }

  return membership;
};
