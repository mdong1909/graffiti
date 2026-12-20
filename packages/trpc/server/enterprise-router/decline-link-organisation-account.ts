import { db } from '@graffiti/db';
import { verificationTokens } from '@graffiti/db/schema';
import { ORGANISATION_ACCOUNT_LINK_VERIFICATION_TOKEN_IDENTIFIER } from '@graffiti/lib/constants/organisations';
import { and, eq } from 'drizzle-orm';

import { procedure } from '../trpc';
import {
  ZDeclineLinkOrganisationAccountRequestSchema,
  ZDeclineLinkOrganisationAccountResponseSchema,
} from './decline-link-organisation-account.types';

/**
 * Unauthenicated procedure, do not copy paste.
 */
export const declineLinkOrganisationAccountRoute = procedure
  .input(ZDeclineLinkOrganisationAccountRequestSchema)
  .output(ZDeclineLinkOrganisationAccountResponseSchema)
  .mutation(async ({ input }) => {
    const { token } = input;

    await db
      .delete(verificationTokens)
      .where(
        and(
          eq(verificationTokens.token, token),
          eq(verificationTokens.identifier, ORGANISATION_ACCOUNT_LINK_VERIFICATION_TOKEN_IDENTIFIER),
        ),
      );
  });
