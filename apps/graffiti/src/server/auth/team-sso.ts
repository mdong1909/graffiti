import { db } from '@graffiti/db';
import { TeamType } from '@graffiti/db/enums';
import { teamMembers, teams, users } from '@graffiti/db/schema';
import { addUserToTeam } from '@graffiti/lib/server-only/team/accept-team-invitation';
import { createPersonalTeam } from '@graffiti/lib/server-only/team/create-team';
import { getTeamIdFromSsoProviderId } from '@graffiti/lib/utils/team-authentication-portal';
import { APIError } from 'better-auth/api';
import { and, eq } from 'drizzle-orm';

import { isEmailDomainAllowed } from './policy';
import type { AuthPolicy } from './policy';

type SsoCallbackContext = {
  path: string;
  params?: Record<string, string | undefined>;
} | null;

/**
 * A team portal signs people in through its own identity provider, but a new account is
 * still a sign-up, so the instance's OIDC sign-up switches apply to it. Returning users create no
 * account and never reach this.
 */
export const assertTeamSsoSignupEnabled = (policy: AuthPolicy, ctx: SsoCallbackContext) => {
  if (!ctx?.path.startsWith('/sso/callback') || policy.isSignupEnabled('oidc')) {
    return;
  }

  throw new APIError('BAD_REQUEST', {
    code: 'SIGNUP_DISABLED',
    message: 'Sign up is disabled',
  });
};

/**
 * Refuses a person whose address is outside the team portal's allowed domains. It runs before
 * Better Auth creates the user and before it creates the session, so a refused person is left with
 * neither.
 */
export const assertTeamSsoEmailAllowed = async (ctx: SsoCallbackContext, email: string) => {
  if (!ctx?.path.startsWith('/sso/callback')) {
    return;
  }

  const providerId = ctx.params?.providerId;

  // The plugin also answers on a shared `/sso/callback`, which names the provider only in its state.
  // Graffiti registers `/sso/callback/:providerId` with every identity provider, so nothing
  // legitimate arrives there.
  if (!providerId) {
    throw new APIError('FORBIDDEN', {
      code: 'SSO_CALLBACK_NOT_ALLOWED',
      message: 'Sign in through your team page',
    });
  }

  const allowedDomains = await findTeamSsoAllowedDomains(providerId);

  if (!isEmailDomainAllowed(allowedDomains, email)) {
    throw new APIError('FORBIDDEN', {
      code: 'EMAIL_DOMAIN_NOT_ALLOWED',
      message: 'Your email domain is not allowed for this team',
    });
  }
};

export const assertTeamSsoSessionAllowed = async (ctx: SsoCallbackContext, userId: number) => {
  if (!ctx?.path.startsWith('/sso/callback')) {
    return;
  }

  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      email: true,
    },
  });

  if (!user) {
    throw new APIError('FORBIDDEN', {
      code: 'SSO_USER_NOT_FOUND',
      message: 'User not found',
    });
  }

  await assertTeamSsoEmailAllowed(ctx, user.email);
};

type ProvisionTeamSsoUserOptions = {
  userId: number;
  teamId: number;
};

/**
 * Runs after a person's first sign-in through a team's SSO provider: it adds them to the team and,
 * when the portal allows it, gives them a personal team. `onUserCreated` skips the personal team
 * for these users, because only the portal setting decides it.
 */
export const provisionTeamSsoUser = async ({ userId, teamId }: ProvisionTeamSsoUserOptions) => {
  const team = await db.query.teams.findFirst({
    where: eq(teams.id, teamId),
    with: {
      teamAuthenticationPortal: {
        columns: {
          allowPersonalTeams: true,
          defaultTeamRole: true,
        },
      },
    },
  });

  if (!team) {
    return;
  }

  const existingMember = await db.query.teamMembers.findFirst({
    where: and(eq(teamMembers.userId, userId), eq(teamMembers.teamId, teamId)),
    columns: {
      id: true,
    },
  });

  if (!existingMember) {
    await addUserToTeam({
      userId,
      teamId,
      role: team.teamAuthenticationPortal.defaultTeamRole,
    });
  }

  if (!team.teamAuthenticationPortal.allowPersonalTeams) {
    return;
  }

  const personalTeam = await db.query.teams.findFirst({
    where: and(eq(teams.ownerUserId, userId), eq(teams.type, TeamType.PERSONAL)),
    columns: {
      id: true,
    },
  });

  if (personalTeam) {
    return;
  }

  await createPersonalTeam({ userId });
};

const findTeamSsoAllowedDomains = async (providerId: string) => {
  const teamId = getTeamIdFromSsoProviderId(providerId);

  const team =
    teamId === null
      ? undefined
      : await db.query.teams.findFirst({
          where: eq(teams.id, teamId),
          columns: {
            id: true,
          },
          with: {
            teamAuthenticationPortal: {
              columns: {
                allowedDomains: true,
              },
            },
          },
        });

  const allowedDomains = team?.teamAuthenticationPortal.allowedDomains;

  if (!allowedDomains) {
    throw new APIError('FORBIDDEN', {
      code: 'SSO_PROVIDER_NOT_FOUND',
      message: 'This team has no SSO provider',
    });
  }

  return allowedDomains.map((domain) => domain.toLowerCase());
};
