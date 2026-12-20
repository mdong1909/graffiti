import { db } from '@graffiti/db';
import { verificationTokens } from '@graffiti/db/schema';
import { and, desc, eq } from 'drizzle-orm';

import { USER_SIGNUP_VERIFICATION_TOKEN_IDENTIFIER } from '../../constants/email';

export type getMostRecentEmailVerificationTokenOptions = {
  userId: number;
};

export const getMostRecentEmailVerificationToken = async ({ userId }: getMostRecentEmailVerificationTokenOptions) => {
  const token = await db.query.verificationTokens.findFirst({
    where: and(
      eq(verificationTokens.userId, userId),
      eq(verificationTokens.identifier, USER_SIGNUP_VERIFICATION_TOKEN_IDENTIFIER),
    ),
    orderBy: desc(verificationTokens.createdAt),
  });

  return token ?? null;
};
