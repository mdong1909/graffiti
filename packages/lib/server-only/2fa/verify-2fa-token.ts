import type { User } from '@graffiti/db/types';
import { base32 } from '@scure/base';
import { generateHOTP } from 'oslo/otp';

import { GRAFFITI_ENCRYPTION_KEY } from '../../constants/crypto';
import { toArrayBuffer } from '../../universal/bytes';
import { symmetricDecrypt } from '../../universal/crypto';

type VerifyTwoFactorAuthenticationTokenOptions = {
  user: Pick<User, 'id' | 'twoFactorSecret'>;
  totpCode: string;
  // The number of windows to look back
  window?: number;
  // The duration that the token is valid for in seconds
  period?: number;
};

export const verifyTwoFactorAuthenticationToken = async ({
  user,
  totpCode,
  window = 1,
  period = 30_000,
}: VerifyTwoFactorAuthenticationTokenOptions) => {
  const key = GRAFFITI_ENCRYPTION_KEY;

  if (!key) {
    throw new Error('Missing GRAFFITI_ENCRYPTION_KEY');
  }

  if (!user.twoFactorSecret) {
    throw new Error('user missing 2fa secret');
  }

  const secret = Buffer.from(symmetricDecrypt({ key, data: user.twoFactorSecret })).toString('utf8');

  const decodedSecret = toArrayBuffer(base32.decode(secret));

  let now = Date.now();

  for (let i = 0; i < window; i++) {
    const counter = Math.floor(now / period);

    const hotp = await generateHOTP(decodedSecret, counter);

    if (totpCode === hotp) {
      return true;
    }

    now -= period;
  }

  return false;
};
