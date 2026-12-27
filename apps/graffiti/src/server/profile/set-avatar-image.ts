import { optimiseAvatar } from "@graffiti/server/images/avatar.ts";
import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { avatarImages, estateMembers, estates, users } from "../../../db/schema/index";
import { isActiveMember } from "../team/active-member";
import { memberHasPermission } from "../team/member-permission";

export type SetAvatarImageOptions = {
  userId: number;
  target:
    | {
        type: "user";
      }
    | {
        type: "team";
        estateId: number;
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
        avatarImageId: estates.avatarImageId,
      })
      .from(estates)
      .innerJoin(estateMembers, eq(estateMembers.estateId, estates.id))
      .where(
        and(
          eq(estates.id, target.estateId),
          eq(estateMembers.userId, userId),
          isActiveMember(estateMembers),
          memberHasPermission(estateMembers, "estate.manage"),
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
      .update(estates)
      .set({
        avatarImageId: newAvatarImageId,
      })
      .where(eq(estates.id, target.estateId));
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
