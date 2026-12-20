import { db } from '@graffiti/db';
import { passkeys as passkeysTable, users, verificationTokens } from '@graffiti/db/schema';
import { generateRegistrationOptions } from '@simplewebauthn/server';
import { isoBase64URL } from '@simplewebauthn/server/helpers';
import { eq } from 'drizzle-orm';
import { DateTime } from 'luxon';

import { PASSKEY_TIMEOUT } from '../../constants/auth';
import { AUTHENTICATOR_TRANSPORTS } from '../../constants/passkey-transports';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { getAuthenticatorOptions } from '../../utils/authenticator';
import { isOneOf } from '../../utils/one-of';

type CreatePasskeyRegistrationOptions = {
  userId: number;
};

export const createPasskeyRegistrationOptions = async ({ userId }: CreatePasskeyRegistrationOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      name: true,
      email: true,
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  // Fetched as top-level rows: nested relational queries return bytea as JSON hex strings, which the bytea decoder can't read.
  const passkeys = await db.select().from(passkeysTable).where(eq(passkeysTable.userId, userId));

  const { rpName, rpId: rpID } = getAuthenticatorOptions();

  const options = await generateRegistrationOptions({
    rpName,
    rpID,
    userID: Buffer.from(userId.toString()),
    userName: user.email,
    userDisplayName: user.name ?? undefined,
    timeout: PASSKEY_TIMEOUT,
    attestationType: 'none',
    excludeCredentials: passkeys.map((passkey) => ({
      id: isoBase64URL.fromBuffer(new Uint8Array(passkey.credentialId)),
      transports: passkey.transports.filter((transport) => isOneOf(AUTHENTICATOR_TRANSPORTS, transport)),
    })),
  });

  await db.insert(verificationTokens).values({
    userId,
    token: options.challenge,
    expires: DateTime.now().plus({ minutes: 2 }).toJSDate(),
    identifier: 'PASSKEY_CHALLENGE',
  });

  return options;
};
