import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { Permission } from "@graffiti/shared/constants/permissions.ts";
import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { ZTeamSessionSchema } from "@graffiti/shared/types/team/team-session.ts";
import type { TeamSession } from "@graffiti/shared/types/team/team-session.ts";
import { and, asc, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";

/**
 * The team a person works in and their role there, or null when they belong to none now. Every page, fate read and
 * permission check that isn't about one record asks here, never the request.
 *
 * An installation has one estate, so a person has one membership. Should they ever have two, the one that started
 * first wins, so every check gives the same answer.
 */
export const getActiveMembership = async (
  userId: number,
): Promise<{ teamId: number; role: TeamMemberRole } | null> => {
  const member = await db.query.teamMembers.findFirst({
    where: ownActiveMembership(userId),
    orderBy: OLDEST_FIRST,
    columns: {
      teamId: true,
      role: true,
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
    },
    with: {
      team: {
        with: {
          teamEmail: true,
          teamGlobalSettings: true,
        },
      },
    },
  });

  if (!member) {
    return null;
  }

  const { teamGlobalSettings, ...team } = member.team;

  return {
    ...team,
    currentTeamRole: member.role,
    teamSettings: teamGlobalSettings,
  };
};

export type ActiveTeam = NonNullable<Awaited<ReturnType<typeof getActiveTeam>>>;

/**
 * The same team as the browser's session holds it.
 */
export const getTeamSession = async (userId: number): Promise<TeamSession | null> => {
  const team = await getActiveTeam(userId);

  return (
    team &&
    ZTeamSessionSchema.parse({
      ...team,
      preferences: {
        aiFeaturesEnabled: team.teamSettings.aiFeaturesEnabled,
      },
    })
  );
};

export const hasActivePermission = async (userId: number, permission: Permission) => {
  const membership = await getActiveMembership(userId);

  return membership !== null && hasPermission(membership.role, permission);
};

const ownActiveMembership = (userId: number) =>
  and(eq(teamMembers.userId, userId), isActiveMember(teamMembers));

const OLDEST_FIRST = [asc(teamMembers.createdAt), asc(teamMembers.id)];
