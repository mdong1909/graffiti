import { db } from '@graffiti/db';
import { UserSecurityAuditLogType } from '@graffiti/db/enums';
import { passkeys, userSecurityAuditLogs, users, verificationTokens } from '@graffiti/db/schema';
import type { RegistrationResponseJSON } from '@simplewebauthn/server';
import { verifyRegistrationResponse } from '@simplewebauthn/server';
import { isoBase64URL } from '@simplewebauthn/server/helpers';
import { and, count, desc, eq } from 'drizzle-orm';

import { MAXIMUM_PASSKEYS } from '../../constants/auth';
import { AppError, AppErrorCode } from '../../errors/app-error';
import type { RequestMetadata } from '../../universal/extract-request-metadata';
import { getAuthenticatorOptions } from '../../utils/authenticator';

type CreatePasskeyOptions = {
  userId: number;
  passkeyName: string;
  verificationResponse: RegistrationResponseJSON;
  requestMetadata?: RequestMetadata;
};

export const createPasskey = async ({
  userId,
  passkeyName,
  verificationResponse,
  requestMetadata,
}: CreatePasskeyOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      id: true,
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const [{ passkeyCount }] = await db
    .select({
      passkeyCount: count(),
    })
    .from(passkeys)
    .where(eq(passkeys.userId, userId));

  if (passkeyCount >= MAXIMUM_PASSKEYS) {
    throw new AppError('TOO_MANY_PASSKEYS');
  }

  const verificationToken = await db.query.verificationTokens.findFirst({
    where: and(eq(verificationTokens.userId, userId), eq(verificationTokens.identifier, 'PASSKEY_CHALLENGE')),
    orderBy: desc(verificationTokens.createdAt),
  });

  if (!verificationToken) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Challenge token not found',
    });
  }

  await db
    .delete(verificationTokens)
    .where(and(eq(verificationTokens.userId, userId), eq(verificationTokens.identifier, 'PASSKEY_CHALLENGE')));

  if (verificationToken.expires < new Date()) {
    throw new AppError(AppErrorCode.EXPIRED_CODE, {
      message: 'Challenge token expired',
    });
  }

  const { rpId: expectedRPID, origin: expectedOrigin } = getAuthenticatorOptions();

  const verification = await verifyRegistrationResponse({
    response: verificationResponse,
    expectedChallenge: verificationToken.token,
    expectedOrigin,
    expectedRPID,
  });

  if (!verification.verified || !verification.registrationInfo) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'Verification failed',
    });
  }

  const { credentialDeviceType, credentialBackedUp, credential } = verification.registrationInfo;

  await db.transaction(async (tx) => {
    await tx.insert(passkeys).values({
      userId,
      name: passkeyName,
      credentialId: Buffer.from(isoBase64URL.toBuffer(credential.id)),
      credentialPublicKey: Buffer.from(credential.publicKey),
      counter: credential.counter,
      credentialDeviceType,
      credentialBackedUp,
      transports: credential.transports ?? [],
    });

    await tx.insert(userSecurityAuditLogs).values({
      userId,
      type: UserSecurityAuditLogType.PASSKEY_CREATED,
      userAgent: requestMetadata?.userAgent,
      ipAddress: requestMetadata?.ipAddress,
    });
  });
};
