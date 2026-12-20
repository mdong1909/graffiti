import { db } from '@graffiti/db';
import { anonymousVerificationTokens } from '@graffiti/db/schema';
import { generateAuthenticationOptions } from '@simplewebauthn/server';
import { DateTime } from 'luxon';

import { getAuthenticatorOptions } from '../../utils/authenticator';

type CreatePasskeySigninOptions = {
  sessionId: string;
};

export const createPasskeySigninOptions = async ({ sessionId }: CreatePasskeySigninOptions) => {
  const { rpId, timeout } = getAuthenticatorOptions();

  const options = await generateAuthenticationOptions({
    rpID: rpId,
    userVerification: 'preferred',
    timeout,
  });

  const { challenge } = options;

  const expiresAt = DateTime.now().plus({ minutes: 2 }).toJSDate();

  await db
    .insert(anonymousVerificationTokens)
    .values({
      id: sessionId,
      token: challenge,
      expiresAt,
      createdAt: new Date(),
    })
    .onConflictDoUpdate({
      target: anonymousVerificationTokens.id,
      set: {
        token: challenge,
        expiresAt,
        createdAt: new Date(),
      },
    });

  return options;
};
