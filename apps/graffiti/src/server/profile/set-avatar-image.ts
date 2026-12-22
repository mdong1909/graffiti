import { optimiseAvatar } from "@graffiti/server/images/avatar.ts";
import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { avatarImages, teamMembers, teams, users } from "../../../db/schema/index";
import { isActiveMember } from "../team/active-member";

export type SetAvatarImageOptions = {
  userId: number;
  target:
    | {
        type: "user";
      }
    | {
        type: "team";
        teamId: number;
      };
  bytes?: string | null;
  requestMetadata: ApiRequestMetadata;
};

/**
 * Pretty nasty but will do for now.
 */
export const setAvatarImage = async ({
  userId,
  target,
  bytes,
  requestMetadata,
}: SetAvatarImageOptions) => {
  let oldAvatarImageId: string | null;

  if (target.type === "team") {
    const [team] = await db
      .select({
        avatarImageId: teams.avatarImageId,
      })
      .from(teams)
      .innerJoin(teamMembers, eq(teamMembers.teamId, teams.id))
      .where(
        and(
          eq(teams.id, target.teamId),
          eq(teamMembers.userId, userId),
          isActiveMember(teamMembers),
          inArray(teamMembers.role, TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"]),
        ),
      )
      .limit(1);

    if (!team) {
      throw new AppError("TEAM_NOT_FOUND", {
        statusCode: 404,
      });
    }

    oldAvatarImageId = team.avatarImageId;
  } else {
    const user = await db.query.users.findFirst({
      where: eq(users.id, userId),
    });

    if (!user) {
      throw new AppError("USER_NOT_FOUND", {
        statusCode: 404,
      });
    }

    oldAvatarImageId = user.avatarImageId;
  }

  if (oldAvatarImageId) {
    const [deleted] = await db
      .delete(avatarImages)
      .where(eq(avatarImages.id, oldAvatarImageId))
      .returning();

    if (deleted) {
      await getStorageProvider().deleteFile(deleted.key);
    }
  }

  let newAvatarImageId: string | null = null;

  if (bytes) {
    const optimisedBytes = await optimiseAvatar(bytes);

    const { key } = await getStorageProvider().uploadFile({
      name: "avatar.jpg",
      type: "image/jpeg",
      body: optimisedBytes,
    });

    const [avatarImage] = await db
      .insert(avatarImages)
      .values({
        key,
      })
      .returning();

    newAvatarImageId = avatarImage.id;
  }

  // TODO: Audit Logs

  if (target.type === "team") {
    await db
      .update(teams)
      .set({
        avatarImageId: newAvatarImageId,
      })
      .where(eq(teams.id, target.teamId));
  } else {
    await db
      .update(users)
      .set({
        avatarImageId: newAvatarImageId,
      })
      .where(eq(users.id, userId));
  }

  return newAvatarImageId;
};
