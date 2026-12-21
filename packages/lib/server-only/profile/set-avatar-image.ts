import { db } from '@graffiti/db';
import {
  avatarImages,
  organisationGroupMembers,
  organisationGroups,
  organisationMembers,
  organisations,
  teamGroups,
  teams,
  users,
} from '@graffiti/db/schema';
import { and, eq, inArray } from 'drizzle-orm';

import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/organisations';
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/teams';
import { AppError } from '../../errors/app-error';
import type { ApiRequestMetadata } from '../../universal/extract-request-metadata';
import { getStorageProvider } from '../../universal/upload/providers';
import { optimiseAvatar } from '../../utils/images/avatar';

export type SetAvatarImageOptions = {
  userId: number;
  target:
    | {
        type: 'user';
      }
    | {
        type: 'team';
        teamId: number;
      }
    | {
        type: 'organisation';
        organisationId: string;
      };
  bytes?: string | null;
  requestMetadata: ApiRequestMetadata;
};

/**
 * Pretty nasty but will do for now.
 */
export const setAvatarImage = async ({ userId, target, bytes, requestMetadata }: SetAvatarImageOptions) => {
  let oldAvatarImageId: string | null;

  if (target.type === 'team') {
    const [team] = await db
      .select({
        avatarImageId: teams.avatarImageId,
      })
      .from(teams)
      .innerJoin(teamGroups, eq(teamGroups.teamId, teams.id))
      .innerJoin(organisationGroups, eq(organisationGroups.id, teamGroups.organisationGroupId))
      .innerJoin(organisationGroupMembers, eq(organisationGroupMembers.groupId, organisationGroups.id))
      .innerJoin(organisationMembers, eq(organisationMembers.id, organisationGroupMembers.organisationMemberId))
      .where(
        and(
          eq(teams.id, target.teamId),
          eq(organisationMembers.userId, userId),
          inArray(teamGroups.teamRole, TEAM_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_TEAM']),
        ),
      )
      .limit(1);

    if (!team) {
      throw new AppError('TEAM_NOT_FOUND', {
        statusCode: 404,
      });
    }

    oldAvatarImageId = team.avatarImageId;
  } else if (target.type === 'organisation') {
    const [organisation] = await db
      .select({
        avatarImageId: organisations.avatarImageId,
      })
      .from(organisations)
      .innerJoin(organisationMembers, eq(organisationMembers.organisationId, organisations.id))
      .innerJoin(organisationGroupMembers, eq(organisationGroupMembers.organisationMemberId, organisationMembers.id))
      .innerJoin(organisationGroups, eq(organisationGroups.id, organisationGroupMembers.groupId))
      .where(
        and(
          eq(organisations.id, target.organisationId),
          eq(organisationMembers.userId, userId),
          inArray(organisationGroups.organisationRole, ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION']),
        ),
      )
      .limit(1);

    if (!organisation) {
      throw new AppError('ORGANISATION_NOT_FOUND', {
        statusCode: 404,
      });
    }

    oldAvatarImageId = organisation.avatarImageId;
  } else {
    const user = await db.query.users.findFirst({
      where: eq(users.id, userId),
    });

    if (!user) {
      throw new AppError('USER_NOT_FOUND', {
        statusCode: 404,
      });
    }

    oldAvatarImageId = user.avatarImageId;
  }

  if (oldAvatarImageId) {
    const [deleted] = await db.delete(avatarImages).where(eq(avatarImages.id, oldAvatarImageId)).returning();

    if (deleted) {
      await getStorageProvider().deleteFile(deleted.key);
    }
  }

  let newAvatarImageId: string | null = null;

  if (bytes) {
    const optimisedBytes = await optimiseAvatar(bytes);

    const { key } = await getStorageProvider().uploadFile({
      name: 'avatar.jpg',
      type: 'image/jpeg',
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

  if (target.type === 'team') {
    await db
      .update(teams)
      .set({
        avatarImageId: newAvatarImageId,
      })
      .where(eq(teams.id, target.teamId));
  } else if (target.type === 'organisation') {
    await db
      .update(organisations)
      .set({
        avatarImageId: newAvatarImageId,
      })
      .where(eq(organisations.id, target.organisationId));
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
