import { db } from '@graffiti/db';
import { teamEmails, teamEmailVerifications } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { isTokenExpired } from '@graffiti/lib/utils/token-verification';
import { and, eq, lt, or } from 'drizzle-orm';
import { procedure } from '../trpc';
import {
  ZCompleteTeamEmailVerificationRequestSchema,
  ZCompleteTeamEmailVerificationResponseSchema,
} from './complete-team-email-verification.types';

/**
 * Unauthenicated procedure.
 */
export const completeTeamEmailVerificationRoute = procedure
  .input(ZCompleteTeamEmailVerificationRequestSchema)
  .output(ZCompleteTeamEmailVerificationResponseSchema)
  .mutation(async ({ input }) => {
    const { token } = input;

    const teamEmailVerification = await db.query.teamEmailVerifications.findFirst({
      where: eq(teamEmailVerifications.token, token),
      with: {
        team: {
          columns: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!teamEmailVerification || isTokenExpired(teamEmailVerification.expiresAt)) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Verification token is invalid or has expired.',
      });
    }

    const { team, email, name } = teamEmailVerification;

    if (teamEmailVerification.completed) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: 'Team email verification has already been completed.',
      });
    }

    await db.transaction(async (tx) => {
      const existingTeamEmail = await tx.query.teamEmails.findFirst({
        where: or(eq(teamEmails.email, email), eq(teamEmails.teamId, team.id)),
      });

      if (existingTeamEmail) {
        throw new AppError(AppErrorCode.ALREADY_EXISTS, {
          message: 'Email already taken by another team, or this team already has an email.',
        });
      }

      await tx
        .update(teamEmailVerifications)
        .set({
          completed: true,
        })
        .where(and(eq(teamEmailVerifications.teamId, team.id), eq(teamEmailVerifications.email, email)));

      await tx
        .delete(teamEmailVerifications)
        .where(and(eq(teamEmailVerifications.teamId, team.id), lt(teamEmailVerifications.expiresAt, new Date())));

      await tx.insert(teamEmails).values({
        teamId: team.id,
        email,
        name,
      });
    });
  });
