import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { MemberAccess, Permission } from "@graffiti/shared/constants/permissions.ts";
import { ZTeamSessionSchema } from "@graffiti/shared/types/team/team-session.ts";
import type { TeamSession } from "@graffiti/shared/types/team/team-session.ts";
import { and, asc, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";

/**
 * The team a person works in and what they are there, or null when they belong to none now. Every page, fate read and
 * permission check that isn't about one record asks here, never the request.
 *
 * An installation has one estate, so a person has one membership. Should they ever have two, the one that started
 * first wins, so every check gives the same answer.
 */
export const getActiveMembership = async (
  userId: number,
): Promise<({ teamId: number } & MemberAccess) | null> => {
  const member = await db.query.teamMembers.findFirst({
    where: ownActiveMembership(userId),
    orderBy: OLDEST_FIRST,
    columns: {
      teamId: true,
      role: true,
      isAdmin: true,
    },
  });

  return member ?? null;
};

/**
 * The same team with its settings, in the shape `getTeam` answers with.
 */
export const getActiveTeam = async (userId: number) => {
  const member = await db.query.teamMembers.findFirst({
    where: ownActiveMembership(userId),
    orderBy: OLDEST_FIRST,
    columns: {
      role: true,
      isAdmin: true,
    },
    with: {
      team: {
        with: {
          teamEmail: true,
          teamGlobalSettings: true,
          estateMap: {
            columns: {
              id: true,
            },
          },
        },
      },
    },
  });

  if (!member) {
    return null;
  }

  const { teamGlobalSettings, estateMap, ...team } = member.team;

  return {
    ...team,
    access: {
      role: member.role,
      isAdmin: member.isAdmin,
    },
    teamSettings: teamGlobalSettings,
    hasMap: estateMap !== null,
  };
};

export type ActiveTeam = NonNullable<Awaited<ReturnType<typeof getActiveTeam>>>;

/**
 * The same team as the browser's session holds it.
 */
export const getTeamSession = async (userId: number): Promise<TeamSession | null> =>
  toTeamSession(await getActiveTeam(userId));

export const toTeamSession = (team: ActiveTeam | null): TeamSession | null =>
  team && ZTeamSessionSchema.parse(team);

export const hasActivePermission = async (userId: number, permission: Permission) => {
  const membership = await getActiveMembership(userId);

  return membership !== null && hasPermission(membership, permission);
};

export const ownActiveMembership = (userId: number) =>
  and(eq(teamMembers.userId, userId), isActiveMember(teamMembers));

export const OLDEST_FIRST = [asc(teamMembers.createdAt), asc(teamMembers.id)];
