import { AdminRuleEngine } from '@graffiti/ee/server-only/admin-rules/admin-rule-engine';
import { createOrganisation } from '@graffiti/lib/server-only/organisation/create-organisation';
import { getSubscriptionClaim } from '@graffiti/lib/server-only/subscription/get-subscription-claim';
import { INTERNAL_CLAIM_ID } from '@graffiti/lib/types/subscription';
import { prisma } from '@graffiti/prisma';
import { OrganisationType } from '@prisma/client';

import { authenticatedProcedure } from '../trpc';
import { ZCreateOrganisationRequestSchema, ZCreateOrganisationResponseSchema } from './create-organisation.types';

export const createOrganisationRoute = authenticatedProcedure
  // .meta(createOrganisationMeta)
  .input(ZCreateOrganisationRequestSchema)
  .output(ZCreateOrganisationResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { name } = input;
    const { user } = ctx;

    const actingUser = await prisma.user.findFirstOrThrow({
      where: {
        id: user.id,
      },
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
        twoFactorEnabled: true,
      },
    });

    const adminRuleEngine = new AdminRuleEngine({
      requestMetadata: ctx.metadata.requestMetadata,
      requestSource: ctx.metadata.source,
    });

    await adminRuleEngine.runAndAssert({
      trigger: 'ORGANISATION_NAME_CHANGED',
      user: actingUser,
      organisation: null,
      newName: name,
    });

    const freeSubscriptionClaim = await getSubscriptionClaim(INTERNAL_CLAIM_ID.FREE);

    await createOrganisation({
      userId: user.id,
      name,
      type: OrganisationType.ORGANISATION,
      claim: freeSubscriptionClaim,
    });
  });
