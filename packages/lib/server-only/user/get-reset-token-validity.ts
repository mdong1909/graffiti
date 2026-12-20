import { db } from '@graffiti/db';
import { passwordResetTokens } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';

type GetResetTokenValidityOptions = {
  token: string;
};

export const getResetTokenValidity = async ({ token }: GetResetTokenValidityOptions) => {
  const found = await db.query.passwordResetTokens.findFirst({
    columns: {
      id: true,
      expiry: true,
    },
    where: eq(passwordResetTokens.token, token),
  });

  return !!found && found.expiry > new Date();
};
