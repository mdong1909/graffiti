import { prisma } from '@documenso/prisma';
import { generateRegistrationOptions } from '@simplewebauthn/server';
import { isoBase64URL } from '@simplewebauthn/server/helpers';
import { DateTime } from 'luxon';

import { PASSKEY_TIMEOUT } from '../../constants/auth';
import { AUTHENTICATOR_TRANSPORTS } from '../../constants/passkey-transports';
import { getAuthenticatorOptions } from '../../utils/authenticator';
import { isOneOf } from '../../utils/one-of';

type CreatePasskeyRegistrationOptions = {
  userId: number;
};

export const createPasskeyRegistrationOptions = async ({ userId }: CreatePasskeyRegistrationOptions) => {
  const user = await prisma.user.findFirstOrThrow({
    where: {
      id: userId,
    },
    select: {
      name: true,
      email: true,
      passkeys: true,
    },
  });

  const { passkeys } = user;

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
      id: isoBase64URL.fromBuffer(passkey.credentialId),
      transports: passkey.transports.filter((transport) => isOneOf(AUTHENTICATOR_TRANSPORTS, transport)),
    })),
  });

  await prisma.verificationToken.create({
    data: {
      userId,
      token: options.challenge,
      expires: DateTime.now().plus({ minutes: 2 }).toJSDate(),
      identifier: 'PASSKEY_CHALLENGE',
    },
  });

  return options;
};
