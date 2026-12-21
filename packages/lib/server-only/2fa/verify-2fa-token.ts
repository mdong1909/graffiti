import { createOTP } from '@better-auth/utils/otp';
import { db } from '@graffiti/db';
import { twoFactors } from '@graffiti/db/schema';
import { symmetricDecrypt } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';

import { getAuthSecret } from '../../utils/auth-secret';

type VerifyTwoFactorAuthenticationTokenOptions = {
  userId: number;
  totpCode: string;
  // The number of 30 second windows either side of now that count as valid.
  window?: number;
};

/**
 * Whether `totpCode` is a current TOTP for the user's enrolled authenticator, checked against the
 * secret Better Auth's `twoFactor` plugin stored. Leaves the user's session alone, which is why a
 * document recipient step-up reads the table rather than calling the plugin's `verifyTOTP`.
 */
export const verifyTwoFactorAuthenticationToken = async ({
  userId,
  totpCode,
  window = 1,
}: VerifyTwoFactorAuthenticationTokenOptions) => {
  const twoFactor = await db.query.twoFactors.findFirst({
    where: eq(twoFactors.userId, userId),
    columns: {
      secret: true,
      verified: true,
    },
  });

  if (!twoFactor || twoFactor.verified === false) {
    return false;
  }

  const secret = await symmetricDecrypt({
    key: getAuthSecret(),
    data: twoFactor.secret,
  });

  return await createOTP(secret, { digits: 6, period: 30 }).verify(totpCode, { window });
};
