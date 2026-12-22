import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { TeamSchema } from "@graffiti/shared/records/rows.ts";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "../../../db/client";
import { teamMembers } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";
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
        where: and(eq(teamMembers.userId, userId), isActiveMember(teamMembers)),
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
