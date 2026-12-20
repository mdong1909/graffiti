import { db } from '@graffiti/db';
import { users, verificationTokens } from '@graffiti/db/schema';
import { and, eq, lt } from 'drizzle-orm';
import { DateTime } from 'luxon';

import { EMAIL_VERIFICATION_STATE, USER_SIGNUP_VERIFICATION_TOKEN_IDENTIFIER } from '../../constants/email';
import { jobsClient } from '../../jobs/client';
import { getMostRecentEmailVerificationToken } from './get-most-recent-email-verification-token';

export type VerifyEmailProps = {
  token: string;
};

export const verifyEmail = async ({ token }: VerifyEmailProps) => {
  const verificationToken = await db.query.verificationTokens.findFirst({
    with: {
      user: {
        columns: {
          id: true,
          email: true,
          name: true,
        },
      },
    },
    where: and(
      eq(verificationTokens.token, token),
      eq(verificationTokens.identifier, USER_SIGNUP_VERIFICATION_TOKEN_IDENTIFIER),
    ),
  });

  if (!verificationToken) {
    return {
      state: EMAIL_VERIFICATION_STATE.NOT_FOUND,
      userId: null,
    };
  }

  // check if the token is valid or expired
  const valid = verificationToken.expires > new Date();

  if (!valid) {
    const mostRecentToken = await getMostRecentEmailVerificationToken({
      userId: verificationToken.userId,
    });

    // If there isn't a recent token or it's older than 1 hour, send a new token
    if (!mostRecentToken || DateTime.now().minus({ hours: 1 }).toJSDate() > mostRecentToken.createdAt) {
      await jobsClient.triggerJob({
        name: 'send.signup.confirmation.email',
        payload: {
          email: verificationToken.user.email,
        },
      });
    }

    return {
      state: EMAIL_VERIFICATION_STATE.EXPIRED,
      userId: null,
    };
  }

  if (verificationToken.completed) {
    return {
      state: EMAIL_VERIFICATION_STATE.ALREADY_VERIFIED,
      userId: null,
    };
  }

  const updatedUser = await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(users)
      .set({
        emailVerified: new Date(),
      })
      .where(eq(users.id, verificationToken.userId))
      .returning({
        id: users.id,
      });

    await tx
      .update(verificationTokens)
      .set({
        completed: true,
      })
      .where(
        and(
          eq(verificationTokens.userId, verificationToken.userId),
          eq(verificationTokens.identifier, USER_SIGNUP_VERIFICATION_TOKEN_IDENTIFIER),
        ),
      );

    // Tidy up old expired tokens
    await tx
      .delete(verificationTokens)
      .where(
        and(
          eq(verificationTokens.userId, verificationToken.userId),
          eq(verificationTokens.identifier, USER_SIGNUP_VERIFICATION_TOKEN_IDENTIFIER),
          lt(verificationTokens.expires, new Date()),
        ),
      );

    return updated;
  });

  if (!updatedUser) {
    throw new Error('Something went wrong while verifying your email. Please try again.');
  }

  return {
    state: EMAIL_VERIFICATION_STATE.VERIFIED,
    userId: updatedUser.id,
  };
};
