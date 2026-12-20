import { db } from '@graffiti/db';
import { OrganisationMemberRole, OrganisationType } from '@graffiti/db/enums';
import { isUniqueViolation } from '@graffiti/db/errors';
import type { subscriptionClaims } from '@graffiti/db/schema';
import {
  organisationAuthenticationPortals,
  organisationClaims,
  organisationGlobalSettings,
  organisationGroupMembers,
  organisationGroups,
  organisationMembers,
  organisations,
} from '@graffiti/db/schema';
import type { SubscriptionClaim } from '@graffiti/db/types';
import { getSubscriptionClaim } from '@graffiti/lib/server-only/subscription/get-subscription-claim';

import { ORGANISATION_INTERNAL_GROUPS } from '../../constants/organisations';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { INTERNAL_CLAIM_ID } from '../../types/subscription';
import { generateDatabaseId, prefixedId } from '../../universal/id';
import { logger } from '../../utils/logger';
import { generateDefaultOrganisationSettings } from '../../utils/organisations';
import { createTeam } from '../team/create-team';

type CreateOrganisationOptions = {
  userId: number;
  name: string;
  type: OrganisationType;
  url?: string;
  claim: Omit<SubscriptionClaim, 'createdAt' | 'updatedAt'>;
};

export const createOrganisation = async ({ name, url, type, userId, claim }: CreateOrganisationOptions) => {
  return await db.transaction(async (tx) => {
    const [organisationSetting] = await tx
      .insert(organisationGlobalSettings)
      .values({
        ...generateDefaultOrganisationSettings(),
        defaultRecipients: null,
        id: generateDatabaseId('org_setting'),
      })
      .returning();

    const [organisationClaim] = await tx
      .insert(organisationClaims)
      .values({
        id: generateDatabaseId('org_claim'),
        originalSubscriptionClaimId: claim.id,
        ...createOrganisationClaimUpsertData(claim),
      })
      .returning();

    const [organisationAuthenticationPortal] = await tx
      .insert(organisationAuthenticationPortals)
      .values({
        id: generateDatabaseId('org_sso'),
        enabled: false,
        clientId: '',
        clientSecret: '',
        wellKnownUrl: '',
      })
      .returning();

    const orgIdAndUrl = prefixedId('org');

    const [organisation] = await tx
      .insert(organisations)
      .values({
        id: orgIdAndUrl,
        name,
        type,
        url: url || orgIdAndUrl,
        ownerUserId: userId,
        organisationGlobalSettingsId: organisationSetting.id,
        organisationClaimId: organisationClaim.id,
        organisationAuthenticationPortalId: organisationAuthenticationPortal.id,
      })
      .returning()
      .catch((error: unknown) => {
        if (isUniqueViolation(error)) {
          throw new AppError(AppErrorCode.ALREADY_EXISTS, {
            message: 'Organisation URL already exists',
          });
        }

        throw error;
      });

    const groups = await tx
      .insert(organisationGroups)
      .values(
        ORGANISATION_INTERNAL_GROUPS.map((group) => ({
          ...group,
          id: generateDatabaseId('org_group'),
          organisationId: organisation.id,
        })),
      )
      .returning();

    const adminGroup = groups.find((group) => group.organisationRole === OrganisationMemberRole.ADMIN);

    if (!adminGroup) {
      throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
        message: 'Admin group not found',
      });
    }

    const memberId = generateDatabaseId('member');

    await tx.insert(organisationMembers).values({
      id: memberId,
      userId,
      organisationId: organisation.id,
    });

    await tx.insert(organisationGroupMembers).values({
      id: generateDatabaseId('group_member'),
      groupId: adminGroup.id,
      organisationMemberId: memberId,
    });

    return {
      ...organisation,
      groups,
    };
  });
};

type CreatePersonalOrganisationOptions = {
  userId: number;
  orgUrl?: string;
  throwErrorOnOrganisationCreationFailure?: boolean;
  inheritMembers?: boolean;
  type?: OrganisationType;
};

export const createPersonalOrganisation = async ({
  userId,
  orgUrl,
  throwErrorOnOrganisationCreationFailure = false,
  inheritMembers = true,
  type = OrganisationType.PERSONAL,
}: CreatePersonalOrganisationOptions) => {
  const freeSubscriptionClaim = await getSubscriptionClaim(INTERNAL_CLAIM_ID.FREE);

  const organisation = await createOrganisation({
    name: 'Personal Organisation',
    userId,
    url: orgUrl,
    type,
    claim: freeSubscriptionClaim,
  }).catch((error: unknown) => {
    logger.error(error);

    if (throwErrorOnOrganisationCreationFailure) {
      throw error;
    }

    // Todo: (LOGS)
  });

  if (organisation) {
    await createTeam({
      userId,
      teamName: 'Personal Team',
      teamUrl: prefixedId('personal'),
      organisationId: organisation.id,
      inheritMembers,
      bypassAdminRules: true,
    }).catch((error: unknown) => {
      logger.error(error);

      // Todo: (LOGS)
    });
  }

  return organisation;
};

export const createOrganisationClaimUpsertData = (
  subscriptionClaim: Omit<SubscriptionClaim, 'createdAt' | 'updatedAt'>,
) => {
  // Done like this to ensure type errors are thrown if items are added.
  const data: Omit<typeof subscriptionClaims.$inferInsert, 'id' | 'createdAt' | 'updatedAt' | 'locked' | 'name'> = {
    flags: {
      ...subscriptionClaim.flags,
    },
    envelopeItemCount: subscriptionClaim.envelopeItemCount,
    recipientCount: subscriptionClaim.recipientCount,
    envelopeContentCount: subscriptionClaim.envelopeContentCount,
    envelopeContentImageCount: subscriptionClaim.envelopeContentImageCount,
    teamCount: subscriptionClaim.teamCount,
    memberCount: subscriptionClaim.memberCount,
    documentRateLimits: subscriptionClaim.documentRateLimits ?? [],
    documentQuota: subscriptionClaim.documentQuota,
    emailRateLimits: subscriptionClaim.emailRateLimits ?? [],
    emailQuota: subscriptionClaim.emailQuota,
    apiRateLimits: subscriptionClaim.apiRateLimits ?? [],
    apiQuota: subscriptionClaim.apiQuota,
  };

  return {
    ...data,
  };
};
