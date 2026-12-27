import { db } from "@db/client";
import { estateEmailVerifications } from "@db/schema/index";
import { isTokenExpired } from "@graffiti/shared/utils/token-verification.ts";
import { eq } from "drizzle-orm";
import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Verify estate email" }));

export const loader = defineHandler(async (c) => {
  const token = c.req.param("token");

  if (!token) {
    return { state: "InvalidLink" } as const;
  }

  const teamEmailVerification = await db.query.estateEmailVerifications.findFirst({
    where: eq(estateEmailVerifications.token, token),
    columns: {
      email: true,
      completed: true,
      expiresAt: true,
    },
    with: {
      team: {
        columns: {
          name: true,
        },
      },
    },
  });

  if (!teamEmailVerification || isTokenExpired(teamEmailVerification.expiresAt)) {
    return { state: "InvalidLink" } as const;
  }

  if (teamEmailVerification.completed) {
    return {
      state: "AlreadyCompleted",
      teamName: teamEmailVerification.team.name,
    } as const;
  }

  return {
    state: "Pending",
    token,
    email: teamEmailVerification.email,
    teamName: teamEmailVerification.team.name,
  } as const;
});
