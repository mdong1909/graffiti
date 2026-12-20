import { db } from '@graffiti/db';
import { passkeys, verificationTokens } from '@graffiti/db/schema';
import type { Passkey } from '@graffiti/db/types';
import { generateAuthenticationOptions } from '@simplewebauthn/server';
import { isoBase64URL } from '@simplewebauthn/server/helpers';
import { and, eq } from 'drizzle-orm';
import { DateTime } from 'luxon';

import { AUTHENTICATOR_TRANSPORTS } from '../../constants/passkey-transports';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { getAuthenticatorOptions } from '../../utils/authenticator';
import { isOneOf } from '../../utils/one-of';

type CreatePasskeyAuthenticationOptions = {
  userId: number;

  /**
   * The ID of the passkey to request authentication for.
   *
   * If not set, we allow the browser client to handle choosing.
   */
  preferredPasskeyId?: string;
};

export const createPasskeyAuthenticationOptions = async ({
  userId,
  preferredPasskeyId,
}: CreatePasskeyAuthenticationOptions) => {
  const { rpId, timeout } = getAuthenticatorOptions();

  let preferredPasskey: Pick<Passkey, 'credentialId' | 'transports'> | null = null;

  if (preferredPasskeyId) {
    const foundPasskey = await db.query.passkeys.findFirst({
      where: and(eq(passkeys.userId, userId), eq(passkeys.id, preferredPasskeyId)),
      columns: {
        credentialId: true,
        transports: true,
      },
    });

    preferredPasskey = foundPasskey ?? null;

    if (!preferredPasskey) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Requested passkey not found',
      });
    }
  }

  const options = await generateAuthenticationOptions({
    rpID: rpId,
    userVerification: 'preferred',
    timeout,
    allowCredentials: preferredPasskey
      ? [
          {
            id: isoBase64URL.fromBuffer(new Uint8Array(preferredPasskey.credentialId)),
            transports: preferredPasskey.transports.filter((transport) => isOneOf(AUTHENTICATOR_TRANSPORTS, transport)),
          },
        ]
      : undefined,
  });

  const [{ secondaryId }] = await db
    .insert(verificationTokens)
    .values({
      userId,
      token: options.challenge,
      expires: DateTime.now().plus({ minutes: 2 }).toJSDate(),
      identifier: 'PASSKEY_CHALLENGE',
    })
    .returning({
      secondaryId: verificationTokens.secondaryId,
    });

  return {
    tokenReference: secondaryId,
    options,
  };
};
