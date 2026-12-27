import { db } from "@db/client";
import { estateMemberInvites } from "@db/schema/index";
import {
  getOidcProviderLabel,
  isGoogleSsoEnabled,
  isMicrosoftSsoEnabled,
  isOidcSsoEnabled,
} from "@graffiti/shared/constants/auth.ts";
import { EstateMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";
import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { findUserByProvidedEmail } from "~/server/user/find-user-by-provided-email";

import { getOptionalSessionState } from "../../../../src/server/require-session";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Estate invitation" }));

export const loader = defineHandler(async (c) => {
  const token = c.req.param("token");

  if (!token) {
    return { state: "InvalidLink" } as const;
  }

  const teamMemberInvite = await db.query.estateMemberInvites.findFirst({
    where: eq(estateMemberInvites.token, token),
    with: {
      team: {
        columns: {
          name: true,
        },
      },
    },
  });

  if (!teamMemberInvite) {
    return { state: "InvalidLink" } as const;
  }

  const teamName = teamMemberInvite.team.name;

  if (teamMemberInvite.status === EstateMemberInviteStatus.ACCEPTED) {
    return { state: "AlreadyAccepted", teamName } as const;
  }

  if (teamMemberInvite.status === EstateMemberInviteStatus.DECLINED) {
    return { state: "AlreadyDeclined", teamName } as const;
  }

  if (teamMemberInvite.expiresAt <= new Date()) {
    return { state: "InvalidLink" } as const;
  }

  const user = await findUserByProvidedEmail({ email: teamMemberInvite.email });

  return {
    state: "Pending",
    token: teamMemberInvite.token,
    email: teamMemberInvite.email,
    teamName,
    userExists: user !== null,
    isSessionUserTheInvitedUser: user !== null && user.id === getOptionalSessionState()?.user.id,
    actionIsDecline: c.req.query("action") === "decline",
    providers: {
      isGoogleEnabled: isGoogleSsoEnabled(),
      isMicrosoftEnabled: isMicrosoftSsoEnabled(),
      isOidcEnabled: isOidcSsoEnabled(),
      oidcLabel: getOidcProviderLabel(),
    },
  } as const;
});
