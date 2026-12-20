import { prisma } from '@documenso/prisma';

import { ZEmbedClientUserIdSchema } from '../../types/embed-signature';
import { logger } from '../../utils/logger';
import { getEmbedSignature } from './get-embed-signature';

export type ResolveEmbedSignatureOptions = {
  clientUserId: string | null | undefined;
  teamId: number;
  recipientEmail: string;
};

export type ResolvedEmbedSignature = {
  clientUserId: string;
  persistedSignature: string | null;
};

/**
 * Returns `null` when there is no usable `clientUserId`, so the client knows
 * not to attempt writes.
 *
 * Never throws: persistence is an enhancement and must not block signing.
 */
export const resolveEmbedSignature = async ({
  clientUserId: rawClientUserId,
  teamId,
  recipientEmail,
}: ResolveEmbedSignatureOptions): Promise<ResolvedEmbedSignature | null> => {
  const parsedClientUserId = ZEmbedClientUserIdSchema.safeParse(rawClientUserId);

  if (!parsedClientUserId.success) {
    return null;
  }

  const clientUserId = parsedClientUserId.data;

  try {
    const team = await prisma.team.findFirstOrThrow({
      where: {
        id: teamId,
      },
      select: {
        organisationId: true,
      },
    });

    const persistedSignature = await getEmbedSignature({
      organisationId: team.organisationId,
      email: recipientEmail,
      clientUserId,
    });

    return {
      clientUserId,
      persistedSignature,
    };
  } catch (error) {
    logger.warn({ msg: 'Failed to resolve persisted embed signature', teamId, error });

    return null;
  }
};
