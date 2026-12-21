import { OrganisationType } from '@graffiti/db/enums';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { adminDeleteOrganisation } from '@graffiti/lib/server-only/admin/admin-delete-organisation';
import { adminDeleteOrganisationMember } from '@graffiti/lib/server-only/admin/admin-delete-organisation-member';
import { adminDeleteTeamMember } from '@graffiti/lib/server-only/admin/admin-delete-team-member';
import { adminPromoteMemberToOwner } from '@graffiti/lib/server-only/admin/admin-promote-member-to-owner';
import { adminUpdateOrganisation } from '@graffiti/lib/server-only/admin/admin-update-organisation';
import { adminUpdateOrganisationMemberRole } from '@graffiti/lib/server-only/admin/admin-update-organisation-member-role';
import { createSubscriptionClaim } from '@graffiti/lib/server-only/admin/create-subscription-claim';
import { deleteSubscriptionClaim } from '@graffiti/lib/server-only/admin/delete-subscription-claim';
import { resetOrganisationMonthlyStat } from '@graffiti/lib/server-only/admin/reset-organisation-monthly-stat';
import { updateSubscriptionClaim } from '@graffiti/lib/server-only/admin/update-subscription-claim';
import { createOrganisation } from '@graffiti/lib/server-only/organisation/create-organisation';
import { getSubscriptionClaim } from '@graffiti/lib/server-only/subscription/get-subscription-claim';
import {
  ZAdminOrganisationDataSchema,
  ZAdminOrganisationRoleSelectionSchema,
} from '@graffiti/lib/types/admin/organisation';
import { ZSubscriptionClaimDataSchema } from '@graffiti/lib/types/admin/subscription-claim';
import { ZNameSchema } from '@graffiti/lib/types/name';
import { INTERNAL_CLAIM_ID } from '@graffiti/lib/types/subscription';
import { dataView } from '@nkzw/fate/server';
import type { Entity } from '@nkzw/fate/server';
import { z } from 'zod';

import type { FateContext } from '../../context';
import { readRecord } from '../../define';
import type { FateSelection } from '../../define';
import { adminMutation } from '../guard';
import { adminResultDataView } from '../result';
import {
  adminOrganisationDataView,
  adminTeamDataView,
  loadAdminOrganisationRecord,
  loadAdminTeamRecord,
  subscriptionClaimDataView,
  toSubscriptionClaimRecord,
} from './types';
import type { AdminOrganisation, AdminOrganisationRecord } from './types';

export type AdminOrganisationUpdateRecord = {
  id: string;
  /**
   * Whether the owner was emailed about changed limits.
   */
  isNotificationSent: boolean;
  organisation: AdminOrganisationRecord;
};

/**
 * What updating an organisation answers: the organisation as it now is, and whether its owner was notified.
 */
export const adminOrganisationUpdateDataView = dataView<AdminOrganisationUpdateRecord>('AdminOrganisationUpdate')({
  id: true,
  isNotificationSent: true,
  organisation: adminOrganisationDataView,
});

export type AdminOrganisationUpdate = Entity<
  typeof adminOrganisationUpdateDataView,
  'AdminOrganisationUpdate',
  { organisation: AdminOrganisation }
>;

export const ZCreateAdminOrganisationInputSchema = z.object({
  ownerUserId: z.number(),
  data: z.object({
    name: ZNameSchema,
  }),
});

export const ZUpdateAdminOrganisationInputSchema = z.object({
  organisationId: z.string(),
  data: ZAdminOrganisationDataSchema,
  notifyOrganisation: z.boolean().optional(),
});

export const ZDeleteAdminOrganisationInputSchema = z.object({
  organisationId: z.string().min(1),
  organisationName: z.string().min(1),
  sendEmailToOwner: z.boolean(),
});

export const ZResetOrganisationMonthlyStatInputSchema = z.object({
  organisationId: z.string(),
  counter: z.enum(['document', 'email', 'api']),
});

export const ZPromoteMemberToOwnerInputSchema = z.object({
  organisationId: z.string().min(1),
  userId: z.number().min(1),
});

export const ZUpdateOrganisationMemberRoleInputSchema = z.object({
  organisationId: z.string().min(1),
  userId: z.number().min(1),
  role: ZAdminOrganisationRoleSelectionSchema,
});

export const ZDeleteAdminOrganisationMemberInputSchema = z.object({
  organisationId: z.string().min(1),
  organisationMemberId: z.string().min(1),
});

export const ZDeleteAdminTeamMemberInputSchema = z.object({
  teamId: z.number().min(1),
  memberId: z.string().min(1),
});

export const ZUpdateSubscriptionClaimInputSchema = z.object({
  id: z.string(),
  data: ZSubscriptionClaimDataSchema,
});

export const ZDeleteSubscriptionClaimInputSchema = z.object({
  id: z.string(),
});

export const adminOrganisationMutations = {
  'adminOrganisation.create': adminMutation({
    type: 'AdminResult',
    input: ZCreateAdminOrganisationInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { ownerUserId, data } = input;

      const freeSubscriptionClaim = await getSubscriptionClaim(INTERNAL_CLAIM_ID.FREE);

      const organisation = await createOrganisation({
        userId: ownerUserId,
        name: data.name,
        type: OrganisationType.ORGANISATION,
        claim: freeSubscriptionClaim,
      });

      return await readRecord(
        ctx,
        adminResultDataView,
        {
          id: organisation.id,
        },
        selection,
      );
    },
  }),

  'adminOrganisation.update': adminMutation({
    type: 'AdminOrganisationUpdate',
    input: ZUpdateAdminOrganisationInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { organisationId, data, notifyOrganisation } = input;

      const { isNotificationSent } = await adminUpdateOrganisation({
        organisationId,
        data,
        notifyOrganisation,
      });

      return await readRecord(
        ctx,
        adminOrganisationUpdateDataView,
        {
          id: organisationId,
          isNotificationSent,
          organisation: await requireAdminOrganisationRecord(organisationId),
        },
        selection,
      );
    },
  }),

  'adminOrganisation.delete': adminMutation({
    type: 'AdminResult',
    input: ZDeleteAdminOrganisationInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { organisationId, organisationName, sendEmailToOwner } = input;

      await adminDeleteOrganisation({
        organisationId,
        organisationName,
        sendEmailToOwner,
        requestedByUserId: viewer.id,
      });

      return await readRecord(
        ctx,
        adminResultDataView,
        {
          id: organisationId,
        },
        selection,
      );
    },
  }),

  'adminOrganisation.resetMonthlyStat': adminMutation({
    type: 'AdminOrganisation',
    input: ZResetOrganisationMonthlyStatInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { organisationId, counter } = input;

      await resetOrganisationMonthlyStat({
        organisationId,
        counter,
      });

      return await readAdminOrganisation(ctx, organisationId, selection);
    },
  }),

  'adminOrganisationMember.promoteToOwner': adminMutation({
    type: 'AdminOrganisation',
    input: ZPromoteMemberToOwnerInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { organisationId, userId } = input;

      await adminPromoteMemberToOwner({
        organisationId,
        userId,
      });

      return await readAdminOrganisation(ctx, organisationId, selection);
    },
  }),

  'adminOrganisationMember.updateRole': adminMutation({
    type: 'AdminOrganisation',
    input: ZUpdateOrganisationMemberRoleInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { organisationId, userId, role } = input;

      await adminUpdateOrganisationMemberRole({
        organisationId,
        userId,
        role,
      });

      return await readAdminOrganisation(ctx, organisationId, selection);
    },
  }),

  'adminOrganisationMember.delete': adminMutation({
    type: 'AdminOrganisation',
    input: ZDeleteAdminOrganisationMemberInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { organisationId, organisationMemberId } = input;

      await adminDeleteOrganisationMember({
        organisationId,
        organisationMemberId,
      });

      return await readAdminOrganisation(ctx, organisationId, selection);
    },
  }),

  'adminTeamMember.delete': adminMutation({
    type: 'AdminTeam',
    input: ZDeleteAdminTeamMemberInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { teamId, memberId } = input;

      await adminDeleteTeamMember({
        teamId,
        memberId,
      });

      const team = await loadAdminTeamRecord(teamId);

      if (!team) {
        throw new AppError(AppErrorCode.NOT_FOUND, {
          message: 'Team not found',
        });
      }

      return await readRecord(ctx, adminTeamDataView, team, selection);
    },
  }),

  'subscriptionClaim.create': adminMutation({
    type: 'SubscriptionClaim',
    input: ZSubscriptionClaimDataSchema,
    resolve: async ({ ctx, input, selection }) => {
      const claim = await createSubscriptionClaim(input);

      return await readRecord(ctx, subscriptionClaimDataView, toSubscriptionClaimRecord(claim), selection);
    },
  }),

  'subscriptionClaim.update': adminMutation({
    type: 'SubscriptionClaim',
    input: ZUpdateSubscriptionClaimInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { id, data } = input;

      const claim = await updateSubscriptionClaim({
        id,
        data,
      });

      return await readRecord(ctx, subscriptionClaimDataView, toSubscriptionClaimRecord(claim), selection);
    },
  }),

  'subscriptionClaim.delete': adminMutation({
    type: 'AdminResult',
    input: ZDeleteSubscriptionClaimInputSchema,
    resolve: async ({ ctx, input, selection }) => {
      const { id } = input;

      await deleteSubscriptionClaim({
        id,
      });

      return await readRecord(
        ctx,
        adminResultDataView,
        {
          id,
        },
        selection,
      );
    },
  }),
};

const requireAdminOrganisationRecord = async (organisationId: string) => {
  const organisation = await loadAdminOrganisationRecord(organisationId);

  if (!organisation) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Organisation not found',
    });
  }

  return organisation;
};

const readAdminOrganisation = async (ctx: FateContext, organisationId: string, selection: FateSelection) =>
  await readRecord(ctx, adminOrganisationDataView, await requireAdminOrganisationRecord(organisationId), selection);
