import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { estateEmails } from "../../../../db/schema/index";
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
};

export const teamEmailDataView = dataView<TeamEmailRecord>("TeamEmail")({
  id: true,
  email: true,
  name: true,
  teamName: true,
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

    const rows = await db.query.estateEmails.findMany({
      where: and(
        eq(estateEmails.email, viewer.email),
        inArray(estateEmails.estateId, ids.map(Number)),
      ),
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
      id: row.estateId,
      email: row.email,
      name: row.name,
      teamName: row.team.name,
    }));
  },
  root: {
    name: "viewerTeamEmail",
    id: async (ctx) => {
      const teamEmail = await db.query.estateEmails.findFirst({
        where: eq(estateEmails.email, requireViewer(ctx).email),
        columns: {
          estateId: true,
        },
      });

      return teamEmail ? String(teamEmail.estateId) : null;
    },
  },
});

export default [teamEmailType];
