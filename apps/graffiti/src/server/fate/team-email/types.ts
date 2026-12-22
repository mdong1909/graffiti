import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { teamEmails } from "../../../../db/schema/index";
import { requireViewer } from "../context";
import { fateType } from "../define";

/**
 * A team's verified email address. The id is the team's id: a team has at most one.
 */
export type TeamEmailRecord = {
  id: number;
  email: string;
  name: string;
  teamName: string;
  teamUrl: string;
};

export const teamEmailDataView = dataView<TeamEmailRecord>("TeamEmail")({
  id: true,
  email: true,
  name: true,
  teamName: true,
  teamUrl: true,
});

export type TeamEmail = Entity<typeof teamEmailDataView, "TeamEmail">;

/**
 * The team email that is the viewer's own address, which a team uses to send as them. The viewer need not belong
 * to that team; any other team email loads nothing.
 */
export const teamEmailType = fateType<TeamEmailRecord>({
  view: teamEmailDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    const rows = await db.query.teamEmails.findMany({
      where: and(eq(teamEmails.email, viewer.email), inArray(teamEmails.teamId, ids.map(Number))),
      with: {
        team: {
          columns: {
            name: true,
            url: true,
          },
        },
      },
    });

    return rows.map((row) => ({
      id: row.teamId,
      email: row.email,
      name: row.name,
      teamName: row.team.name,
      teamUrl: row.team.url,
    }));
  },
  root: {
    name: "viewerTeamEmail",
    id: async (ctx) => {
      const teamEmail = await db.query.teamEmails.findFirst({
        where: eq(teamEmails.email, requireViewer(ctx).email),
        columns: {
          teamId: true,
        },
      });

      return teamEmail ? String(teamEmail.teamId) : null;
    },
  },
});

export default [teamEmailType];
