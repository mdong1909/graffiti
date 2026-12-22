import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teams } from "../../../db/schema/index";
import type { TeamProfile } from "../../../db/types";

export type GetPublicProfileByUrlOptions = {
  profileUrl: string;
};

type GetPublicProfileByUrlResponse = {
  url: string;
  name: string;
  avatarImageId?: string | null;
  badge?: {
    type: "Premium" | "EarlySupporter";
    since: Date;
  };
  profile: TeamProfile;
};

/**
 * Get the user or team public profile by URL.
 */
export const getPublicProfileByUrl = async ({
  profileUrl,
}: GetPublicProfileByUrlOptions): Promise<GetPublicProfileByUrlResponse> => {
  const team = await db.query.teams.findFirst({
    where: eq(teams.url, profileUrl),
    with: {
      profile: true,
    },
  });

  if (!team?.profile?.enabled) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Profile not found",
    });
  }

  return {
    badge: {
      type: "Premium",
      since: team.createdAt,
    },
    profile: {
      teamId: team.profile.teamId,
      id: team.profile.id,
      enabled: team.profile.enabled,
      bio: team.profile.bio,
    },
    url: profileUrl,
    avatarImageId: team.avatarImageId,
    name: team.name || "",
  };
};
