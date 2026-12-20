import { db } from '@graffiti/db';
import { isUniqueViolation } from '@graffiti/db/errors';
import { teamEmails, teamEmailVerifications } from '@graffiti/db/schema';
import type { Team } from '@graffiti/db/types';
import { ConfirmTeamEmailTemplate } from '@graffiti/email/templates/confirm-team-email';
import { NEXT_PUBLIC_WEBAPP_URL } from '@graffiti/lib/constants/app';
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/teams';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { createTokenVerification } from '@graffiti/lib/utils/token-verification';
import { eq } from 'drizzle-orm';
import { createElement } from 'react';

import { env } from '../../utils/env';
import { logger } from '../../utils/logger';
import { renderEmail } from '../../utils/render-email';
import { getEmailContext } from '../email/get-email-context';
import { buildTeamAccessCondition } from './team-access';

export type CreateTeamEmailVerificationOptions = {
  userId: number;
  teamId: number;
  data: {
    email: string;
    name: string;
  };
};

export const createTeamEmailVerification = async ({
  userId,
  teamId,
  data,
}: CreateTeamEmailVerificationOptions): Promise<void> => {
  try {
    const team = await db.query.teams.findFirst({
      where: (team) =>
        buildTeamAccessCondition(team, {
          teamId,
          userId,
          roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_TEAM'],
        }),
      with: {
        teamEmail: true,
        emailVerification: true,
      },
    });

    if (!team) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Team not found',
      });
    }

    if (team.teamEmail || team.emailVerification) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: 'Team already has an email or existing email verification.',
      });
    }

    const { token, expiresAt } = createTokenVerification({ hours: 1 });

    await db.transaction(async (tx) => {
      const existingTeamEmail = await tx.query.teamEmails.findFirst({
        where: eq(teamEmails.email, data.email),
      });

      if (existingTeamEmail) {
        throw new AppError(AppErrorCode.ALREADY_EXISTS, {
          message: 'Email already taken by another team.',
        });
      }

      await tx.insert(teamEmailVerifications).values({
        token,
        expiresAt,
        email: data.email,
        name: data.name,
        teamId,
      });
    });

    // Send email outside the transaction to avoid holding a connection
    // open during network I/O.
    await sendTeamEmailVerificationEmail(data.email, token, team);
  } catch (error) {
    logger.error(error);

    if (isUniqueViolation(error)) {
      throw new AppError(AppErrorCode.ALREADY_EXISTS, {
        message: 'Email already taken by another team.',
      });
    }

    throw error;
  }
};

/**
 * Send an email to a user asking them to accept a team email request.
 *
 * @param email The email address to use for the team.
 * @param token The token used to authenticate that the user has granted access.
 * @param teamName The name of the team the user is being invited to.
 * @param teamUrl The url of the team the user is being invited to.
 */
export const sendTeamEmailVerificationEmail = async (email: string, token: string, team: Team) => {
  const assetBaseUrl = env('NEXT_PUBLIC_WEBAPP_URL') || 'http://localhost:3000';

  const template = createElement(ConfirmTeamEmailTemplate, {
    assetBaseUrl,
    baseUrl: NEXT_PUBLIC_WEBAPP_URL(),
    teamName: team.name,
    teamUrl: team.url,
    token,
  });

  const { branding, senderEmail, emailTransport } = await getEmailContext({
    emailType: 'INTERNAL',
    source: {
      type: 'team',
      teamId: team.id,
    },
  });

  const [html, text] = await Promise.all([
    renderEmail(template, { branding }),
    renderEmail(template, {
      branding,
      plainText: true,
    }),
  ]);

  await emailTransport.sendMail({
    to: email,
    from: senderEmail,
    subject: `A request to use your email has been initiated by ${team.name} on Graffiti`,
    html,
    text,
  });
};
