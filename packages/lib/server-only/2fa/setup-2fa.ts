import crypto from 'node:crypto';
import { db } from '@graffiti/db';
import { users } from '@graffiti/db/schema';
import type { User } from '@graffiti/db/types';
import { base32 } from '@scure/base';
import { eq } from 'drizzle-orm';
import { createTOTPKeyURI } from 'oslo/otp';

import { GRAFFITI_ENCRYPTION_KEY } from '../../constants/crypto';
import { toArrayBuffer } from '../../universal/bytes';
import { symmetricEncrypt } from '../../universal/crypto';

type SetupTwoFactorAuthenticationOptions = {
  user: Pick<User, 'id' | 'email'>;
};

const ISSUER = 'Graffiti';

export const setupTwoFactorAuthentication = async ({ user }: SetupTwoFactorAuthenticationOptions) => {
  const key = GRAFFITI_ENCRYPTION_KEY;

  if (!key) {
    throw new Error('MISSING_ENCRYPTION_KEY');
  }

  const secret = crypto.randomBytes(10);

  const backupCodes = Array.from({ length: 10 })
    .fill(null)
    .map(() => crypto.randomBytes(5).toString('hex'))
    .map((code) => `${code.slice(0, 5)}-${code.slice(5)}`.toUpperCase());

  const accountName = user.email;
  const uri = createTOTPKeyURI(ISSUER, accountName, toArrayBuffer(secret));
  const encodedSecret = base32.encode(new Uint8Array(secret));

  await db
    .update(users)
    .set({
      twoFactorEnabled: false,
      twoFactorBackupCodes: symmetricEncrypt({
        data: JSON.stringify(backupCodes),
        key,
      }),
      twoFactorSecret: symmetricEncrypt({
        data: encodedSecret,
        key,
      }),
    })
    .where(eq(users.id, user.id));

  return {
    secret: encodedSecret,
    uri,
  };
};
