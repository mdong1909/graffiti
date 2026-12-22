import { db } from "@graffiti/db";
import { teams } from "@graffiti/db/schema";
import { teamSsoProviderId } from "@graffiti/lib/utils/team-authentication-portal";
import { eq, sql } from "drizzle-orm";
import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { getOptionalSessionState } from "../../../../src/server/require-session";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Sign In" }));

export const loader = defineHandler(async (c) => {
  const teamUrl = c.req.param("teamUrl");

  if (!teamUrl) {
    return c.notFound();
  }

  const team = await db.query.teams.findFirst({
    where: eq(teams.url, teamUrl),
    columns: {
      id: true,
      name: true,
    },
    with: {
      teamClaim: true,
      teamAuthenticationPortal: {
        columns: {
          enabled: true,
        },
      },
      members: {
        columns: {
          userId: true,
        },
      },
    },
  });

  if (
    !team ||
    !team.teamAuthenticationPortal.enabled ||
    !team.teamClaim.flags.authenticationPortal
  ) {
    return c.notFound();
  }

  const sessionState = getOptionalSessionState();

  if (sessionState && team.members.some((member) => member.userId === sessionState.user.id)) {
    return c.redirect(`/t/${teamUrl}`);
  }

  const { rows: providers } = await db.execute<{ providerId: string }>(
    sql`SELECT "providerId" FROM "ssoProvider" WHERE "providerId" = ${teamSsoProviderId(team.id)} LIMIT 1`,
  );

  return {
    teamName: team.name,
    teamUrl,
    providerId: providers[0]?.providerId ?? null,
    isVerificationRequired: c.req.query("action") === "verification-required",
  };
});
