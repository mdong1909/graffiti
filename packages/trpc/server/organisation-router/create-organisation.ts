import { db } from '@graffiti/db';
import { OrganisationType } from '@graffiti/db/enums';
import { users } from '@graffiti/db/schema';
import { AdminRuleEngine } from '@graffiti/ee/server-only/admin-rules/admin-rule-engine';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { createOrganisation } from '@graffiti/lib/server-only/organisation/create-organisation';
import { getSubscriptionClaim } from '@graffiti/lib/server-only/subscription/get-subscription-claim';
import { INTERNAL_CLAIM_ID } from '@graffiti/lib/types/subscription';
import { eq } from 'drizzle-orm';

import { authenticatedProcedure } from '../trpc';
import { ZCreateOrganisationRequestSchema, ZCreateOrganisationResponseSchema } from './create-organisation.types';

export const createOrganisationRoute = authenticatedProcedure
  .input(ZCreateOrganisationRequestSchema)
  .output(ZCreateOrganisationResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { name } = input;
    const { user } = ctx;

    const actingUser = await db.query.users.findFirst({
      where: eq(users.id, user.id),
      columns: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
        twoFactorEnabled: true,
      },
    });

    if (!actingUser) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'User not found',
      });
    }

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
