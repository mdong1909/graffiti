import { db } from '@graffiti/db';
import { isUniqueViolation } from '@graffiti/db/errors';
import { organisations, users } from '@graffiti/db/schema';
import { AdminRuleEngine } from '@graffiti/ee/server-only/admin-rules/admin-rule-engine';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/organisations';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { buildOrganisationAccessCondition } from '@graffiti/lib/server-only/organisation/organisation-access';
import { and, eq, ne } from 'drizzle-orm';

import { logger } from '@graffiti/lib/utils/logger';
import { authenticatedProcedure } from '../trpc';
import { ZUpdateOrganisationRequestSchema, ZUpdateOrganisationResponseSchema } from './update-organisation.types';

export const updateOrganisationRoute = authenticatedProcedure
  //   .meta(updateOrganisationMeta)
  .input(ZUpdateOrganisationRequestSchema)
  .output(ZUpdateOrganisationResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { organisationId, data } = input;
    const userId = ctx.user.id;

    ctx.logger.info({
      input: {
        organisationId,
      },
    });

    // Check if organisation exists and user has access to it
    const existingOrganisation = await db.query.organisations.findFirst({
      where: (organisation) =>
        buildOrganisationAccessCondition(organisation, {
          organisationId,
          userId,
          roles: ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION'],
        }),
    });

    if (!existingOrganisation) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: 'Organisation not found',
      });
    }

    // Checked up front so rules never run for a rename the unique constraint would reject.
    const organisationWithUrl = await db.query.organisations.findFirst({
      where: and(eq(organisations.url, data.url), ne(organisations.id, organisationId)),
      columns: {
        id: true,
      },
    });

    if (organisationWithUrl) {
      throw new AppError(AppErrorCode.ALREADY_EXISTS, {
        message: 'Organisation URL already exists.',
      });
    }

    if (existingOrganisation.name !== data.name) {
      const actingUser = await db.query.users.findFirst({
        where: eq(users.id, userId),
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
        organisation: existingOrganisation,
        newName: data.name,
      });
    }

    await db
      .update(organisations)
      .set({
        name: data.name,
        url: data.url,
      })
      .where(eq(organisations.id, organisationId))
      .catch((error: unknown) => {
        logger.error(error);

        if (isUniqueViolation(error)) {
          throw new AppError(AppErrorCode.ALREADY_EXISTS, {
            message: 'Organisation URL already exists.',
          });
        }

        throw error;
      });
  });
