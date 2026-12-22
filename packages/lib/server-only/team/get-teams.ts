import { db } from "@graffiti/db";
import { TeamMemberRole } from "@graffiti/db/enums";
import { teamMembers } from "@graffiti/db/schema";
import { TeamSchema } from "@graffiti/db/zod";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { buildTeamAccessCondition } from "./team-access";

export type GetTeamsOptions = {
  userId: number;

  /**
   * If teamId is undefined we get all teams the user belongs to.
   */
  teamId?: number;
};

const ZGetTeamsResponseSchema = TeamSchema.extend({
  currentTeamRole: z.nativeEnum(TeamMemberRole),
}).array();

export type TGetTeamsResponse = z.infer<typeof ZGetTeamsResponseSchema>;

export const getTeams = async ({ userId, teamId }: GetTeamsOptions): Promise<TGetTeamsResponse> => {
  const teams = await db.query.teams.findMany({
    where: (team) => buildTeamAccessCondition(team, { teamId, userId }),
    with: {
      members: {
        where: eq(teamMembers.userId, userId),
        columns: {
          role: true,
        },
      },
    },
  });

  return teams.map(({ members, ...team }) => ({
    ...team,
    currentTeamRole: members[0].role,
  }));
};
